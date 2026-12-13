package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/secretsmanager"
	"github.com/aws/aws-sdk-go-v2/service/sesv2"
	"github.com/aws/aws-sdk-go-v2/service/sns"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/calendarlink"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/delivery"
	mail "github.com/kushwaha-samyak/co-parenting/services/api/internal/email"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/observability"
	"log/slog"
	"os"
	"time"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	if os.Getenv("TOPIC_ARN") != "arn:aws:sns:ap-south-1:737498657979:co-parenting-development-events.fifo" {
		slog.Error("invalid development topic")
		os.Exit(1)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	cfg, err := config.LoadDefaultConfig(ctx)
	if err != nil {
		slog.Error("AWS initialization unavailable")
		os.Exit(1)
	}
	pool, err := database.OpenSecretPool(ctx, secretsmanager.NewFromConfig(cfg), os.Getenv("DATABASE_SECRET_ARN"))
	if err != nil {
		slog.Error("worker credential unavailable")
		os.Exit(1)
	}
	defer pool.Close()
	calendarService, err := calendarlink.Configured(ctx, pool, secretsmanager.NewFromConfig(cfg), os.Getenv("CALENDAR_SECRET_ARN"), os.Getenv("BASE_URL"))
	if err != nil {
		slog.Error("calendar configuration unavailable")
		os.Exit(1)
	}
	store := delivery.New(pool)
	publisher := delivery.SNS{Client: sns.NewFromConfig(cfg), TopicARN: os.Getenv("TOPIC_ARN")}
	lambda.Start(observability.SafeLambda("delivery", database.WithInvocationPool(pool, func(ctx context.Context, input json.RawMessage) (delivery.Outcome, error) {
		var emailCommand struct {
			Action string `json:"action"`
		}
		if json.Unmarshal(input, &emailCommand) == nil && emailCommand.Action == "email" {
			provider := os.Getenv("EMAIL_PROVIDER")
			var sender mail.Sender
			switch provider {
			case "ses":
				sender = mail.SES{Client: sesv2.NewFromConfig(cfg)}
			case "resend":
				secret, secretErr := secretsmanager.NewFromConfig(cfg).GetSecretValue(ctx, &secretsmanager.GetSecretValueInput{SecretId: stringPointer(os.Getenv("EMAIL_SECRET_ARN"))})
				if secretErr != nil || secret.SecretString == nil {
					return delivery.Outcome{}, fmt.Errorf("email credential unavailable")
				}
				sender = mail.Resend{Key: *secret.SecretString}
			default:
				return delivery.Outcome{}, fmt.Errorf("email provider unavailable")
			}
			return delivery.Outcome{}, store.SendInvitationEmails(ctx, provider, sender)
		}
		outcome, err := store.Handle(ctx, input, publisher)
		var command delivery.Command
		if json.Unmarshal(input, &command) == nil && command.Action == "dispatch" {
			var calendarErr error
			if calendarService != nil {
				calendarCtx, cancel := context.WithTimeout(ctx, 20*time.Second)
				calendarErr = calendarService.Dispatch(calendarCtx, time.Now())
				cancel()
			}
			err = errors.Join(err, calendarErr)
			if stats, statsErr := store.Stats(ctx); statsErr == nil {
				metric := map[string]any{"_aws": map[string]any{"Timestamp": time.Now().UnixMilli(), "CloudWatchMetrics": []any{map[string]any{"Namespace": "CoParenting/Development", "Dimensions": [][]string{{"Service"}}, "Metrics": []any{map[string]string{"Name": "OutboxPending", "Unit": "Count"}, map[string]string{"Name": "OutboxFailed", "Unit": "Count"}, map[string]string{"Name": "OutboxOldestSeconds", "Unit": "Seconds"}}}}}, "Service": "co-parenting", "OutboxPending": stats.Pending, "OutboxFailed": stats.Failed, "OutboxOldestSeconds": stats.OldestSeconds}
				encoded, _ := json.Marshal(metric)
				fmt.Println(string(encoded))
			} else {
				slog.Error("outbox health unavailable")
			}
		}
		return outcome, err
	})))
}

func stringPointer(value string) *string { return &value }
