package main

import (
	"context"
	"encoding/json"
	"fmt"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/secretsmanager"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/observability"
	"log/slog"
	"os"
	"time"
)

func run(ctx context.Context) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()
	var pool *pgxpool.Pool
	var err error
	if os.Getenv("AWS_LAMBDA_RUNTIME_API") == "" {
		pool, err = pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	} else {
		cfg, e := config.LoadDefaultConfig(ctx)
		if e != nil {
			return "", fmt.Errorf("initialize AWS identity")
		}
		pool, err = database.OpenSecretPool(ctx, secretsmanager.NewFromConfig(cfg), os.Getenv("DATABASE_SECRET_ARN"))
	}
	if err != nil {
		return "", fmt.Errorf("initialize migration connection")
	}
	defer pool.Close()
	conn, err := pool.Acquire(ctx)
	if err != nil {
		return "", fmt.Errorf("connect migration database")
	}
	defer conn.Release()
	if os.Getenv("AWS_LAMBDA_RUNTIME_API") != "" {
		var name, user string
		if err := conn.QueryRow(ctx, "SELECT current_database(),current_user").Scan(&name, &user); err != nil || name != "co_parenting" || user != "co_parenting_migrator" {
			return "", fmt.Errorf("refusing migration outside the dedicated development database and migrator role")
		}
	}
	if err := database.Migrate(ctx, conn.Conn()); err != nil {
		return "", err
	}
	report, err := database.Verify(ctx, conn.Conn())
	if err != nil {
		return "", err
	}
	if os.Getenv("AWS_LAMBDA_RUNTIME_API") != "" {
		output, err := json.Marshal(report)
		if err != nil {
			return "", fmt.Errorf("encode schema verification report")
		}
		fmt.Println(string(output))
	}
	return "migrations applied", nil
}
func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	if os.Getenv("AWS_LAMBDA_RUNTIME_API") != "" {
		lambda.Start(observability.SafeLambda("migration", func(ctx context.Context, _ json.RawMessage) (string, error) { return run(ctx) }))
		return
	}
	if _, err := run(context.Background()); err != nil {
		fmt.Fprintln(os.Stderr, "migration failed")
		os.Exit(1)
	}
}
