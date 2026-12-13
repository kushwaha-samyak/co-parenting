package main

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/secretsmanager"
	"github.com/awslabs/aws-lambda-go-api-proxy/httpadapter"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/authority"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/calendarlink"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/delivery"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/governance"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/hosted"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/httpapi"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/observability"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/storage"
	"golang.org/x/oauth2"
	"log/slog"
	"net/http"
	"os"
	"time"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	cfg, err := config.LoadDefaultConfig(ctx)
	if err != nil {
		fail("initialize AWS identity")
	}
	pool, err := database.OpenSecretPool(ctx, secretsmanager.NewFromConfig(cfg), os.Getenv("DATABASE_SECRET_ARN"))
	if err != nil {
		fail("initialize database pool")
	}
	defer pool.Close()
	users := identity.New(pool)
	objects, err := fileObjects(ctx, cfg, secretsmanager.NewFromConfig(cfg))
	if err != nil {
		fail("initialize file storage")
	}
	files := storage.New(pool, objects)
	router, err := httpapi.NewRouter(family.NewPostgres(pool))
	if err != nil {
		fail("initialize routes")
	}
	if err := httpapi.AddCloudRoutes(router, users, files); err != nil {
		fail("initialize cloud routes")
	}
	if err := httpapi.AddGovernanceRoutes(router, governance.New(pool)); err != nil {
		fail("initialize governance routes")
	}
	if err := httpapi.AddAuthorityRoutes(router, authority.New(pool, time.Now)); err != nil {
		fail("initialize authority routes")
	}
	calendarService, err := calendarlink.Configured(ctx, pool, secretsmanager.NewFromConfig(cfg), os.Getenv("CALENDAR_SECRET_ARN"), os.Getenv("BASE_URL"))
	if err != nil {
		fail("initialize calendar connection")
	}
	if err := httpapi.AddCalendarRoutes(router, calendarService); err != nil {
		fail("initialize calendar routes")
	}
	httpapi.AddActivityRoutes(router, delivery.New(pool))
	docs, err := hosted.WithDocs(os.Getenv("BASE_URL"), router)
	if err != nil {
		fail("initialize documentation")
	}
	subjects := map[string]string{}
	if json.Unmarshal([]byte(os.Getenv("DOCS_SUBJECT_EMAILS")), &subjects) != nil {
		fail("invalid subject bindings")
	}
	// The JWKS cache outlives initialization; each request retains its own deadline.
	handler, err := hosted.New(context.WithValue(context.Background(), oauth2.HTTPClient, &http.Client{Timeout: 5 * time.Second}), hosted.Config{Issuer: os.Getenv("COGNITO_ISSUER"), ClientID: os.Getenv("COGNITO_CLIENT_ID"), AppClientID: os.Getenv("APP_COGNITO_CLIENT_ID"), Users: users, Domain: os.Getenv("COGNITO_DOMAIN"), BaseURL: os.Getenv("BASE_URL"), Subjects: subjects}, docs)
	if err != nil {
		fail("initialize identity boundary")
	}
	lambda.Start(observability.SafeLambda("api", database.WithInvocationPool(pool, httpadapter.NewV2(handler).ProxyWithContext)))
}
func fail(message string) { slog.Error(message); os.Exit(1) }

// fileObjects serves downloads through CloudFront only when all three CDN settings are present.
func fileObjects(ctx context.Context, cfg aws.Config, secrets *secretsmanager.Client) (storage.Objects, error) {
	bucket := storage.NewS3(cfg, os.Getenv("FILES_BUCKET"))
	domain, keyID, secretARN := os.Getenv("FILES_CDN_DOMAIN"), os.Getenv("FILES_CDN_KEY_ID"), os.Getenv("FILES_CDN_KEY_SECRET_ARN")
	if domain == "" && keyID == "" && secretARN == "" {
		return bucket, nil
	}
	if domain == "" || keyID == "" || secretARN == "" {
		return nil, errors.New("incomplete CDN configuration")
	}
	secret, err := secrets.GetSecretValue(ctx, &secretsmanager.GetSecretValueInput{SecretId: aws.String(secretARN)})
	if err != nil {
		return nil, err
	}
	key, err := storage.ParseSigningKey([]byte(aws.ToString(secret.SecretString)))
	if err != nil {
		return nil, err
	}
	return storage.NewCDN(bucket, domain, keyID, key), nil
}
