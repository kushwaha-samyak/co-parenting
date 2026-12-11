package database

import (
	"context"
	"crypto/sha256"
	"embed"
	"fmt"
	"github.com/jackc/pgx/v5"
)

//go:embed migrations/*.sql
var migrations embed.FS

// Migrate applies forward-only SQL under a transaction-scoped deployment lock.
func Migrate(ctx context.Context, conn *pgx.Conn) error {
	return pgx.BeginFunc(ctx, conn, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s'; SELECT pg_advisory_xact_lock(72412026); CREATE SCHEMA IF NOT EXISTS migration; REVOKE ALL ON SCHEMA migration FROM PUBLIC; CREATE TABLE IF NOT EXISTS migration.schema_versions(name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`); err != nil {
			return fmt.Errorf("initialize migrations: %w", err)
		}
		files, err := migrations.ReadDir("migrations")
		if err != nil {
			return err
		}
		for _, file := range files {
			content, err := migrations.ReadFile("migrations/" + file.Name())
			if err != nil {
				return err
			}
			checksum := fmt.Sprintf("%x", sha256.Sum256(content))
			var prior string
			err = tx.QueryRow(ctx, "SELECT checksum FROM migration.schema_versions WHERE name=$1", file.Name()).Scan(&prior)
			if err == nil {
				if prior != checksum {
					return fmt.Errorf("migration checksum mismatch: %s", file.Name())
				}
				continue
			}
			if err != pgx.ErrNoRows {
				return err
			}
			if _, err = tx.Exec(ctx, string(content)); err != nil {
				return fmt.Errorf("apply migration %s: %w", file.Name(), err)
			}
			if _, err = tx.Exec(ctx, "INSERT INTO migration.schema_versions(name,checksum) VALUES($1,$2)", file.Name(), checksum); err != nil {
				return err
			}
		}
		return nil
	})
}
