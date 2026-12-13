//go:build integration

package governance

import (
	"context"
	"errors"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"strings"
	"testing"
	"time"
)

func TestPrivateResidencePersistsAndReplaysOriginalReceipt(t *testing.T) {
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
	pool := testdb.App(t, admin)
	people := identity.New(pool)
	a, err := people.Resolve(t.Context(), "governance-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := people.Resolve(t.Context(), "governance-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	store := New(pool)
	initial, err := store.Onboarding(t.Context(), a)
	if err != nil || !initial.SetupRequired || initial.Residence != nil || bool(initial.CareContext.AuthorityVerified) {
		t.Fatalf("initial setup: %v", err)
	}
	input := contract.ResidenceInput{ExpectedRevision: 0, Location: contract.GovernanceLocation{CountryCode: "AU", Subdivision: "AU-VIC"}}
	first, err := store.SetResidence(t.Context(), a.User.Id, input, "residence-one")
	if err != nil || first.Revision != 1 {
		t.Fatalf("save: %v", err)
	}
	input.ExpectedRevision = 1
	input.Location.Subdivision = "AU-NSW"
	second, err := store.SetResidence(t.Context(), a.User.Id, input, "residence-two")
	if err != nil || second.Revision != 2 {
		t.Fatalf("second save: %v", err)
	}
	input.ExpectedRevision = 0
	input.Location.Subdivision = "AU-VIC"
	replay, err := store.SetResidence(t.Context(), a.User.Id, input, "residence-one")
	if err != nil || replay.Revision != 1 {
		t.Fatalf("original receipt replay: %v", err)
	}
	reopened, err := New(pool).Onboarding(t.Context(), a)
	if err != nil || reopened.Residence == nil || reopened.Residence.Revision != 2 || reopened.Residence.Location.Subdivision != "AU-NSW" {
		t.Fatalf("persisted location: %v", err)
	}
	for _, subdivision := range []string{"\u00a0", "\u3000", "\u00a0London"} {
		invalid := contract.ResidenceInput{ExpectedRevision: 2, Location: contract.GovernanceLocation{CountryCode: "GB", Subdivision: subdivision}}
		if _, err := store.SetResidence(t.Context(), a.User.Id, invalid, "invalid-unicode"); !errors.Is(err, ErrInvalid) {
			t.Fatalf("blank/untrimmed Unicode location was accepted: %v", err)
		}
	}
	other, err := store.Onboarding(t.Context(), b)
	if err != nil || other.Residence != nil {
		t.Fatalf("private residence crossed accounts: %v", err)
	}
}

func TestGovernanceSchemaVerificationCoversNewTablesAndImmutableReceipts(t *testing.T) {
	admin := testdb.New(t)
	conn, err := admin.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	if err := database.Migrate(t.Context(), conn.Conn()); err != nil {
		t.Fatal(err)
	}
	report, err := database.Verify(t.Context(), conn.Conn())
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, table := range report.Tables {
		if table == "governance.commands" {
			found = true
		}
	}
	if !found {
		t.Fatal("schema verification omitted governance tables")
	}
	if _, err := conn.Exec(t.Context(), `GRANT UPDATE ON governance.commands TO co_parenting_app`); err != nil {
		t.Fatal(err)
	}
	if _, err := database.Verify(t.Context(), conn.Conn()); err == nil {
		t.Fatal("mutable command ledger was accepted")
	}
}

func TestCareDeclarationReplayCanonicalisesUUIDScope(t *testing.T) {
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
	pool := testdb.App(t, admin)
	people := identity.New(pool)
	a, err := people.Resolve(t.Context(), "care-alias-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	store := New(pool)
	initial, err := store.Onboarding(t.Context(), a)
	if err != nil {
		t.Fatal(err)
	}
	input := contract.CareDeclarationInput{MembershipId: initial.CareContext.MembershipId, Location: contract.GovernanceLocation{CountryCode: "AU", Subdivision: "AU-QLD"}}
	first, err := store.SetCareDeclaration(t.Context(), a.User.Id, a.Group.ID, input, "care-command")
	if err != nil || first.Revision != 1 {
		t.Fatal(err)
	}
	input.MembershipId = strings.ToUpper(input.MembershipId)
	replay, err := store.SetCareDeclaration(t.Context(), a.User.Id, strings.ToUpper(a.Group.ID), input, "care-command")
	if err != nil || replay.Revision != 1 {
		t.Fatalf("equivalent UUIDs changed the replay scope: %v", err)
	}
}

func TestConcurrentResidenceCommandsHaveOneEffectAndStaleWritersCannotOverwrite(t *testing.T) {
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
	pool := testdb.App(t, admin)
	users := identity.New(pool)
	a, err := users.Resolve(t.Context(), "concurrent-residence", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	store := New(pool)
	input := contract.ResidenceInput{Location: contract.GovernanceLocation{CountryCode: "AU", Subdivision: "AU-VIC"}}
	start := make(chan struct{})
	results := make(chan error, 12)
	for range 12 {
		go func() {
			<-start
			r, e := store.SetResidence(t.Context(), a.User.Id, input, "same-command")
			if e == nil && r.Revision != 1 {
				e = fmt.Errorf("unexpected receipt revision %d", r.Revision)
			}
			results <- e
		}()
	}
	close(start)
	for range 12 {
		if err := <-results; err != nil {
			t.Fatal(err)
		}
	}
	inputs := []contract.ResidenceInput{{ExpectedRevision: 1, Location: contract.GovernanceLocation{CountryCode: "AU", Subdivision: "AU-NSW"}}, {ExpectedRevision: 1, Location: contract.GovernanceLocation{CountryCode: "NZ", Subdivision: "Wellington"}}}
	start = make(chan struct{})
	results = make(chan error, 2)
	for i, in := range inputs {
		go func(i int, in contract.ResidenceInput) {
			<-start
			_, e := store.SetResidence(t.Context(), a.User.Id, in, fmt.Sprintf("racing-%d", i))
			results <- e
		}(i, in)
	}
	close(start)
	success, stale := 0, 0
	for range 2 {
		err := <-results
		switch {
		case err == nil:
			success++
		case errors.Is(err, ErrStale):
			stale++
		default:
			t.Fatal(err)
		}
	}
	if success != 1 || stale != 1 {
		t.Fatal("stale writers were not serialised")
	}
	var count int
	if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM governance.commands WHERE actor_id=$1`, a.User.Id).Scan(&count); err != nil || count != 2 {
		t.Fatalf("duplicate/partial command effects: %d %v", count, err)
	}
	reopened, err := store.Onboarding(t.Context(), a)
	if err != nil || reopened.Residence.Revision != 2 {
		t.Fatalf("concurrent result did not persist: %v", err)
	}
}

func TestCareDeclarationsStayPrivateAndDoNotReviveAfterRejoin(t *testing.T) {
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
	pool := testdb.App(t, admin)
	users := identity.New(pool)
	a, err := users.Resolve(t.Context(), "care-membership-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := users.Resolve(t.Context(), "care-membership-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), a.User.Id, a.Group.ID, b.User.Email, "invite-one")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := users.Accept(t.Context(), b.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	b.Group = a.Group
	store := New(pool)
	own, err := store.Onboarding(t.Context(), b)
	if err != nil {
		t.Fatal(err)
	}
	input := contract.CareDeclarationInput{MembershipId: own.CareContext.MembershipId, Location: contract.GovernanceLocation{CountryCode: "AU", Subdivision: "AU-TAS"}}
	if _, err := store.SetCareDeclaration(t.Context(), b.User.Id, a.Group.ID, input, "care-declare"); err != nil {
		t.Fatal(err)
	}
	owner, err := store.Onboarding(t.Context(), a)
	if err != nil || owner.OwnCareDeclaration != nil || owner.CareContext.Status != contract.Unset {
		t.Fatalf("another member's declaration affected the private projection: %v", err)
	}
	if err := users.Remove(t.Context(), a.User.Id, a.Group.ID, b.User.Id); err != nil {
		t.Fatal(err)
	}
	if _, err := store.SetCareDeclaration(t.Context(), b.User.Id, a.Group.ID, input, "care-declare"); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("revoked member replayed a receipt: %v", err)
	}
	invite, err = users.Invite(t.Context(), a.User.Id, a.Group.ID, b.User.Email, "invite-two")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := users.Accept(t.Context(), b.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	rejoined, err := store.Onboarding(t.Context(), b)
	if err != nil || rejoined.OwnCareDeclaration != nil || rejoined.CareContext.MembershipId == input.MembershipId {
		t.Fatalf("old generation revived: %v", err)
	}
	if _, err := store.SetCareDeclaration(t.Context(), b.User.Id, a.Group.ID, input, "care-declare"); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("stale generation was reused: %v", err)
	}
	input.MembershipId = rejoined.CareContext.MembershipId
	if result, err := store.SetCareDeclaration(t.Context(), b.User.Id, a.Group.ID, input, "care-declare"); err != nil || result.Revision != 1 {
		t.Fatalf("explicit new-generation declaration failed: %v", err)
	}
}

func TestReceiptFailureRollsBackLocationAndRuntimeCannotRewriteIdentityOrReceipt(t *testing.T) {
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
	pool := testdb.App(t, admin)
	users := identity.New(pool)
	a, err := users.Resolve(t.Context(), "atomic-residence", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := admin.Exec(t.Context(), `CREATE FUNCTION governance.reject_fixture_receipt() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic receipt failure'; END $$; CREATE TRIGGER reject_fixture_receipt BEFORE INSERT ON governance.commands FOR EACH ROW EXECUTE FUNCTION governance.reject_fixture_receipt()`); err != nil {
		t.Fatal(err)
	}
	store := New(pool)
	input := contract.ResidenceInput{Location: contract.GovernanceLocation{CountryCode: "AU", Subdivision: "AU-NT"}}
	if _, err := store.SetResidence(t.Context(), a.User.Id, input, "atomic-command"); err == nil {
		t.Fatal("failed receipt was reported successful")
	}
	reopened, err := store.Onboarding(t.Context(), a)
	if err != nil || reopened.Residence != nil {
		t.Fatalf("partial location survived receipt failure: %v", err)
	}
	if _, err := admin.Exec(t.Context(), `DROP TRIGGER reject_fixture_receipt ON governance.commands`); err != nil {
		t.Fatal(err)
	}
	if result, err := store.SetResidence(t.Context(), a.User.Id, input, "atomic-command"); err != nil || result.Revision != 1 {
		t.Fatalf("retry after atomic failure: %v", err)
	}
	for _, sql := range []string{`UPDATE governance.residences SET user_id='different-actor'`, `UPDATE governance.commands SET revision=99`, `DELETE FROM governance.commands`, `INSERT INTO governance.countries(code,name) VALUES('ZZ','Not a country')`} {
		if _, err := pool.Exec(t.Context(), sql); err == nil {
			t.Fatal("runtime exceeded governance grants")
		}
	}
	if _, err := pool.Exec(t.Context(), `INSERT INTO governance.residences(user_id,country_code,subdivision,revision) VALUES('atomic-residence','AU','not-a-state',2) ON CONFLICT(user_id) DO UPDATE SET subdivision=EXCLUDED.subdivision`); err == nil {
		t.Fatal("SQL accepted an invalid Australian subdivision")
	}
}

func TestCareWriteWithMissingGroupCannotBecomeAnAccountResidenceWrite(t *testing.T) {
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
	pool := testdb.App(t, admin)
	users := identity.New(pool)
	a, err := users.Resolve(t.Context(), "care-empty-scope", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	store := New(pool)
	initial, err := store.Onboarding(t.Context(), a)
	if err != nil {
		t.Fatal(err)
	}
	input := contract.CareDeclarationInput{MembershipId: initial.CareContext.MembershipId, Location: contract.GovernanceLocation{CountryCode: "AU", Subdivision: "AU-SA"}}
	if _, err := store.SetCareDeclaration(t.Context(), a.User.Id, "", input, "care-command"); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("missing care scope changed another resource: %v", err)
	}
	reopened, err := store.Onboarding(t.Context(), a)
	if err != nil || reopened.Residence != nil || reopened.OwnCareDeclaration != nil {
		t.Fatal("missing scope created data")
	}
}

func TestConcurrentRemovalDoesNotDeadlockADeclarationHoldingMembership(t *testing.T) {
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
	config := admin.Config()
	config.ConnConfig.RuntimeParams["application_name"] = "governance-removal-fixture"
	config.AfterConnect = func(ctx context.Context, conn *pgx.Conn) error {
		_, err := conn.Exec(ctx, "SET ROLE co_parenting_app")
		return err
	}
	pool, err := pgxpool.NewWithConfig(t.Context(), config)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	users := identity.New(pool)
	a, err := users.Resolve(t.Context(), "removal-owner", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := users.Resolve(t.Context(), "removal-member", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), a.User.Id, a.Group.ID, b.User.Email, "invite")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := users.Accept(t.Context(), b.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	b.Group = a.Group
	store := New(pool)
	initial, err := store.Onboarding(t.Context(), b)
	if err != nil {
		t.Fatal(err)
	}
	input := contract.CareDeclarationInput{MembershipId: initial.CareContext.MembershipId, Location: contract.GovernanceLocation{CountryCode: "AU", Subdivision: "AU-WA"}}
	tx, err := admin.Begin(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(context.Background())
	if _, err := tx.Exec(t.Context(), `SET LOCAL lock_timeout='2s';`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(t.Context(), `SELECT id FROM identity.groups WHERE id=$1::uuid FOR UPDATE`, a.Group.ID); err != nil {
		t.Fatal(err)
	}
	result := make(chan error, 1)
	go func() {
		_, e := store.SetCareDeclaration(t.Context(), b.User.Id, a.Group.ID, input, "racing-removal")
		result <- e
	}()
	deadline := time.Now().Add(2 * time.Second)
	for {
		var waiting bool
		if err := admin.QueryRow(t.Context(), `SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND application_name='governance-removal-fixture' AND wait_event_type='Lock')`).Scan(&waiting); err != nil {
			t.Fatal(err)
		}
		if waiting {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("declaration did not reach its contested lock")
		}
		time.Sleep(5 * time.Millisecond)
	}
	if _, err := tx.Exec(t.Context(), `DELETE FROM identity.memberships WHERE group_id=$1::uuid AND user_id=$2`, a.Group.ID, b.User.Id); err != nil {
		t.Fatalf("removal deadlocked with the declaration: %v", err)
	}
	if err := tx.Commit(t.Context()); err != nil {
		t.Fatal(err)
	}
	if err := <-result; !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("declaration did not reauthorise after removal: %v", err)
	}
}
