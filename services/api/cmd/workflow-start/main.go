package main

import (
	"context"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/sfn"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/delivery"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/observability"
	"log/slog"
	"os"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	machine := os.Getenv("STATE_MACHINE_ARN")
	queue := os.Getenv("QUEUE_ARN")
	if machine != "arn:aws:states:ap-south-1:737498657979:stateMachine:co-parenting-development-events" || queue != "arn:aws:sqs:ap-south-1:737498657979:co-parenting-development-events.fifo" {
		slog.Error("invalid development workflow boundary")
		os.Exit(1)
	}
	cfg, err := config.LoadDefaultConfig(context.Background())
	if err != nil {
		slog.Error("AWS initialization unavailable")
		os.Exit(1)
	}
	starter := delivery.Starter{Client: sfn.NewFromConfig(cfg), StateMachineARN: machine, QueueARN: queue}
	lambda.Start(observability.SafeLambda("workflow-start", func(ctx context.Context, event events.SQSEvent) (events.SQSEventResponse, error) {
		return starter.Handle(ctx, event), nil
	}))
}
