//go:build integration

package testdb

import (
	"context"
	"crypto/rand"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"os"
	"testing"
)

// New creates a disposable database on the explicitly configured test server.
func New(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Fatal("TEST_DATABASE_URL must point to an isolated test PostgreSQL server")
	}
	config, err := pgxpool.ParseConfig(url)
	if err != nil {
		t.Fatal("invalid test database configuration")
	}
	if config.ConnConfig.Host != "127.0.0.1" && config.ConnConfig.Host != "localhost" {
		t.Fatal("test database must be local")
	}
	admin, err := pgx.ConnectConfig(t.Context(), config.ConnConfig)
	if err != nil {
		t.Fatal(err)
	}
	// Runtime roles are cluster-wide; packages bootstrap against the same
	// disposable server concurrently. Serialize the existence checks and creates.
	if err := pgx.BeginFunc(t.Context(), admin, func(tx pgx.Tx) error {
		if _, err := tx.Exec(t.Context(), `SELECT pg_advisory_xact_lock(72412025)`); err != nil {
			return err
		}
		_, err := tx.Exec(t.Context(), `
   DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='co_parenting_app') THEN CREATE ROLE co_parenting_app NOLOGIN; END IF; END $$;
   DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='co_parenting_worker') THEN CREATE ROLE co_parenting_worker NOLOGIN; END IF; END $$`)
		return err
	}); err != nil {
		admin.Close(context.Background())
		t.Fatal(err)
	}

	name := fmt.Sprintf("co_parenting_test_%x", rand.Text()[:12])
	quoted := pgx.Identifier{name}.Sanitize()
	if _, err := admin.Exec(t.Context(), "CREATE DATABASE "+quoted); err != nil {
		admin.Close(context.Background())
		t.Fatal(err)
	}
	t.Cleanup(func() {
		defer admin.Close(context.Background())
		if _, err := admin.Exec(context.Background(), "DROP DATABASE "+quoted); err != nil {
			t.Error(err)
		}
	})
	config.ConnConfig.Database = name
	pool, err := pgxpool.NewWithConfig(t.Context(), config)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}

// App exercises the same restricted SQL role used by the deployed API.
func App(t *testing.T, admin *pgxpool.Pool) *pgxpool.Pool {
	t.Helper()
	config := admin.Config()
	config.AfterConnect = func(ctx context.Context, conn *pgx.Conn) error {
		_, err := conn.Exec(ctx, "SET ROLE co_parenting_app")
		return err
	}
	pool, err := pgxpool.NewWithConfig(t.Context(), config)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}

// Worker exercises email and outbox operations with the restricted delivery role.
func Worker(t *testing.T, admin *pgxpool.Pool) *pgxpool.Pool {
	t.Helper()
	config := admin.Config()
	config.AfterConnect = func(ctx context.Context, conn *pgx.Conn) error {
		_, err := conn.Exec(ctx, "SET ROLE co_parenting_worker")
		return err
	}
	pool, err := pgxpool.NewWithConfig(t.Context(), config)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}
