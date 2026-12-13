//go:build integration

package testdb_test

import (
	"fmt"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

func TestParallelFixturesInitializeRuntimeRoles(t *testing.T) {
	for i := range 8 {
		t.Run(fmt.Sprint(i), func(t *testing.T) {
			t.Parallel()
			admin := testdb.New(t)
			for expected, pool := range map[string]*pgxpool.Pool{
				"co_parenting_app":    testdb.App(t, admin),
				"co_parenting_worker": testdb.Worker(t, admin),
			} {
				var actual string
				if err := pool.QueryRow(t.Context(), "SELECT current_user").Scan(&actual); err != nil {
					t.Fatal(err)
				}
				if actual != expected {
					t.Fatalf("runtime role = %q, want %q", actual, expected)
				}
			}
		})
	}
}
