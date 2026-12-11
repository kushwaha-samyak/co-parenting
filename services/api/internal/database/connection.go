package database

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	_ "embed"
	"encoding/json"
	"fmt"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/secretsmanager"
	"github.com/jackc/pgx/v5/pgxpool"
	"net"
	"net/url"
	"time"
)

//go:embed certs/rds.pem
var rdsCertificates []byte

// Credentials are loaded only into server memory from a scoped secret.
type Credentials struct{ Host, Port, Database, Username, Password string }

// OpenSecretPool enforces verified TLS and a two-connection per-Lambda budget.
func OpenSecretPool(ctx context.Context, client *secretsmanager.Client, arn string) (*pgxpool.Pool, error) {
	value, err := client.GetSecretValue(ctx, &secretsmanager.GetSecretValueInput{SecretId: aws.String(arn)})
	if err != nil {
		return nil, fmt.Errorf("read database credentials")
	}
	var c Credentials
	if value.SecretString == nil || json.Unmarshal([]byte(*value.SecretString), &c) != nil || c.Host == "" || c.Port != "5432" || c.Password == "" || c.Database != "co_parenting" || (c.Username != "co_parenting_app" && c.Username != "co_parenting_migrator" && c.Username != "co_parenting_worker") {
		return nil, fmt.Errorf("invalid database credentials")
	}
	u := url.URL{Scheme: "postgres", Host: net.JoinHostPort(c.Host, c.Port), User: url.UserPassword(c.Username, c.Password), Path: "/" + c.Database}
	config, err := pgxpool.ParseConfig(u.String())
	if err != nil {
		return nil, fmt.Errorf("invalid database configuration")
	}
	roots := x509.NewCertPool()
	if !roots.AppendCertsFromPEM(rdsCertificates) {
		return nil, fmt.Errorf("invalid database trust bundle")
	}
	config.ConnConfig.TLSConfig = &tls.Config{MinVersion: tls.VersionTLS12, RootCAs: roots, ServerName: c.Host}
	config.ConnConfig.Fallbacks = nil
	config.ConnConfig.ConnectTimeout = 5 * time.Second
	config.MaxConns = 2
	if c.Username == "co_parenting_worker" {
		config.MaxConns = 1
	}
	config.MinConns = 0
	config.MaxConnLifetime = 5 * time.Minute
	config.MaxConnIdleTime = time.Minute
	return pgxpool.NewWithConfig(ctx, config)
}
