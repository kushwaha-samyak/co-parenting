//go:build integration

package identity

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"testing"
)

func TestGoogleUsersArePrivateUntilInvitationAcceptedAndRevocationTakesEffect(t *testing.T) {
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
	runtime := testdb.App(t, pool)
	var protected bool
	err = runtime.QueryRow(t.Context(), `SELECT NOT has_column_privilege(current_user,'identity.memberships','user_id','UPDATE') AND NOT has_column_privilege(current_user,'identity.memberships','group_id','UPDATE') AND NOT has_column_privilege(current_user,'identity.groups','owner_id','UPDATE') AND NOT has_table_privilege(current_user,'identity.membership_events','UPDATE') AND NOT has_table_privilege(current_user,'identity.membership_events','DELETE')`).Scan(&protected)
	if err != nil || !protected {
		t.Fatalf("runtime can rewrite authority or audit: %v", err)
	}
	store := New(runtime)
	alice, err := store.Resolve(t.Context(), "alice-sub", "alice@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	bob, err := store.Resolve(t.Context(), "bob-sub", "bob@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	if alice.Group.ID == bob.Group.ID {
		t.Fatal("new users share a workspace")
	}
	if _, err := store.Resolve(t.Context(), bob.User.Id, bob.User.Email, alice.Group.ID); err != ErrNotFound {
		t.Fatalf("foreign group accessible: %v", err)
	}
	invite, err := store.Invite(t.Context(), alice.User.Id, alice.Group.ID, bob.User.Email, "invite-one")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.Resolve(t.Context(), bob.User.Id, bob.User.Email, alice.Group.ID); err != ErrNotFound {
		t.Fatal("pending invitation granted membership")
	}
	if _, err := store.Accept(t.Context(), alice.User.Id, invite.ID); err != ErrNotFound {
		t.Fatal("wrong recipient accepted invitation")
	}
	group, err := store.Accept(t.Context(), bob.User.Id, invite.ID)
	if err != nil || group.ID != alice.Group.ID {
		t.Fatalf("accept=%+v err=%v", group, err)
	}
	if _, err := store.Accept(t.Context(), bob.User.Id, invite.ID); err != nil {
		t.Fatalf("replay failed: %v", err)
	}
	if _, err := store.Resolve(t.Context(), bob.User.Id, bob.User.Email, alice.Group.ID); err != nil {
		t.Fatal(err)
	}
	if err := store.Remove(t.Context(), bob.User.Id, alice.Group.ID, alice.User.Id); err != ErrNotFound {
		t.Fatalf("non-owner removed owner: %v", err)
	}
	if err := store.Remove(t.Context(), alice.User.Id, alice.Group.ID, bob.User.Id); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Resolve(t.Context(), bob.User.Id, bob.User.Email, alice.Group.ID); err != ErrNotFound {
		t.Fatal("revoked membership still authorized")
	}
}
