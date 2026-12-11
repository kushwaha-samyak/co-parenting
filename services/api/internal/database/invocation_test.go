//go:build integration

package database

import (
	"context"
	"crypto/rand"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"testing"
)

func TestInvocationsReleaseLimitedRoleConnectionsBeforeReturning(t *testing.T) {
	admin := testdb.New(t)
	role := "invocation_" + rand.Text()[:12]
	password := rand.Text()
	quoted := pgx.Identifier{role}.Sanitize()
	var createRole string
	if err := admin.QueryRow(t.Context(), "SELECT format('CREATE ROLE %I LOGIN PASSWORD %L CONNECTION LIMIT 1', $1::text, $2::text)", role, password).Scan(&createRole); err != nil {
		t.Fatal("prepare isolated login role")
	}
	if _, err := admin.Exec(t.Context(), createRole); err != nil {
		t.Fatal("create isolated login role")
	}
	t.Cleanup(func() {
		if _, err := admin.Exec(context.Background(), "DROP ROLE "+quoted); err != nil {
			t.Error(err)
		}
	})
	pools := make([]*pgxpool.Pool, 2)
	for i := range pools {
		config := admin.Config()
		config.ConnConfig.User = role
		config.ConnConfig.Password = password
		config.MaxConns = 1
		config.MinConns = 0
		pool, err := pgxpool.NewWithConfig(t.Context(), config)
		if err != nil {
			t.Fatal(err)
		}
		pools[i] = pool
		t.Cleanup(pool.Close)
	}
	rejected := errors.New("synthetic handler failure")
	for _, mode := range []string{"success", "error", "cancel", "panic", "success"} {
		for _, pool := range pools {
			request, cancel := context.WithCancel(t.Context())
			handler := WithInvocationPool(pool, func(ctx context.Context, _ string) (int, error) {
				var value int
				if err := pool.QueryRow(ctx, "SELECT 42").Scan(&value); err != nil {
					return 0, err
				}
				if mode == "panic" {
					panic(rejected)
				}
				if mode == "cancel" {
					cancel()
					return value, context.Canceled
				}
				if mode == "error" {
					return value, rejected
				}
				return value, nil
			})
			func() {
				defer func() {
					if mode == "panic" && recover() != rejected {
						t.Fatal("handler panic changed")
					}
				}()
				value, err := handler(request, "request")
				if value != 42 {
					t.Fatalf("runtime could not acquire database slot: value=%d error=%v", value, err)
				}
				if mode == "error" && !errors.Is(err, rejected) {
					t.Fatal("handler error changed")
				}
				if mode == "cancel" && !errors.Is(err, context.Canceled) {
					t.Fatal("handler cancellation changed")
				}
				if mode == "success" && err != nil {
					t.Fatal(err)
				}
			}()
			cancel()
			if pool.Stat().TotalConns() != 0 {
				t.Fatalf("%s invocation retained %d database slots", mode, pool.Stat().TotalConns())
			}
		}
	}
}
