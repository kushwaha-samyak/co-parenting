//go:build integration

package identity

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"testing"
)

func TestDirectoryUsesPersistedVerifiedNamesAndLiteralPrefixes(t *testing.T) {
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
	a, err := store.Resolve(t.Context(), "directory-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := store.Resolve(t.Context(), "directory-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b.Name = "Taylor Parent"
	if err := store.RememberName(t.Context(), b); err != nil {
		t.Fatal(err)
	}
	found, err := store.SearchParents(t.Context(), a.User.Id, "tay")
	if err != nil || len(found) != 1 || found[0].ID != b.User.Id || found[0].Name != "Taylor Parent" || found[0].EmailHint != "b***@example.test" {
		t.Fatalf("directory=%+v err=%v", found, err)
	}
	found, err = store.SearchParents(t.Context(), a.User.Id, "b@example.test")
	if err != nil || len(found) != 1 {
		t.Fatalf("email lookup=%+v %v", found, err)
	}
	found, err = store.SearchParents(t.Context(), a.User.Id, "t%_")
	if err != nil || len(found) != 0 {
		t.Fatalf("wildcards enumerated directory: %+v %v", found, err)
	}
	if _, err = store.SearchParents(t.Context(), a.User.Id, "ta"); err != ErrInvalid {
		t.Fatalf("short search: %v", err)
	}
	recipient := b.User.Id
	invitation, err := store.InviteParent(t.Context(), a.User.Id, a.Group.ID, contract.InvitationInput{RecipientId: &recipient}, "selected-parent")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = store.Resolve(t.Context(), b.User.Id, "changed@example.test", ""); err != nil {
		t.Fatal(err)
	}
	other, err := store.Resolve(t.Context(), "old-address-new-subject", b.User.Email, "")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = store.Accept(t.Context(), other.User.Id, invitation.ID); err != ErrNotFound {
		t.Fatalf("directory invitation followed recycled address: %v", err)
	}

}

func TestEmailInvitationBudgetIsPerInviterAndReplayDoesNotSendAgain(t *testing.T) {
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
	a, err := store.Resolve(t.Context(), "budget-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	to := "first@example.test"
	send := true
	in := contract.InvitationInput{Email: &to, SendEmail: &send}
	first, err := store.InviteParent(t.Context(), a.User.Id, a.Group.ID, in, "first")
	if err != nil {
		t.Fatal(err)
	}
	_, err = admin.Exec(t.Context(), `INSERT INTO identity.invitations(id,group_id,invited_by,email,command_key,expires_at,email_requested) SELECT gen_random_uuid(),$1::uuid,$2,'budget-'||n||'@example.test','budget-'||n,now()+interval '1 day',true FROM generate_series(1,19)n`, a.Group.ID, a.User.Id)
	if err != nil {
		t.Fatal(err)
	}
	if again, err := store.InviteParent(t.Context(), a.User.Id, a.Group.ID, in, "first"); err != nil || again.ID != first.ID {
		t.Fatal("replay consumed budget", err)
	}
	to = "another@example.test"
	if _, err := store.InviteParent(t.Context(), a.User.Id, a.Group.ID, in, "over-budget"); err != ErrLimit {
		t.Fatalf("email abuse budget bypassed: %v", err)
	}
}
