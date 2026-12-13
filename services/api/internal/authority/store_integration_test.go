//go:build integration

package authority

import (
	"errors"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/delivery"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

func fixture(t *testing.T) (*Store, *pgxpool.Pool, []identity.Principal, contract.Group) {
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
	users := identity.New(testdb.App(t, admin))
	people := []identity.Principal{}
	for _, id := range []string{"parent-a", "parent-b", "foreign", "reviewer-a", "approver-a", "reviewer-b", "approver-b"} {
		person, err := users.Resolve(t.Context(), "authority-"+id, id+"@example.test", "")
		if err != nil {
			t.Fatal(err)
		}
		people = append(people, person)
	}
	group, err := users.CreateFamilySetup(t.Context(), people[0].User.Id, "Synthetic two homes", "family")
	if err != nil {
		t.Fatal(err)
	}
	invitation, err := users.Invite(t.Context(), people[0].User.Id, group.ID, people[1].User.Email, "invite")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := users.Accept(t.Context(), people[1].User.Id, invitation.ID); err != nil {
		t.Fatal(err)
	}
	for _, pair := range []struct {
		index int
		role  string
	}{{3, "reviewer"}, {4, "approver"}, {5, "reviewer"}, {6, "approver"}} {
		if _, err := admin.Exec(t.Context(), `INSERT INTO authority.reviewer_bindings(user_id,role,appointment_reference) VALUES($1,$2,'synthetic-qualification')`, people[pair.index].User.Id, pair.role); err != nil {
			t.Fatal(err)
		}
	}
	return New(testdb.App(t, admin), time.Now), admin, people, group
}

func TestBothParentsMustConsentIndependentlyBeforeAReviewEntersTheStaffQueue(t *testing.T) {
	store, _, people, family := fixture(t)
	policy := Policy()
	input := contract.AccessReviewRequestInput{Consented: true, PolicyVersion: policy.Version, PolicyHash: policy.ContentHash}
	receipt, err := store.Request(t.Context(), people[0].User.Id, family.ID, input, "request")
	if err != nil {
		t.Fatal(err)
	}
	current, err := store.ParentCase(t.Context(), people[1].User.Id, receipt.ReviewID)
	if err != nil || current.Status != "waiting_for_parent" || !current.RequesterConsented || current.OtherConsented || !current.CanConsent {
		t.Fatal("initial request implied the other parent's consent")
	}
	queue, err := store.Queue(t.Context(), people[3].User.Id, "")
	if err != nil || len(queue.Items) != 0 {
		t.Fatal("unconsented case entered staff queue")
	}
	consent := contract.AccessReviewConsentInput{Consented: true, ExpectedRevision: receipt.Revision, PolicyVersion: policy.Version, PolicyHash: policy.ContentHash}
	if _, err := store.Consent(t.Context(), people[0].User.Id, receipt.ReviewID, consent, "self-consent"); !errors.Is(err, ErrDenied) {
		t.Fatal("requester consented for the other parent")
	}
	if _, err := store.Consent(t.Context(), people[2].User.Id, receipt.ReviewID, consent, "foreign-consent"); !errors.Is(err, identity.ErrNotFound) {
		t.Fatal("foreign account consented")
	}
	second, err := store.Consent(t.Context(), people[1].User.Id, receipt.ReviewID, consent, "other-consent")
	if err != nil {
		t.Fatal(err)
	}
	if second.Revision != receipt.Revision+1 {
		t.Fatal("consent revision did not advance exactly once")
	}
	queue, err = store.Queue(t.Context(), people[3].User.Id, "")
	if err != nil || len(queue.Items) != 1 || queue.Items[0].ID != receipt.ReviewID {
		t.Fatal("jointly consented case did not enter staff queue")
	}
	replay, err := store.Consent(t.Context(), people[1].User.Id, receipt.ReviewID, consent, "other-consent")
	if err != nil || replay != second {
		t.Fatal("consent replay changed result")
	}
}

func jointCase(t *testing.T, s *Store, p []identity.Principal, f contract.Group) contract.AccessReviewReceipt {
	t.Helper()
	policy := Policy()
	r, err := s.Request(t.Context(), p[0].User.Id, f.ID, contract.AccessReviewRequestInput{Consented: true, PolicyVersion: policy.Version, PolicyHash: policy.ContentHash}, "request")
	if err != nil {
		t.Fatal(err)
	}
	r, err = s.Consent(t.Context(), p[1].User.Id, r.ReviewID, contract.AccessReviewConsentInput{Consented: true, ExpectedRevision: r.Revision, PolicyVersion: policy.Version, PolicyHash: policy.ContentHash}, "consent")
	if err != nil {
		t.Fatal(err)
	}
	return r
}
func claimInput(revision int, duty string) contract.AccessReviewClaimInput {
	p := Policy()
	return contract.AccessReviewClaimInput{Confirmed: true, ExpectedRevision: revision, PolicyVersion: p.Version, PolicyHash: p.ContentHash, Duty: duty}
}
func TestOnlyAnIndependentAssignedPairCanGrantTimeLimitedProfileAccess(t *testing.T) {
	s, admin, p, f := fixture(t)
	r := jointCase(t, s, p, f)
	if _, err := admin.Exec(t.Context(), `INSERT INTO authority.reviewer_bindings(user_id,role,appointment_reference) VALUES($1,'reviewer','synthetic-parent')`, p[0].User.Id); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Claim(t.Context(), p[0].User.Id, r.ReviewID, claimInput(r.Revision, "reviewer"), "parent-claim"); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("parent claimed case: %v", err)
	}
	r, err := s.Claim(t.Context(), p[3].User.Id, r.ReviewID, claimInput(r.Revision, "reviewer"), "claim")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.StaffCase(t.Context(), p[5].User.Id, r.ReviewID); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("unassigned reviewer read case: %v", err)
	}
	expiry := s.now().Add(24 * time.Hour).UTC().Truncate(time.Second)
	input := contract.AccessReviewProposalInput{Confirmed: true, ExpectedRevision: r.Revision, Decision: "approve_access", Reason: "scope_confirmed", ExpiresAt: &expiry, VerificationReference: "synthetic-check-1", IdentityChecked: true, AuthorityChecked: true, ContactChecked: true, JurisdictionChecked: true, MinimisationChecked: true}
	r, err = s.Propose(t.Context(), p[3].User.Id, r.ReviewID, input, "propose")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Decide(t.Context(), p[3].User.Id, r.ReviewID, contract.AccessReviewDecisionInput{Confirmed: true, ExpectedRevision: r.Revision}, "self-decide"); err == nil {
		t.Fatal("proposer approved own proposal")
	}
	r, err = s.Claim(t.Context(), p[4].User.Id, r.ReviewID, claimInput(r.Revision, "approver"), "claim-approver")
	if err != nil {
		t.Fatal(err)
	}
	decision := contract.AccessReviewDecisionInput{Confirmed: true, ExpectedRevision: r.Revision, ExpectedAccessRevision: 0}
	done, err := s.Decide(t.Context(), p[4].User.Id, r.ReviewID, decision, "decide")
	if err != nil {
		t.Fatal(err)
	}
	replay, err := s.Decide(t.Context(), p[4].User.Id, r.ReviewID, decision, "decide")
	if err != nil || replay != done {
		t.Fatalf("decision replay changed: %v", err)
	}
	var enabled bool
	var revision int
	var expires time.Time
	if err := admin.QueryRow(t.Context(), `SELECT enabled,revision,expires_at FROM authority.child_access WHERE child_id=$1::uuid`, r.ChildID).Scan(&enabled, &revision, &expires); err != nil || !enabled || revision != 1 || !expires.Equal(expiry) {
		t.Fatalf("scoped grant missing: %v", err)
	}
	parent, err := s.ParentCase(t.Context(), p[1].User.Id, r.ReviewID)
	if err != nil || parent.Status != "approved" {
		t.Fatalf("parent cannot reopen decision: %v", err)
	}
}

func TestExpiredRequestCannotBeApprovedOrRevivedByReplayAndFreshRequestNeedsBothConsents(t *testing.T) {
	s, _, p, f := fixture(t)
	now := time.Now().UTC()
	s.now = func() time.Time { return now }
	r := jointCase(t, s, p, f)
	r, err := s.Claim(t.Context(), p[3].User.Id, r.ReviewID, claimInput(r.Revision, "reviewer"), "claim")
	if err != nil {
		t.Fatal(err)
	}
	now = now.Add(48 * time.Hour)
	current, err := s.ParentCase(t.Context(), p[0].User.Id, r.ReviewID)
	if err != nil || current.Status != "expired" || current.CanConsent || current.CanCancel {
		t.Fatalf("expired request still actionable: %v %+v", err, current)
	}
	if _, err := s.Claim(t.Context(), p[5].User.Id, r.ReviewID, claimInput(r.Revision, "reviewer"), "late"); !errors.Is(err, ErrExpired) {
		t.Fatalf("expired claim allowed: %v", err)
	}
	policy := Policy()
	child := r.ChildID
	input := contract.AccessReviewRequestInput{Consented: true, PolicyVersion: policy.Version, PolicyHash: policy.ContentHash, ChildID: &child}
	fresh, err := s.Request(t.Context(), p[0].User.Id, f.ID, input, "fresh-request")
	if err != nil {
		t.Fatal(err)
	}
	if fresh.ReviewID == r.ReviewID || fresh.ChildID != r.ChildID {
		t.Fatal("renewal reused request or lost child scope")
	}
	c, err := s.ParentCase(t.Context(), p[1].User.Id, fresh.ReviewID)
	if err != nil || c.OtherConsented || c.Status != "waiting_for_parent" {
		t.Fatal("renewal inherited old consent")
	}
}

func TestChildDetailsRequireCurrentScopedGrantAndCommandsStoreMetadataOnly(t *testing.T) {
	s, admin, p, f := fixture(t)
	r := jointCase(t, s, p, f)
	if _, err := s.Child(t.Context(), p[0].User.Id, r.ChildID); !errors.Is(err, ErrAccess) {
		t.Fatalf("unreviewed profile readable: %v", err)
	}
	r, err := s.Claim(t.Context(), p[3].User.Id, r.ReviewID, claimInput(r.Revision, "reviewer"), "claim")
	if err != nil {
		t.Fatal(err)
	}
	expiry := time.Now().Add(time.Hour)
	r, err = s.Propose(t.Context(), p[3].User.Id, r.ReviewID, contract.AccessReviewProposalInput{Confirmed: true, ExpectedRevision: r.Revision, Decision: "approve_access", Reason: "scope_confirmed", ExpiresAt: &expiry, VerificationReference: "synthetic-reference", IdentityChecked: true, AuthorityChecked: true, ContactChecked: true, JurisdictionChecked: true, MinimisationChecked: true}, "proposal")
	if err != nil {
		t.Fatal(err)
	}
	r, err = s.Claim(t.Context(), p[4].User.Id, r.ReviewID, claimInput(r.Revision, "approver"), "approver")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Decide(t.Context(), p[4].User.Id, r.ReviewID, contract.AccessReviewDecisionInput{Confirmed: true, ExpectedRevision: r.Revision}, "decision"); err != nil {
		t.Fatal(err)
	}
	input := contract.ReviewedChildProfileInput{PreferredName: "Synthetic Robin", AccessRevision: 1, ConfirmedShare: true}
	saved, err := s.SaveChild(t.Context(), p[0].User.Id, r.ChildID, input, "save")
	if err != nil || saved.Revision != 1 {
		t.Fatalf("save failed: %v", err)
	}
	reopened, err := s.Child(t.Context(), p[1].User.Id, r.ChildID)
	if err != nil || reopened.PreferredName == nil || *reopened.PreferredName != input.PreferredName || reopened.Revision != 1 {
		t.Fatalf("readback failed: %v", err)
	}
	if _, err := s.Child(t.Context(), p[2].User.Id, r.ChildID); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("foreign profile disclosed: %v", err)
	}
	input.PreferredName = "Changed"
	if _, err := s.SaveChild(t.Context(), p[0].User.Id, r.ChildID, input, "save"); !errors.Is(err, ErrConflict) {
		t.Fatalf("changed key did not conflict: %v", err)
	}
	var leak bool
	if err := admin.QueryRow(t.Context(), `SELECT EXISTS(SELECT 1 FROM authority.commands WHERE receipt::text LIKE '%Synthetic Robin%')`).Scan(&leak); err != nil || leak {
		t.Fatal("command retained child details")
	}
	s.now = func() time.Time { return expiry }
	if _, err := s.Child(t.Context(), p[0].User.Id, r.ChildID); !errors.Is(err, ErrAccess) {
		t.Fatalf("expired grant disclosed child: %v", err)
	}
	input.PreferredName = "Synthetic Robin"
	if _, err := s.SaveChild(t.Context(), p[0].User.Id, r.ChildID, input, "save"); !errors.Is(err, ErrAccess) {
		t.Fatalf("replay bypassed expired access: %v", err)
	}
}

func TestCommittedReviewQueuesOneNotificationAndDelayedDeadlineSurvivesWorkerReplay(t *testing.T) {
	s, admin, p, f := fixture(t)
	base := time.Now().UTC().Add(-49 * time.Hour)
	s.now = func() time.Time { return base }
	policy := Policy()
	input := contract.AccessReviewRequestInput{Consented: true, PolicyVersion: policy.Version, PolicyHash: policy.ContentHash}
	r, err := s.Request(t.Context(), p[0].User.Id, f.ID, input, "request")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Request(t.Context(), p[0].User.Id, f.ID, input, "request"); err != nil {
		t.Fatal(err)
	}
	var count int
	if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM reliability.outbox WHERE entity_id=$1 AND entity_type='access_review'`, r.ReviewID).Scan(&count); err != nil || count != 2 {
		t.Fatalf("expected status and deadline only: %d %v", count, err)
	}
	worker := delivery.New(testdb.Worker(t, admin))
	items, err := worker.Claim(t.Context(), 20)
	if err != nil {
		t.Fatal(err)
	}
	for _, item := range items {
		for range 2 {
			if _, err := worker.Deliver(t.Context(), item.Work); err != nil {
				t.Fatal(err)
			}
		}
		if err := worker.Confirm(t.Context(), item.Work); err != nil {
			t.Fatal(err)
		}
	}
	var status string
	if err := admin.QueryRow(t.Context(), `SELECT status FROM authority.cases WHERE id=$1::uuid`, r.ReviewID).Scan(&status); err != nil || status != "expired" {
		t.Fatalf("worker did not expire request: %v %s", err, status)
	}
	if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM activity.events WHERE entity_id=$1 AND entity_type='access_review'`, r.ReviewID).Scan(&count); err != nil || count != 2 {
		t.Fatalf("duplicate notification delivery: %d %v", count, err)
	}
	principal := p[1]
	principal.Group = f
	page, err := delivery.New(testdb.App(t, admin)).List(t.Context(), principal, "")
	if err != nil {
		t.Fatal(err)
	}
	found := 0
	for _, v := range page.Items {
		if v.EntityType == "access_review" {
			found++
		}
	}
	if found != 2 {
		t.Fatalf("other parent cannot see notifications: %d", found)
	}
}

func TestBindingChangesAreDryRunByDefaultAuditedAndUnavailableToTheAppRole(t *testing.T) {
	s, admin, p, _ := fixture(t)
	conn, err := admin.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	in := BindingChange{Subject: p[2].User.Id, Role: "reviewer", Active: true, AppointmentReference: "synthetic-qualification", OperatorReference: "synthetic-approval"}
	if err := ChangeBinding(t.Context(), conn.Conn(), in); err != nil {
		t.Fatal(err)
	}
	access, err := s.Roles(t.Context(), p[2].User.Id)
	if err != nil || access.CanReview {
		t.Fatal("dry run granted role")
	}
	appConn, err := s.pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer appConn.Release()
	in.Apply = true
	if err := ChangeBinding(t.Context(), appConn.Conn(), in); err == nil {
		t.Fatal("app appointed itself")
	}
	if err := ChangeBinding(t.Context(), conn.Conn(), in); err != nil {
		t.Fatal(err)
	}
	in.ExpectedRevision = 1
	in.Active = false
	if err := ChangeBinding(t.Context(), conn.Conn(), in); err != nil {
		t.Fatal(err)
	}
	access, err = s.Roles(t.Context(), p[2].User.Id)
	if err != nil || access.CanReview {
		t.Fatal("revoked binding survived")
	}
	var count int
	if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM authority.reviewer_binding_events WHERE user_id=$1`, p[2].User.Id).Scan(&count); err != nil || count != 2 {
		t.Fatal("missing role audit")
	}
}
func TestConcurrentConsentAndClaimCommandsCommitOneEffectEach(t *testing.T) {
	s, admin, p, f := fixture(t)
	policy := Policy()
	r, err := s.Request(t.Context(), p[0].User.Id, f.ID, contract.AccessReviewRequestInput{Consented: true, PolicyVersion: policy.Version, PolicyHash: policy.ContentHash}, "request")
	if err != nil {
		t.Fatal(err)
	}
	input := contract.AccessReviewConsentInput{Consented: true, ExpectedRevision: r.Revision, PolicyVersion: policy.Version, PolicyHash: policy.ContentHash}
	type outcome struct {
		receipt contract.AccessReviewReceipt
		err     error
	}
	results := make(chan outcome, 2)
	for range 2 {
		go func() {
			value, err := s.Consent(t.Context(), p[1].User.Id, r.ReviewID, input, "same-consent")
			results <- outcome{value, err}
		}()
	}
	a, b := <-results, <-results
	if a.err != nil || b.err != nil || a.receipt != b.receipt {
		t.Fatalf("concurrent replay changed result: %v %v", a.err, b.err)
	}
	claimResults := make(chan error, 2)
	for _, index := range []int{3, 5} {
		go func(i int) {
			_, err := s.Claim(t.Context(), p[i].User.Id, r.ReviewID, claimInput(a.receipt.Revision, "reviewer"), "claim")
			claimResults <- err
		}(index)
	}
	first, second := <-claimResults, <-claimResults
	if (first == nil) == (second == nil) {
		t.Fatalf("expected exactly one claimant: %v %v", first, second)
	}
	var revision int
	if err := admin.QueryRow(t.Context(), `SELECT revision FROM authority.cases WHERE id=$1::uuid`, r.ReviewID).Scan(&revision); err != nil || revision != 3 {
		t.Fatal("race duplicated consent or claim")
	}
}

func approvedCase(t *testing.T, s *Store, p []identity.Principal, f contract.Group) contract.AccessReviewReceipt {
	t.Helper()
	r := jointCase(t, s, p, f)
	var err error
	r, err = s.Claim(t.Context(), p[3].User.Id, r.ReviewID, claimInput(r.Revision, "reviewer"), "claim")
	if err != nil {
		t.Fatal(err)
	}
	expiry := s.now().Add(time.Hour)
	r, err = s.Propose(t.Context(), p[3].User.Id, r.ReviewID, contract.AccessReviewProposalInput{Confirmed: true, ExpectedRevision: r.Revision, Decision: "approve_access", Reason: "scope_confirmed", ExpiresAt: &expiry, VerificationReference: "synthetic-reference", IdentityChecked: true, AuthorityChecked: true, ContactChecked: true, JurisdictionChecked: true, MinimisationChecked: true}, "proposal")
	if err != nil {
		t.Fatal(err)
	}
	r, err = s.Claim(t.Context(), p[4].User.Id, r.ReviewID, claimInput(r.Revision, "approver"), "approver")
	if err != nil {
		t.Fatal(err)
	}
	r, err = s.Decide(t.Context(), p[4].User.Id, r.ReviewID, contract.AccessReviewDecisionInput{Confirmed: true, ExpectedRevision: r.Revision}, "decision")
	if err != nil {
		t.Fatal(err)
	}
	return r
}
func TestAppealRequiresFreshConsentIndependentPairAndUpholdDoesNotExtendAccess(t *testing.T) {
	s, admin, p, f := fixture(t)
	original := approvedCase(t, s, p, f)
	before, err := s.Child(t.Context(), p[0].User.Id, original.ChildID)
	if err != nil {
		t.Fatal(err)
	}
	appeal, err := s.Appeal(t.Context(), p[1].User.Id, original.ReviewID, contract.AccessReviewAppealInput{Confirmed: true, ExpectedRevision: original.Revision, Reason: "process_error"}, "appeal")
	if err != nil {
		t.Fatal(err)
	}
	after, err := s.Child(t.Context(), p[0].User.Id, original.ChildID)
	if err != nil || after.AccessRevision != before.AccessRevision || !after.AccessExpiresAt.Equal(before.AccessExpiresAt) {
		t.Fatal("appeal changed existing grant")
	}
	policy := Policy()
	appeal, err = s.Consent(t.Context(), p[0].User.Id, appeal.ReviewID, contract.AccessReviewConsentInput{Consented: true, ExpectedRevision: appeal.Revision, PolicyVersion: policy.Version, PolicyHash: policy.ContentHash}, "appeal-consent")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Claim(t.Context(), p[3].User.Id, appeal.ReviewID, claimInput(appeal.Revision, "reviewer"), "original-reviewer"); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("original reviewer claimed appeal: %v", err)
	}
	appeal, err = s.Claim(t.Context(), p[5].User.Id, appeal.ReviewID, claimInput(appeal.Revision, "reviewer"), "independent-reviewer")
	if err != nil {
		t.Fatal(err)
	}
	appeal, err = s.Propose(t.Context(), p[5].User.Id, appeal.ReviewID, contract.AccessReviewProposalInput{Confirmed: true, ExpectedRevision: appeal.Revision, Decision: "uphold", Reason: "uphold", VerificationReference: "synthetic-appeal-check"}, "uphold")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Claim(t.Context(), p[4].User.Id, appeal.ReviewID, claimInput(appeal.Revision, "approver"), "original-approver"); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("original approver claimed appeal: %v", err)
	}
	appeal, err = s.Claim(t.Context(), p[6].User.Id, appeal.ReviewID, claimInput(appeal.Revision, "approver"), "independent-approver")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Decide(t.Context(), p[6].User.Id, appeal.ReviewID, contract.AccessReviewDecisionInput{Confirmed: true, ExpectedRevision: appeal.Revision, ExpectedAccessRevision: 1}, "appeal-decision"); err != nil {
		t.Fatal(err)
	}
	after, err = s.Child(t.Context(), p[1].User.Id, original.ChildID)
	if err != nil || after.AccessRevision != 1 || !after.AccessExpiresAt.Equal(before.AccessExpiresAt) {
		t.Fatal("uphold extended or replaced grant")
	}
	if _, err := admin.Exec(t.Context(), `UPDATE identity.memberships SET instance_id=gen_random_uuid() WHERE group_id=$1::uuid AND user_id=$2`, f.ID, p[1].User.Id); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Child(t.Context(), p[0].User.Id, original.ChildID); !errors.Is(err, ErrAccess) {
		t.Fatal("old membership generation revived grant")
	}
	if _, err := s.ParentCase(t.Context(), p[1].User.Id, original.ReviewID); !errors.Is(err, identity.ErrNotFound) {
		t.Fatal("rejoined account read old case")
	}
}
func TestRevokedReviewerCannotProposeAndAnotherReviewerCanRecoverTheCase(t *testing.T) {
	s, admin, p, f := fixture(t)
	r := jointCase(t, s, p, f)
	r, err := s.Claim(t.Context(), p[3].User.Id, r.ReviewID, claimInput(r.Revision, "reviewer"), "claim")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := admin.Exec(t.Context(), `UPDATE authority.reviewer_bindings SET active=false WHERE user_id=$1`, p[3].User.Id); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Propose(t.Context(), p[3].User.Id, r.ReviewID, contract.AccessReviewProposalInput{Confirmed: true, ExpectedRevision: r.Revision, Decision: "deny_access", Reason: "not_authorised", VerificationReference: "synthetic-reference"}, "propose"); !errors.Is(err, ErrDenied) {
		t.Fatalf("revoked reviewer proposed: %v", err)
	}
	if _, err := s.StaffCase(t.Context(), p[3].User.Id, r.ReviewID); !errors.Is(err, identity.ErrNotFound) {
		t.Fatal("revoked reviewer retained evidence access")
	}
	if _, err := s.Claim(t.Context(), p[5].User.Id, r.ReviewID, claimInput(r.Revision, "reviewer"), "recover"); err != nil {
		t.Fatal(err)
	}
}

func TestDatabaseRejectsUnconsentedStaffAssignmentAndUnboundGrant(t *testing.T) {
	s, _, p, f := fixture(t)
	policy := Policy()
	r, err := s.Request(t.Context(), p[0].User.Id, f.ID, contract.AccessReviewRequestInput{Consented: true, PolicyVersion: policy.Version, PolicyHash: policy.ContentHash}, "request")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.pool.Exec(t.Context(), `UPDATE authority.cases SET status='under_review',assigned_reviewer=$2,revision=revision+1 WHERE id=$1::uuid`, r.ReviewID, p[3].User.Id); err == nil {
		t.Fatal("SQL accepted review before both consents")
	}
	if _, err := s.pool.Exec(t.Context(), `INSERT INTO authority.child_access(child_id,decision_id,revision,enabled,expires_at) VALUES($1::uuid,gen_random_uuid(),1,true,now()+interval '1 day')`, r.ChildID); err == nil {
		t.Fatal("SQL accepted grant without independent decision")
	}
	if _, err := s.pool.Exec(t.Context(), `UPDATE authority.cases SET expires_at=now()+interval '100 years' WHERE id=$1::uuid`, r.ReviewID); err == nil {
		t.Fatal("runtime extended request deadline")
	}
}

func TestApprovalAtThe48HourBoundaryFailsWithoutChangingAccess(t *testing.T) {
	s, admin, p, f := fixture(t)
	now := time.Now().UTC()
	s.now = func() time.Time { return now }
	r := jointCase(t, s, p, f)
	r, err := s.Claim(t.Context(), p[3].User.Id, r.ReviewID, claimInput(r.Revision, "reviewer"), "claim")
	if err != nil {
		t.Fatal(err)
	}
	expiry := now.Add(7 * 24 * time.Hour)
	r, err = s.Propose(t.Context(), p[3].User.Id, r.ReviewID, contract.AccessReviewProposalInput{Confirmed: true, ExpectedRevision: r.Revision, Decision: "approve_access", Reason: "scope_confirmed", ExpiresAt: &expiry, VerificationReference: "synthetic-reference", IdentityChecked: true, AuthorityChecked: true, ContactChecked: true, JurisdictionChecked: true, MinimisationChecked: true}, "proposal")
	if err != nil {
		t.Fatal(err)
	}
	r, err = s.Claim(t.Context(), p[4].User.Id, r.ReviewID, claimInput(r.Revision, "approver"), "approver")
	if err != nil {
		t.Fatal(err)
	}
	now = now.Add(48 * time.Hour)
	if _, err := s.Decide(t.Context(), p[4].User.Id, r.ReviewID, contract.AccessReviewDecisionInput{Confirmed: true, ExpectedRevision: r.Revision}, "late-approval"); !errors.Is(err, ErrExpired) {
		t.Fatalf("late approval allowed: %v", err)
	}
	var effects int
	if err := admin.QueryRow(t.Context(), `SELECT (SELECT count(*) FROM authority.decisions WHERE review_id=$1::uuid)+(SELECT count(*) FROM authority.child_access WHERE child_id=$2::uuid)`, r.ReviewID, r.ChildID).Scan(&effects); err != nil || effects != 0 {
		t.Fatal("late approval partially committed")
	}
}
