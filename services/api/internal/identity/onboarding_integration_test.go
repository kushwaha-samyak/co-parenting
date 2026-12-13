//go:build integration

package identity

import (
	"errors"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

func TestConcurrentWorkspaceCreationAndInvitationReopenExactlyOneSharedMembership(t *testing.T) {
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
	a, err := store.Resolve(t.Context(), "onboarding-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := store.Resolve(t.Context(), "onboarding-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	type outcome struct {
		group contract.Group
		err   error
	}
	results := make(chan outcome, 8)
	for range 8 {
		go func() {
			g, err := store.CreateGroup(t.Context(), a.User.Id, "Two homes", "create-family-workspace")
			results <- outcome{g, err}
		}()
	}
	var shared contract.Group
	for range 8 {
		result := <-results
		if result.err != nil {
			t.Fatal(result.err)
		}
		if shared.ID != "" && result.group != shared {
			t.Fatal("concurrent create did not replay its original result")
		}
		shared = result.group
	}
	if shared.Name != "Two homes" || shared.OwnerID != a.User.Id {
		t.Fatal("creator or reviewed name changed")
	}
	var groups int
	if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM identity.groups WHERE owner_id=$1 AND command_key='create:create-family-workspace'`, a.User.Id).Scan(&groups); err != nil || groups != 1 {
		t.Fatalf("create effects=%d error=%v", groups, err)
	}
	if _, err := store.CreateGroup(t.Context(), a.User.Id, "Different name", "create-family-workspace"); !errors.Is(err, ErrConflict) {
		t.Fatal("changed create payload accepted")
	}
	invite, err := store.Invite(t.Context(), a.User.Id, shared.ID, b.User.Email, "invite-recipient")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.Members(t.Context(), b.User.Id, shared.ID); !errors.Is(err, ErrNotFound) {
		t.Fatal("pending recipient read workspace")
	}
	if _, err := store.Accept(t.Context(), a.User.Id, invite.ID); !errors.Is(err, ErrNotFound) {
		t.Fatal("wrong recipient accepted")
	}
	for range 8 {
		go func() {
			g, err := store.Accept(t.Context(), b.User.Id, invite.ID)
			results <- outcome{g, err}
		}()
	}
	for range 8 {
		result := <-results
		if result.err != nil || result.group != shared {
			t.Fatalf("accept did not replay workspace: %v", result.err)
		}
	}
	reopened := New(testdb.App(t, admin))
	for _, parent := range []Principal{a, b} {
		current, err := reopened.Resolve(t.Context(), parent.User.Id, parent.User.Email, shared.ID)
		if err != nil || current.Group != shared {
			t.Fatalf("shared workspace did not reopen: %v", err)
		}
	}
	members, err := reopened.Members(t.Context(), a.User.Id, shared.ID)
	if err != nil || len(members) != 2 {
		t.Fatalf("membership duplicates: count=%d error=%v", len(members), err)
	}
	if err := reopened.Remove(t.Context(), a.User.Id, shared.ID, b.User.Id); err != nil {
		t.Fatal(err)
	}
	if _, err := reopened.Accept(t.Context(), b.User.Id, invite.ID); !errors.Is(err, ErrNotFound) {
		t.Fatal("accepted invitation revived removed membership")
	}
}
