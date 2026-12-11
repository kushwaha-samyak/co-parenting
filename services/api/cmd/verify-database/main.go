package main

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"flag"
	"fmt"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/secretsmanager"
	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"os"
	"path/filepath"
	"strconv"
	"time"
)

func main() {
	port := flag.Int("tunnel-port", 55440, "existing local SSM tunnel to shared development RDS")
	flag.Parse()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if err := run(ctx, *port); err != nil {
		fmt.Fprintln(os.Stderr, "database verification stopped:", err)
		os.Exit(1)
	}
}
func run(ctx context.Context, port int) error {
	cfg, err := config.LoadDefaultConfig(ctx, config.WithRegion("ap-south-1"))
	if err != nil {
		return fmt.Errorf("initialize AWS identity")
	}
	client := secretsmanager.NewFromConfig(cfg)
	var runtimeCounts [3]int
	for _, role := range []string{"app", "migrator"} {
		pool, err := database.OpenSecretPool(ctx, client, "co-parenting/development/database-"+role)
		if err != nil {
			return fmt.Errorf("read scoped database configuration")
		}
		connection := pool.Config().ConnConfig.Copy()
		pool.Close()
		connection.Host = "127.0.0.1"
		connection.Port = uint16(port)
		conn, err := pgx.ConnectConfig(ctx, connection)
		if err != nil {
			return fmt.Errorf("connect scoped database role through SSM")
		}
		defer conn.Close(context.Background())
		var name, user string
		var tls bool
		if err := conn.QueryRow(ctx, `SELECT current_database(),current_user,(SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid())`).Scan(&name, &user, &tls); err != nil || name != "co_parenting" || user != "co_parenting_"+role || !tls {
			return fmt.Errorf("database/role/TLS mismatch")
		}
		if role == "app" {
			var denied bool
			if err := conn.QueryRow(ctx, `SELECT NOT has_table_privilege(current_user,'communication.messages','UPDATE') AND NOT has_table_privilege(current_user,'communication.messages','DELETE') AND NOT has_table_privilege(current_user,'parenting.documents','UPDATE') AND NOT has_schema_privilege(current_user,'parenting','CREATE') AND NOT pg_has_role(current_user,'co_parenting_migrator','MEMBER')`).Scan(&denied); err != nil || !denied {
				return fmt.Errorf("runtime role exceeded its granted authority")
			}
			if _, err := conn.Exec(ctx, "SELECT name FROM migration.schema_versions"); err == nil {
				return fmt.Errorf("runtime role could read migration ledger")
			}
			if err := conn.QueryRow(ctx, `SELECT (SELECT count(*) FROM communication.messages),(SELECT count(*) FROM parenting.documents),(SELECT count(*) FROM family.document_commands)`).Scan(&runtimeCounts[0], &runtimeCounts[1], &runtimeCounts[2]); err != nil {
				return fmt.Errorf("read persisted record counts")
			}
		} else {
			files, err := filepath.Glob("internal/database/migrations/*.sql")
			if err != nil || len(files) == 0 {
				return fmt.Errorf("read canonical migration list")
			}
			var count int
			if err := conn.QueryRow(ctx, "SELECT count(*) FROM migration.schema_versions").Scan(&count); err != nil || count != len(files) {
				return fmt.Errorf("migration ledger count mismatch")
			}
			for _, file := range files {
				raw, err := os.ReadFile(file)
				if err != nil {
					return fmt.Errorf("read canonical migration")
				}
				var checksum string
				if err := conn.QueryRow(ctx, "SELECT checksum FROM migration.schema_versions WHERE name=$1", filepath.Base(file)).Scan(&checksum); err != nil || checksum != fmt.Sprintf("%x", sha256.Sum256(raw)) {
					return fmt.Errorf("migration ledger checksum mismatch")
				}
			}
			report, err := database.Verify(ctx, conn)
			if err != nil {
				return err
			}
			output, err := json.Marshal(report)
			if err != nil {
				return fmt.Errorf("encode schema verification report")
			}
			fmt.Println(string(output))
		}
	}
	fmt.Println("Verified co_parenting roles, TLS, immutable-record/DDL/ledger denials and canonical migration checksum; persisted counts:", "messages="+strconv.Itoa(runtimeCounts[0]), "documents="+strconv.Itoa(runtimeCounts[1]), "document_commands="+strconv.Itoa(runtimeCounts[2]))
	return nil
}
