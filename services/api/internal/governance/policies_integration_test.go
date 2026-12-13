//go:build integration

package governance

import (
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"sync"
	"testing"
)

func TestPolicyAcceptanceIsExplicitVersionedPrivateAndDurable(t *testing.T) {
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
	a, err := users.Resolve(t.Context(), "policy-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := users.Resolve(t.Context(), "policy-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	store := New(pool)
	initial, err := store.PolicyAcceptance(t.Context(), a.User.Id)
	if err != nil || initial.AcceptedAt != nil {
		t.Fatalf("unexpected initial acceptance: %v", err)
	}
	// A retained receipt for the published prior notice cannot satisfy new content.
	if _, err := admin.Exec(t.Context(), `INSERT INTO governance.commands(actor_id,scope,key_hash,body_hash,revision) VALUES($1,$2,$3,$4,1)`, a.User.Id, "policy:development-2026-12-13.1:1ba36584d452054a53d2694d34c55796ac250b3d622d340f9fc8fb0f39ff55e5", make([]byte, 32), make([]byte, 32)); err != nil {
		t.Fatal(err)
	}
	current, err := store.PolicyAcceptance(t.Context(), a.User.Id)
	if err != nil || current.AcceptedAt != nil {
		t.Fatalf("prior notice receipt silently accepted new terms: %v", err)
	}
	in := contract.PolicyAcceptanceInput{Version: initial.Policy.Version, ContentHash: initial.Policy.ContentHash, PrivacyAcknowledged: true, TermsAccepted: true}
	invalid := in
	invalid.PrivacyAcknowledged = false
	if _, err := store.AcceptPolicies(t.Context(), a.User.Id, invalid, "policy-one"); !errors.Is(err, ErrInvalid) {
		t.Fatalf("unchecked privacy accepted: %v", err)
	}
	invalid = in
	invalid.ContentHash = "stale"
	if _, err := store.AcceptPolicies(t.Context(), a.User.Id, invalid, "policy-one"); !errors.Is(err, ErrStale) {
		t.Fatalf("changed policy accepted: %v", err)
	}
	first, err := store.AcceptPolicies(t.Context(), a.User.Id, in, "policy-one")
	if err != nil || first.AcceptedAt == nil {
		t.Fatalf("accept: %v", err)
	}
	reopened, err := New(pool).PolicyAcceptance(t.Context(), a.User.Id)
	if err != nil || reopened.AcceptedAt == nil || !first.AcceptedAt.Equal(*reopened.AcceptedAt) {
		t.Fatalf("acceptance not durable: %v", err)
	}
	other, err := store.PolicyAcceptance(t.Context(), b.User.Id)
	if err != nil || other.AcceptedAt != nil {
		t.Fatalf("cross-account receipt: %v", err)
	}
	var wg sync.WaitGroup
	for range 4 {
		wg.Go(func() {
			repeat, err := store.AcceptPolicies(t.Context(), a.User.Id, in, "another-key")
			if err != nil || repeat.AcceptedAt == nil || !first.AcceptedAt.Equal(*repeat.AcceptedAt) {
				t.Errorf("repeat changed acceptance: %v", err)
			}
		})
	}
	wg.Wait()
	var count int
	if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM governance.commands WHERE actor_id=$1`, a.User.Id).Scan(&count); err != nil || count != 2 {
		t.Fatalf("duplicate acceptance receipts: %d %v", count, err)
	}
}
