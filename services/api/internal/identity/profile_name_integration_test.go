//go:build integration

package identity

import (
	"errors"
	"strings"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

func TestOwnDisplayNamePersistsWithoutChangingUserIdentity(t *testing.T) {
	admin := testdb.New(t)
	conn, err := admin.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	store := New(testdb.App(t, admin))
	a, err := store.Resolve(t.Context(), "verified-name-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := store.Resolve(t.Context(), "verified-name-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	a.Name = "Google name"
	first, err := store.SetName(t.Context(), a, "  Alex 李  ")
	if err != nil || first.Name != "Alex 李" || *first.UserId != a.User.Id {
		t.Fatalf("name save or stable ID failed: %v", err)
	}
	if _, err := admin.Exec(t.Context(), `ALTER TABLE identity.users ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT ''`); err != nil {
		t.Fatal(err)
	}
	if _, err := admin.Exec(t.Context(), `UPDATE identity.users SET display_name='Provider refreshed name' WHERE id=$1`, a.User.Id); err != nil {
		t.Fatal(err)
	}
	reopened, err := New(testdb.App(t, admin)).Profile(t.Context(), a)
	if err != nil || reopened.Name != first.Name || *reopened.UserId != *first.UserId {
		t.Fatalf("profile did not reopen: %v", err)
	}
	other, err := store.Profile(t.Context(), b)
	if err != nil || other.Name != "" || *other.UserId == *first.UserId {
		t.Fatalf("profile crossed account boundary: %v", err)
	}
	for _, invalid := range []string{"", "   ", "Alex\nParent", strings.Repeat("李", 121)} {
		if _, err := store.SetName(t.Context(), a, invalid); !errors.Is(err, ErrInvalid) {
			t.Fatalf("invalid name accepted: %v", err)
		}
	}
	if _, err := store.SetName(t.Context(), a, "Alex 李"); err != nil {
		t.Fatal(err)
	}
	again, err := store.Resolve(t.Context(), a.User.Id, "new-address@example.test", "")
	if err != nil || again.User.Id != *first.UserId {
		t.Fatalf("email change replaced user ID: %v", err)
	}
	profile, err := store.Profile(t.Context(), again)
	if err != nil || profile.Name != "Alex 李" || *profile.UserId != *first.UserId {
		t.Fatalf("login overwrote saved name or ID: %v", err)
	}
}
