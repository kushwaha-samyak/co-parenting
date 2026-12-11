//go:build integration

package family

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"sync"
	"testing"
)

func TestPostgresConcurrentSendReplayAndFamilyIsolation(t *testing.T) {
	pool := testdb.New(t)
	conn, err := pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	runtimeConfig := pool.Config()
	runtimeConfig.AfterConnect = func(ctx context.Context, c *pgx.Conn) error {
		_, err := c.Exec(ctx, "SET ROLE co_parenting_app")
		return err
	}
	runtimePool, err := pgxpool.NewWithConfig(t.Context(), runtimeConfig)
	if err != nil {
		t.Fatal(err)
	}
	defer runtimePool.Close()
	store := NewPostgres(runtimePool)
	var wg sync.WaitGroup
	results := make(chan message.Message, 8)
	errs := make(chan error, 8)
	for range 8 {
		wg.Go(func() {
			result, err := store.Send(context.Background(), "concurrent-family", "alex", "same-command", message.Draft{Body: "Please pack the hat"})
			results <- result
			errs <- err
		})
	}
	wg.Wait()
	close(results)
	close(errs)
	for err := range errs {
		if err != nil {
			t.Fatal(err)
		}
	}
	id := ""
	for result := range results {
		if id != "" && result.ID != id {
			t.Fatal("replay changed identity")
		}
		id = result.ID
	}
	restarted := NewPostgres(runtimePool)
	rows, err := restarted.ReadMessages(t.Context(), "concurrent-family")
	if err != nil || len(rows) != 1 || rows[0].ID != id {
		t.Fatalf("persisted rows=%v err=%v", rows, err)
	}
	foreign, err := store.ReadMessages(t.Context(), "foreign-family")
	if err != nil || len(foreign) != 0 {
		t.Fatalf("foreign family leak: %v", err)
	}
	_, err = store.Send(t.Context(), "concurrent-family", "alex", "same-command", message.Draft{Body: "Changed"})
	if err != message.ErrConflict {
		t.Fatalf("changed payload accepted: %v", err)
	}
}

func TestPostgresReviewedDocumentApplyReplayAndImmutability(t *testing.T) {
	pool := testdb.New(t)
	conn, err := pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	runtimeConfig := pool.Config()
	runtimeConfig.AfterConnect = func(ctx context.Context, c *pgx.Conn) error {
		_, err := c.Exec(ctx, "SET ROLE co_parenting_app")
		return err
	}
	runtimePool, err := pgxpool.NewWithConfig(t.Context(), runtimeConfig)
	if err != nil {
		t.Fatal(err)
	}
	defer runtimePool.Close()
	store := NewPostgres(runtimePool)
	input := documentInput()
	input.Apply = true
	saved, err := store.SaveDocument(t.Context(), "review-family", "jordan", "review", input)
	if err != nil {
		t.Fatal(err)
	}
	restarted := NewPostgres(runtimePool)
	library, err := restarted.ReadDocuments(t.Context(), "review-family")
	if err != nil || library.AppliedDocumentID != saved.Document.ID || library.Revision != 1 || len(library.Documents) != 1 || library.Documents[0].ReviewedBy != "jordan" {
		t.Fatalf("library=%+v err=%v", library, err)
	}
	replay, err := store.SaveDocument(t.Context(), "review-family", "jordan", "review", input)
	if err != nil || replay.Document.ID != saved.Document.ID || replay.Revision != 1 {
		t.Fatalf("replay=%+v err=%v", replay, err)
	}
	month, err := store.ReadCareMonth(t.Context(), "review-family", "2026-12")
	if err != nil || month.DocumentID != saved.Document.ID || len(month.Days) != 31 {
		t.Fatalf("care=%+v err=%v", month, err)
	}
	_, err = store.SaveDocument(t.Context(), "review-family", "alex", "stale", documentInput())
	if err != ErrRevision {
		t.Fatalf("stale revision accepted: %v", err)
	}
	foreign, err := store.ReadDocuments(t.Context(), "foreign-review-family")
	if err != nil || len(foreign.Documents) != 0 {
		t.Fatalf("foreign documents disclosed: %v", err)
	}
	conn, err = pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	if _, err := conn.Exec(t.Context(), "SET ROLE co_parenting_app"); err != nil {
		t.Fatal(err)
	}
	for _, sql := range []string{"UPDATE parenting.documents SET title='changed'", "DELETE FROM parenting.documents", "CREATE TABLE parenting.intrusion(id int)", "SELECT * FROM migration.schema_versions"} {
		if _, err := conn.Exec(t.Context(), sql); err == nil {
			t.Fatalf("runtime role allowed forbidden operation: %s", sql)
		}
	}
	if _, err := conn.Exec(t.Context(), "RESET ROLE"); err != nil {
		t.Fatal(err)
	}
}
