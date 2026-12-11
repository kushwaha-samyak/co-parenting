//go:build integration

package family

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

func TestPostgresReadsDoNotWaitForHouseholdWriters(t *testing.T) {
	admin, _, store, owner, _, _ := calendarSQLFixture(t)
	f := owner.Group.ID
	ctx := identity.WithPrincipal(t.Context(), owner)
	plan := documentInput()
	plan.Apply = true
	if _, err := store.SaveDocument(ctx, f, owner.User.Id, "plan", plan); err != nil {
		t.Fatal(err)
	}
	writer, err := admin.Begin(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer writer.Rollback(context.Background())
	if _, err := writer.Exec(t.Context(), `SELECT 1 FROM family.households WHERE id=$1 FOR UPDATE`, f); err != nil {
		t.Fatal(err)
	}
	reads := map[string]func(context.Context) error{
		"messages":    func(c context.Context) error { _, err := store.ReadMessages(c, f); return err },
		"documents":   func(c context.Context) error { _, err := store.ReadDocuments(c, f); return err },
		"preview":     func(c context.Context) error { _, err := store.Preview(c, f, "Hello", "Pickup is at five"); return err },
		"care month":  func(c context.Context) error { _, err := store.ReadCareMonth(c, f, "2026-12"); return err },
		"events":      func(c context.Context) error { _, err := store.ReadEvents(c, f, "2026-12"); return err },
		"swaps":       func(c context.Context) error { _, err := store.ReadSwaps(c, f, "2026-12"); return err },
		"event check": func(c context.Context) error { _, err := store.ReviewEvent(c, f, travelEvent()); return err },
	}
	for name, read := range reads {
		t.Run(name, func(t *testing.T) {
			deadline, cancel := context.WithTimeout(ctx, time.Second)
			defer cancel()
			if err := read(deadline); err != nil {
				t.Fatalf("read blocked behind a writer or failed: %v", err)
			}
		})
	}
}

func TestPostgresReadsOfAnUnwrittenWorkspaceReturnEmptyStateWithoutCreatingIt(t *testing.T) {
	admin, _, store, _, _, foreign := calendarSQLFixture(t)
	ctx := identity.WithPrincipal(t.Context(), foreign)
	library, err := store.ReadDocuments(ctx, foreign.Group.ID)
	if err != nil || len(library.Documents) != 0 || library.Revision != 0 || library.AppliedDocumentID != "" {
		t.Fatalf("library=%+v err=%v", library, err)
	}
	messages, err := store.ReadMessages(ctx, foreign.Group.ID)
	if err != nil || len(messages) != 0 {
		t.Fatalf("messages=%v err=%v", messages, err)
	}
	var households int
	if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM family.households WHERE id=$1`, foreign.Group.ID).Scan(&households); err != nil || households != 0 {
		t.Fatalf("a read created %d household rows: %v", households, err)
	}
}

func TestPostgresReadsRequireCurrentMembershipOfTheRequestedWorkspace(t *testing.T) {
	_, app, store, owner, partner, foreign := calendarSQLFixture(t)
	f := owner.Group.ID
	if _, err := store.ReadMessages(identity.WithPrincipal(t.Context(), foreign), f); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("foreign principal read another workspace: %v", err)
	}
	if _, err := store.ReadSwaps(identity.WithPrincipal(t.Context(), partner), f, "2026-12"); err != nil {
		t.Fatalf("current member refused: %v", err)
	}
	if err := identity.New(app).Remove(t.Context(), owner.User.Id, f, partner.User.Id); err != nil {
		t.Fatal(err)
	}
	stale := identity.WithPrincipal(t.Context(), partner)
	for name, err := range map[string]error{
		"messages":  readErr(store.ReadMessages(stale, f)),
		"documents": readErr(store.ReadDocuments(stale, f)),
		"events":    readErr(store.ReadEvents(stale, f, "2026-12")),
		"care":      readErr(store.ReadCareMonth(stale, f, "2026-12")),
	} {
		if !errors.Is(err, identity.ErrNotFound) {
			t.Fatalf("%s readable after revocation: %v", name, err)
		}
	}
}

func readErr[T any](_ T, err error) error { return err }

func travelEvent() contract.EventInput {
	return contract.EventInput{Kind: "Travel", Title: "Trip", Date: "2026-12-20", EndDate: "2026-12-21", Timezone: "Australia/Melbourne", Participant: "child", Destination: "Sydney", TravelScope: "interstate"}
}
