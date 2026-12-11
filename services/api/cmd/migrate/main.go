package main

import (
	"context"
	"fmt"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/secretsmanager"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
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
	if err := database.Migrate(ctx, conn.Conn()); err != nil {
		return "", err
	}
	return "migrations applied", nil
}
func main() {
	if os.Getenv("AWS_LAMBDA_RUNTIME_API") != "" {
		lambda.Start(run)
		return
	}
	if _, err := run(context.Background()); err != nil {
		fmt.Fprintln(os.Stderr, "migration failed")
		os.Exit(1)
	}
}
