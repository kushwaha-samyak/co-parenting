//go:build integration

package identity

import (
	"errors"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

func TestResolveLeavesKnownUsersUntouchedAndStillRegistersChanges(t *testing.T) {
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
	store := New(testdb.App(t, pool))
	version := func() string {
		var xmin string
		if err := pool.QueryRow(t.Context(), `SELECT xmin::text FROM identity.users WHERE id='sub-1'`).Scan(&xmin); err != nil {
			t.Fatal(err)
		}
		return xmin
	}

	first, err := store.Resolve(t.Context(), "sub-1", "one@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	registered := version()
	again, err := store.Resolve(t.Context(), "sub-1", "one@example.test", first.Group.ID)
	if err != nil || again.Group != first.Group || again.User != first.User {
		t.Fatalf("known user resolved differently: %+v %v", again, err)
	}
	if version() != registered {
		t.Fatal("resolving a known user rewrote its row")
	}

	changed, err := store.Resolve(t.Context(), "sub-1", "renamed@example.test", "")
	if err != nil || changed.User.Email != "renamed@example.test" || changed.Group.ID != first.Group.ID {
		t.Fatalf("changed email not registered: %+v %v", changed, err)
	}
	if version() == registered {
		t.Fatal("changed email was not persisted")
	}

	for _, requested := range []string{"not-a-uuid", "00000000-0000-7000-8000-000000000000"} {
		if _, err := store.Resolve(t.Context(), "sub-1", "renamed@example.test", requested); !errors.Is(err, ErrNotFound) {
			t.Fatalf("requested %q: %v", requested, err)
		}
	}
}

func TestConcurrentVerifiedSubjectResolvesOneAccountWithoutEmailLinking(t *testing.T) {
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
	store := New(testdb.App(t, pool))
	type result struct {
		principal Principal
		err       error
	}
	results := make(chan result, 8)
	for range 8 {
		go func() {
			p, err := store.Resolve(t.Context(), "verified-owner", "shared@example.test", "")
			results <- result{p, err}
		}()
	}
	first := <-results
	if first.err != nil {
		t.Fatal(first.err)
	}
	for range 7 {
		next := <-results
		if next.err != nil || next.principal.User != first.principal.User || next.principal.Group != first.principal.Group {
			t.Fatalf("concurrent registration changed account or workspace: %v", next.err)
		}
	}
	if p, err := store.Resolve(t.Context(), "different-verified-subject", "shared@example.test", first.principal.Group.ID); err == nil || p.User.Id != "" || p.Group.ID != "" {
		t.Fatal("matching email claimed another subject's private account")
	}
	var users, groups, memberships int
	if err := pool.QueryRow(t.Context(), `SELECT (SELECT count(*) FROM identity.users),(SELECT count(*) FROM identity.groups),(SELECT count(*) FROM identity.memberships)`).Scan(&users, &groups, &memberships); err != nil {
		t.Fatal(err)
	}
	if users != 1 || groups != 1 || memberships != 1 {
		t.Fatalf("registration was not atomic and unique: users=%d groups=%d memberships=%d", users, groups, memberships)
	}
	reopened, err := New(testdb.App(t, pool)).Resolve(t.Context(), "verified-owner", "shared@example.test", "")
	if err != nil || reopened.User != first.principal.User || reopened.Group != first.principal.Group {
		t.Fatalf("reopened account changed: %v", err)
	}
}
