package main

import (
	"context"
	"encoding/json"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/cognitoidentityprovider"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/googleidentity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/observability"
	"log/slog"
	"net/http"
	"os"
	"time"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	cfg, err := config.LoadDefaultConfig(context.Background(), config.WithHTTPClient(&http.Client{Timeout: 2 * time.Second}), config.WithRetryMaxAttempts(1))
	if err != nil {
		os.Exit(1)
	}
	links := map[string]bool{}
	if json.Unmarshal([]byte(os.Getenv("LINK_EMAILS")), &links) != nil || len(links) != 2 {
		os.Exit(1)
	}
	client := cognitoidentityprovider.NewFromConfig(cfg)
	lambda.Start(observability.SafeLambda("signup", func(ctx context.Context, event events.CognitoEventUserPoolsPreSignup) (events.CognitoEventUserPoolsPreSignup, error) {
		ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
		defer cancel()
		return googleidentity.Signup(ctx, event, client, links)
	}))
}
