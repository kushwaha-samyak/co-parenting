package main

import (
	"context"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/secretsmanager"
	"github.com/aws/aws-sdk-go-v2/service/secretsmanager/types"
	"github.com/aws/aws-sdk-go-v2/service/sts"
	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"net"
	"net/url"
	"os"
	"time"
)

const host = "development-shared-postgres.cjyq4ycy6k97.ap-south-1.rds.amazonaws.com"
const adminSecret = "arn:aws:secretsmanager:ap-south-1:737498657979:secret:rds!db-355afd29-5b29-4c55-b93f-262f9ee77803-cfkPhv"

func main() {
	port := flag.String("tunnel-port", "55440", "local SSM tunnel to the verified shared RDS")
	apply := flag.Bool("create-co-parenting-dev-database", false, "create only the dedicated co_parenting database and roles")
	worker := flag.Bool("create-workflow-worker", false, "create only the scoped co-parenting workflow worker role")
	flag.Parse()
	if !*apply && !*worker {
		fmt.Fprintln(os.Stderr, "explicit database creation flag required")
		os.Exit(1)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	if err := run(ctx, *port, *worker); err != nil {
		fmt.Fprintln(os.Stderr, "database provisioning stopped:", err)
		os.Exit(1)
	}
	fmt.Println("co_parenting database and scoped credentials verified; schema migration is a separate job")
}
func run(ctx context.Context, port string, workerOnly bool) error {
	cfg, err := config.LoadDefaultConfig(ctx, config.WithRegion("ap-south-1"))
	if err != nil {
		return errors.New("initialize AWS identity")
	}
	identity, err := sts.NewFromConfig(cfg).GetCallerIdentity(ctx, &sts.GetCallerIdentityInput{})
	if err != nil || aws.ToString(identity.Account) != "737498657979" {
		return errors.New("AWS development identity mismatch")
	}
	client := secretsmanager.NewFromConfig(cfg)
	raw, err := client.GetSecretValue(ctx, &secretsmanager.GetSecretValueInput{SecretId: aws.String(adminSecret)})
	if err != nil {
		return errors.New("read shared database administrator credential")
	}
	var admin database.Credentials
	if json.Unmarshal([]byte(aws.ToString(raw.SecretString)), &admin) != nil || admin.Username != "postgres" || admin.Password == "" {
		return errors.New("invalid shared database administrator credential")
	}
	u := url.URL{Scheme: "postgres", Host: net.JoinHostPort("127.0.0.1", port), User: url.UserPassword(admin.Username, admin.Password), Path: "/postgres"}
	connection, err := pgx.ParseConfig(u.String())
	if err != nil {
		return errors.New("invalid tunnel configuration")
	}
	certs, err := os.ReadFile("internal/database/certs/rds.pem")
	if err != nil {
		return errors.New("read RDS certificate bundle; run from services/api")
	}
	roots := x509.NewCertPool()
	if !roots.AppendCertsFromPEM(certs) {
		return errors.New("invalid RDS certificates")
	}
	connection.TLSConfig = &tls.Config{MinVersion: tls.VersionTLS12, RootCAs: roots, ServerName: host}
	connection.Fallbacks = nil
	connection.ConnectTimeout = 5 * time.Second
	conn, err := pgx.ConnectConfig(ctx, connection)
	if err != nil {
		return errors.New("connect verified shared database through SSM")
	}
	defer conn.Close(context.Background())
	var databaseName, server string
	if err := conn.QueryRow(ctx, "SELECT current_database(),inet_server_addr()::text").Scan(&databaseName, &server); err != nil || databaseName != "postgres" {
		return errors.New("unexpected administration connection")
	}
	suffixes := []string{"migrator", "app"}
	if workerOnly {
		var owner string
		if err := conn.QueryRow(ctx, "SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='co_parenting'").Scan(&owner); err != nil || owner != "co_parenting_migrator" {
			return errors.New("workflow worker requires the existing isolated database")
		}
		suffixes = []string{"worker"}
	}
	for _, suffix := range suffixes {
		name := "co_parenting_" + suffix
		credentials, err := credential(ctx, client, suffix, name)
		if err != nil {
			return err
		}
		var exists bool
		if err := conn.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=$1)", name).Scan(&exists); err != nil {
			return errors.New("inspect product role")
		}
		if !exists {
			// Passwords are generated as hex, never interpolated from operator input.
			if len(credentials.Password) != 64 {
				return errors.New("unexpected credential format")
			}
			if _, err := hex.DecodeString(credentials.Password); err != nil {
				return errors.New("unexpected credential format")
			}
			limit := 4
			if suffix == "migrator" || suffix == "worker" {
				limit = 2
			}
			sql := fmt.Sprintf("CREATE ROLE %s LOGIN PASSWORD '%s' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT %d", pgx.Identifier{name}.Sanitize(), credentials.Password, limit)
			if _, err := conn.Exec(ctx, sql); err != nil {
				return errors.New("create dedicated product role")
			}
		}
		var unsafe bool
		if err := conn.QueryRow(ctx, "SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls OR NOT rolcanlogin FROM pg_roles WHERE rolname=$1", name).Scan(&unsafe); err != nil || unsafe {
			return errors.New("unexpected product role capabilities")
		}
	}
	if workerOnly {
		if _, err := conn.Exec(ctx, "GRANT CONNECT ON DATABASE co_parenting TO co_parenting_worker"); err != nil {
			return errors.New("grant isolated worker database connection")
		}
		var safe bool
		if err := conn.QueryRow(ctx, `SELECT NOT EXISTS(SELECT 1 FROM pg_database WHERE NOT datistemplate AND datname NOT IN ('postgres','co_parenting') AND has_database_privilege('co_parenting_worker',datname,'CONNECT')) AND NOT pg_has_role('co_parenting_worker','co_parenting_migrator','MEMBER') AND NOT pg_has_role('co_parenting_worker','co_parenting_app','MEMBER')`).Scan(&safe); err != nil || !safe {
			return errors.New("worker database isolation check failed")
		}
		return nil
	}
	if _, err := conn.Exec(ctx, "GRANT co_parenting_migrator TO postgres"); err != nil {
		return errors.New("grant administrator ownership access to new product role")
	}
	var exists bool
	if err := conn.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname='co_parenting')").Scan(&exists); err != nil {
		return errors.New("inspect dedicated database")
	}
	if !exists {
		if _, err := conn.Exec(ctx, "CREATE DATABASE co_parenting OWNER co_parenting_migrator"); err != nil {
			return errors.New("create dedicated database")
		}
	}
	var owner string
	if err := conn.QueryRow(ctx, "SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='co_parenting'").Scan(&owner); err != nil || owner != "co_parenting_migrator" {
		return errors.New("database owner mismatch")
	}
	if _, err := conn.Exec(ctx, "REVOKE ALL ON DATABASE co_parenting FROM PUBLIC; GRANT CONNECT ON DATABASE co_parenting TO co_parenting_app"); err != nil {
		return errors.New("restrict dedicated database access")
	}
	var leaked bool
	if err := conn.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM pg_database WHERE NOT datistemplate AND datname NOT IN ('postgres','co_parenting') AND has_database_privilege('co_parenting_app',datname,'CONNECT')) OR pg_has_role('co_parenting_app','co_parenting_migrator','MEMBER')`).Scan(&leaked); err != nil || leaked {
		return errors.New("cross-product access check failed; no existing database privileges were changed")
	}
	return nil
}
func credential(ctx context.Context, client *secretsmanager.Client, suffix, name string) (database.Credentials, error) {
	id := "co-parenting/development/database-" + suffix
	value, err := client.GetSecretValue(ctx, &secretsmanager.GetSecretValueInput{SecretId: aws.String(id)})
	if err == nil {
		var c database.Credentials
		if json.Unmarshal([]byte(aws.ToString(value.SecretString)), &c) != nil || c.Host != host || c.Port != "5432" || c.Database != "co_parenting" || c.Username != name || c.Password == "" {
			return c, errors.New("existing product secret does not match target")
		}
		return c, nil
	}
	var missing *types.ResourceNotFoundException
	if !errors.As(err, &missing) {
		return database.Credentials{}, errors.New("read product secret")
	}
	entropy := make([]byte, 32)
	if _, err := rand.Read(entropy); err != nil {
		return database.Credentials{}, errors.New("generate product credential")
	}
	c := database.Credentials{Host: host, Port: "5432", Database: "co_parenting", Username: name, Password: hex.EncodeToString(entropy)}
	encoded, err := json.Marshal(c)
	if err != nil {
		return c, errors.New("encode product credential")
	}
	// The metadata must already exist under Terraform; this never creates a secret.
	if _, err := client.PutSecretValue(ctx, &secretsmanager.PutSecretValueInput{SecretId: aws.String(id), SecretString: aws.String(string(encoded))}); err != nil {
		return c, errors.New("store product credential in existing managed secret")
	}
	return c, nil
}
