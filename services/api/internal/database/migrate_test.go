//go:build integration

package database

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"testing"
)

func TestMigrationsAreRepeatableAndDetectChangedHistory(t *testing.T) {
	pool := testdb.New(t)
	acquired, err := pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer acquired.Release()
	conn := acquired.Conn()
	if err := Migrate(t.Context(), conn); err != nil {
		t.Fatal(err)
	}
	if err := Migrate(t.Context(), conn); err != nil {
		t.Fatal(err)
	}
	var count int
	if err := conn.QueryRow(t.Context(), "select count(*) from migration.schema_versions").Scan(&count); err != nil || count != 15 {
		t.Fatalf("versions=%d err=%v", count, err)
	}
	if _, err := conn.Exec(t.Context(), "update migration.schema_versions set checksum='changed'"); err != nil {
		t.Fatal(err)
	}
	if err := Migrate(t.Context(), conn); err == nil {
		t.Fatal("modified migration history accepted")
	}
}

func TestFailedMigrationRollsBackSchemaAndLedger(t *testing.T) {
	pool := testdb.New(t)
	acquired, err := pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer acquired.Release()
	conn := acquired.Conn()
	if _, err := conn.Exec(t.Context(), "CREATE SCHEMA parenting"); err != nil {
		t.Fatal(err)
	}
	if err := Migrate(t.Context(), conn); err == nil {
		t.Fatal("conflicting schema accepted")
	}
	var rolledBack bool
	if err := conn.QueryRow(t.Context(), "SELECT to_regnamespace('family') IS NULL AND to_regnamespace('migration') IS NULL AND to_regnamespace('parenting') IS NOT NULL").Scan(&rolledBack); err != nil || !rolledBack {
		t.Fatalf("partial migration remained: err=%v", err)
	}
}
