//go:build integration

package identity

import (
	"errors"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

func TestRestrictedFamilyReplayInvitationRecoveryAndForeignDenial(t *testing.T) {
	store, admin, parents, setup := restrictedFamilyFixture(t)
	type outcome struct {
		group contract.Group
		err   error
	}
	results := make(chan outcome, 8)
	for range 8 {
		go func() {
			g, err := store.CreateFamilySetup(t.Context(), parents[0].User.Id, "Two homes", "create-family")
			results <- outcome{g, err}
		}()
	}
	for range 8 {
		result := <-results
		if result.err != nil || result.group.ID != setup.ID || !RestrictedFamily(result.group) {
			t.Fatal("concurrent family replay lost identity or restrictions")
		}
	}
	if _, err := store.CreateFamilySetup(t.Context(), parents[0].User.Id, "Other name", "create-family"); !errors.Is(err, ErrConflict) {
		t.Fatal("family command accepted changed name")
	}
	legacy, err := store.CreateGroup(t.Context(), parents[0].User.Id, "Two homes", "create-family")
	if err != nil || legacy.ID == setup.ID || RestrictedFamily(legacy) {
		t.Fatal("generic workspace was promoted to family")
	}
	if _, err := store.Invite(t.Context(), parents[0].User.Id, setup.ID, parents[0].User.Email, "self"); !errors.Is(err, ErrInvalid) {
		t.Fatal("self invitation accepted")
	}
	original, err := store.Invite(t.Context(), parents[0].User.Id, setup.ID, parents[1].User.Email, "original")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.Invite(t.Context(), parents[0].User.Id, setup.ID, parents[2].User.Email, "other"); !errors.Is(err, ErrFamilyPending) {
		t.Fatal("parallel pending family invitations allowed")
	}
	if _, err := store.Accept(t.Context(), parents[2].User.Id, original.ID); !errors.Is(err, ErrNotFound) {
		t.Fatal("wrong recipient accepted")
	}
	if err := store.RevokeInvitation(t.Context(), parents[0].User.Id, original.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Accept(t.Context(), parents[1].User.Id, original.ID); !errors.Is(err, ErrNotFound) {
		t.Fatal("revoked family invitation accepted")
	}
	expired, err := store.Invite(t.Context(), parents[0].User.Id, setup.ID, parents[1].User.Email, "expired")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := admin.Exec(t.Context(), `UPDATE identity.invitations SET expires_at=now()-interval '1 second' WHERE id=$1::uuid`, expired.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Accept(t.Context(), parents[1].User.Id, expired.ID); !errors.Is(err, ErrNotFound) {
		t.Fatal("expired family invitation accepted")
	}
	valid, err := store.Invite(t.Context(), parents[0].User.Id, setup.ID, parents[1].User.Email, "valid")
	if err != nil {
		t.Fatal(err)
	}
	for range 8 {
		go func() { g, err := store.Accept(t.Context(), parents[1].User.Id, valid.ID); results <- outcome{g, err} }()
	}
	for range 8 {
		result := <-results
		if result.err != nil || result.group.ID != setup.ID || !RestrictedFamily(result.group) {
			t.Fatal("acceptance replay lost family restriction")
		}
	}
	reopened := New(testdb.App(t, admin))
	for _, parent := range parents[:2] {
		p, err := reopened.Resolve(t.Context(), parent.User.Id, parent.User.Email, setup.ID)
		if err != nil || !RestrictedFamily(p.Group) {
			t.Fatal("restricted family did not reopen")
		}
		members, err := reopened.Members(t.Context(), parent.User.Id, setup.ID)
		if err != nil || len(members) != 2 {
			t.Fatal("family roster did not reopen exactly once")
		}
	}
	if _, err := reopened.Members(t.Context(), parents[2].User.Id, setup.ID); !errors.Is(err, ErrNotFound) {
		t.Fatal("foreign account read family roster")
	}
	runtime := testdb.App(t, admin)
	if _, err := runtime.Exec(t.Context(), `INSERT INTO identity.memberships(group_id,user_id) VALUES($1::uuid,$2)`, setup.ID, parents[2].User.Id); err == nil {
		t.Fatal("SQL admitted third parent")
	}
	if _, err := runtime.Exec(t.Context(), `UPDATE identity.groups SET kind='workspace' WHERE id=$1::uuid`, setup.ID); err == nil {
		t.Fatal("runtime could remove family protection")
	}
}

func restrictedFamilyFixture(t *testing.T) (*Store, *pgxpool.Pool, []Principal, contract.Group) {
	t.Helper()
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
	parents := []Principal{}
	for _, id := range []string{"a", "b", "c"} {
		p, err := store.Resolve(t.Context(), "family-"+id, id+"@example.test", "")
		if err != nil {
			t.Fatal(err)
		}
		parents = append(parents, p)
	}
	family, err := store.CreateFamilySetup(t.Context(), parents[0].User.Id, "Two homes", "create-family")
	if err != nil {
		t.Fatal(err)
	}
	return store, admin, parents, family
}

func TestRestrictedFamilyCannotAdmitAThirdDeclaredParent(t *testing.T) {
	store, _, parents, family := restrictedFamilyFixture(t)
	invite, err := store.Invite(t.Context(), parents[0].User.Id, family.ID, parents[1].User.Email, "invite-second")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.Accept(t.Context(), parents[1].User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Invite(t.Context(), parents[0].User.Id, family.ID, parents[2].User.Email, "invite-third"); err == nil {
		t.Fatal("full family accepted a third-parent invitation")
	}
}

func TestFamilyCreatorCannotRemoveEitherDeclaredParentThroughWorkspaceAdministration(t *testing.T) {
	store, admin, parents, family := restrictedFamilyFixture(t)
	invite, err := store.Invite(t.Context(), parents[0].User.Id, family.ID, parents[1].User.Email, "second")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.Accept(t.Context(), parents[1].User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	if err := store.Remove(t.Context(), parents[0].User.Id, family.ID, parents[1].User.Id); err == nil {
		t.Fatal("creator removed the other declared parent")
	}
	runtime := testdb.App(t, admin)
	if _, err := runtime.Exec(t.Context(), `DELETE FROM identity.memberships WHERE group_id=$1::uuid AND user_id=$2`, family.ID, parents[1].User.Id); err == nil {
		t.Fatal("runtime SQL bypassed family membership protection")
	}
	members, err := store.Members(t.Context(), parents[0].User.Id, family.ID)
	if err != nil || len(members) != 2 {
		t.Fatal("denied removal changed family membership")
	}
}

func TestConcurrentRuntimeInsertsCannotFillTheSameFamilySlotTwice(t *testing.T) {
	_, admin, parents, setup := restrictedFamilyFixture(t)
	runtime := testdb.App(t, admin)
	results := make(chan error, 2)
	for _, parent := range parents[1:] {
		go func() {
			_, err := runtime.Exec(t.Context(), `INSERT INTO identity.memberships(group_id,user_id) VALUES($1::uuid,$2)`, setup.ID, parent.User.Id)
			results <- err
		}()
	}
	succeeded := 0
	for range 2 {
		if err := <-results; err == nil {
			succeeded++
		}
	}
	var count int
	if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM identity.memberships WHERE group_id=$1::uuid`, setup.ID).Scan(&count); err != nil || succeeded != 1 || count != 2 {
		t.Fatal("concurrent SQL created unsupported parent slots")
	}
}
