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
