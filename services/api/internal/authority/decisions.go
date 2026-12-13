package authority

import (
	"context"
	"errors"
	"regexp"
	"slices"

	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

func staffCase(ctx context.Context, tx pgx.Tx, actor, id string, lock bool) (caseRecord, error) {
	suffix := ""
	if lock {
		c, err := staffCase(ctx, tx, actor, id, false)
		if err != nil {
			return c, err
		}
		if _, err := lockFamily(ctx, tx, c.a, c.family); err != nil {
			return c, err
		}

		suffix = " FOR UPDATE OF c"
	}
	return scanCase(tx.QueryRow(ctx, `SELECT `+caseColumns+` FROM authority.cases c WHERE c.id=$2::uuid AND `+staffEligible+suffix, actor, id))
}
func lockRoles(ctx context.Context, tx pgx.Tx, actors ...string) error {
	slices.Sort(actors)
	for _, actor := range slices.Compact(actors) {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,27122027))`, actor); err != nil {
			return err
		}
	}
	return nil
}
func active(ctx context.Context, tx pgx.Tx, actor, role string) (bool, error) {
	var yes bool
	err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM authority.reviewer_bindings WHERE user_id=$1 AND role=$2 AND active)`, actor, role).Scan(&yes)
	return yes, err
}
func (s *Store) Claim(ctx context.Context, actor, id string, input contract.AccessReviewClaimInput, key string) (result contract.AccessReviewReceipt, err error) {
	id, err = canonical(id)
	if err != nil {
		return
	}
	if !input.Confirmed || !validRevision(input.ExpectedRevision) || !policyMatches(input.PolicyVersion, input.PolicyHash) || (input.Duty != "reviewer" && input.Duty != "approver") {
		return result, ErrInvalid
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		c, err := staffCase(ctx, tx, actor, id, true)
		if err != nil {
			return err
		}
		people := []string{actor}
		if c.reviewer != nil {
			people = append(people, *c.reviewer)
		}
		if c.approver != nil {
			people = append(people, *c.approver)
		}
		if err := lockRoles(ctx, tx, people...); err != nil {
			return err
		}
		allowed, err := active(ctx, tx, actor, input.Duty)
		if err != nil {
			return err
		}
		if !allowed {
			return ErrDenied
		}
		if s.expired(c) || c.status == "expired" {
			return ErrExpired
		}
		scope := "claim:" + id
		old, body, keyHash, err := replay[contract.AccessReviewReceipt](ctx, tx, actor, scope, key, input)
		if err != nil {
			return err
		}
		if old != nil {
			result = *old
			return nil
		}
		if c.revision != input.ExpectedRevision {
			return ErrStale
		}
		if c.policyHash != input.PolicyHash || c.policyVersion != input.PolicyVersion {
			return ErrDenied
		}
		if input.Duty == "reviewer" {
			if c.status != "queued" && c.status != "under_review" && c.status != "proposed" {
				return ErrDenied
			}
			if c.reviewer != nil {
				yes, err := active(ctx, tx, *c.reviewer, "reviewer")
				if err != nil {
					return err
				}
				if yes {
					return ErrDenied
				}
			}
			if _, err := tx.Exec(ctx, `UPDATE authority.cases SET assigned_reviewer=$2,assigned_approver=NULL,current_proposal_id=NULL,status='under_review',revision=revision+1 WHERE id=$1::uuid`, id, actor); err != nil {
				return err
			}
		} else {
			if c.status != "proposed" || c.reviewer == nil || *c.reviewer == actor {
				return ErrDenied
			}
			yes, err := active(ctx, tx, *c.reviewer, "reviewer")
			if err != nil {
				return err
			}
			if !yes {
				return ErrDenied
			}
			if c.approver != nil {
				yes, err := active(ctx, tx, *c.approver, "approver")
				if err != nil {
					return err
				}
				if yes {
					return ErrDenied
				}
			}
			if _, err := tx.Exec(ctx, `UPDATE authority.cases SET assigned_approver=$2,revision=revision+1 WHERE id=$1::uuid`, id, actor); err != nil {
				return err
			}
		}
		c.revision++
		result = receipt(c)
		return remember(ctx, tx, actor, scope, body, keyHash, result)
	})
	return
}

var verificationReference = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._:-]{2,79}$`)

func (s *Store) Propose(ctx context.Context, actor, id string, input contract.AccessReviewProposalInput, key string) (result contract.AccessReviewReceipt, err error) {
	id, err = canonical(id)
	if err != nil {
		return
	}
	checks := input.IdentityChecked && input.AuthorityChecked && input.ContactChecked && input.JurisdictionChecked && input.MinimisationChecked
	if !input.Confirmed || !validRevision(input.ExpectedRevision) || !verificationReference.MatchString(input.VerificationReference) {
		return result, ErrInvalid
	}
	switch input.Decision {
	case "approve_access":
		if !checks || input.Reason != "scope_confirmed" || input.ExpiresAt == nil || !input.ExpiresAt.After(s.now()) || input.ExpiresAt.After(s.now().AddDate(0, 0, Policy().MaxGrantDays)) {
			return result, ErrInvalid
		}
	case "deny_access":
		if input.ExpiresAt != nil || !slices.Contains([]string{"evidence_incomplete", "unsupported_scope", "contact_restricted", "not_authorised"}, input.Reason) {
			return result, ErrInvalid
		}
	case "uphold":
		if input.ExpiresAt != nil || input.Reason != "uphold" {
			return result, ErrInvalid
		}
	default:
		return result, ErrInvalid
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		c, err := staffCase(ctx, tx, actor, id, true)
		if err != nil {
			return err
		}
		if err := lockRoles(ctx, tx, actor); err != nil {
			return err
		}
		yes, err := active(ctx, tx, actor, "reviewer")
		if err != nil {
			return err
		}
		if !yes || c.reviewer == nil || *c.reviewer != actor {
			return ErrDenied
		}
		if s.expired(c) || c.status == "expired" {
			return ErrExpired
		}
		scope := "proposal:" + id
		old, body, keyHash, err := replay[contract.AccessReviewReceipt](ctx, tx, actor, scope, key, input)
		if err != nil {
			return err
		}
		if old != nil {
			result = *old
			return nil
		}
		if c.revision != input.ExpectedRevision {
			return ErrStale
		}
		if c.status != "under_review" || input.Decision == "uphold" && c.appealOf == nil {
			return ErrDenied
		}
		proposal, err := newID()
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `INSERT INTO authority.proposals(id,review_id,reviewer_id,decision,reason,expires_at,verification_reference,checks_passed) VALUES($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8)`, proposal, id, actor, input.Decision, input.Reason, input.ExpiresAt, input.VerificationReference, checks); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `UPDATE authority.cases SET current_proposal_id=$2::uuid,status='proposed',revision=revision+1 WHERE id=$1::uuid`, id, proposal); err != nil {
			return err
		}
		c.revision++
		result = receipt(c)
		return remember(ctx, tx, actor, scope, body, keyHash, result)
	})
	return
}
func proposalOf(ctx context.Context, tx pgx.Tx, id string) (p contract.AccessReviewProposal, err error) {
	err = tx.QueryRow(ctx, `SELECT id::text,decision,reason,expires_at,verification_reference,checks_passed FROM authority.proposals WHERE id=$1::uuid`, id).Scan(&p.ID, &p.Decision, &p.Reason, &p.ExpiresAt, &p.VerificationReference, &p.ChecksPassed)
	return
}
func (s *Store) Decide(ctx context.Context, actor, id string, input contract.AccessReviewDecisionInput, key string) (result contract.AccessReviewReceipt, err error) {
	id, err = canonical(id)
	if err != nil {
		return
	}
	if !input.Confirmed || !validRevision(input.ExpectedRevision) || !validRevision(input.ExpectedAccessRevision) {
		return result, ErrInvalid
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		c, err := staffCase(ctx, tx, actor, id, true)
		if err != nil {
			return err
		}
		if c.reviewer == nil || c.approver == nil || *c.approver != actor || *c.reviewer == actor {
			return ErrDenied
		}
		if err := lockRoles(ctx, tx, actor, *c.reviewer); err != nil {
			return err
		}
		yes, err := active(ctx, tx, actor, "approver")
		if err != nil {
			return err
		}
		reviewerActive, err := active(ctx, tx, *c.reviewer, "reviewer")
		if err != nil {
			return err
		}
		if !yes || !reviewerActive {
			return ErrDenied
		}
		if s.expired(c) || c.status == "expired" {
			return ErrExpired
		}
		scope := "decision:" + id
		old, body, keyHash, err := replay[contract.AccessReviewReceipt](ctx, tx, actor, scope, key, input)
		if err != nil {
			return err
		}
		if old != nil {
			result = *old
			return nil
		}
		if c.revision != input.ExpectedRevision {
			return ErrStale
		}
		if c.status != "proposed" || c.proposal == nil {
			return ErrDenied
		}
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,27122028))`, c.child); err != nil {
			return err
		}
		var accessRevision int
		err = tx.QueryRow(ctx, `SELECT revision FROM authority.child_access WHERE child_id=$1::uuid FOR UPDATE`, c.child).Scan(&accessRevision)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if accessRevision != input.ExpectedAccessRevision {
			return ErrStale
		}
		p, err := proposalOf(ctx, tx, *c.proposal)
		if err != nil {
			return err
		}
		if p.Decision == "approve_access" && (p.ExpiresAt == nil || !p.ExpiresAt.After(s.now()) || p.ExpiresAt.After(s.now().AddDate(0, 0, Policy().MaxGrantDays))) {
			return ErrStale
		}
		decision, err := newID()
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `INSERT INTO authority.decisions(id,review_id,proposal_id,approver_id) VALUES($1::uuid,$2::uuid,$3::uuid,$4)`, decision, id, p.ID, actor); err != nil {
			return err
		}
		status := "denied"
		if p.Decision == "approve_access" {
			status = "approved"
		}
		if p.Decision == "uphold" {
			if c.appealOf == nil {
				return ErrDenied
			}
			if err := tx.QueryRow(ctx, `SELECT status FROM authority.cases WHERE id=$1::uuid`, *c.appealOf).Scan(&status); err != nil {
				return err
			}
		} else {
			if _, err := tx.Exec(ctx, `INSERT INTO authority.child_access(child_id,decision_id,revision,enabled,expires_at) VALUES($1::uuid,$2::uuid,$3,$4,$5) ON CONFLICT(child_id) DO UPDATE SET decision_id=EXCLUDED.decision_id,revision=EXCLUDED.revision,enabled=EXCLUDED.enabled,expires_at=EXCLUDED.expires_at`, c.child, decision, accessRevision+1, p.Decision == "approve_access", p.ExpiresAt); err != nil {
				return err
			}
		}
		if _, err := tx.Exec(ctx, `UPDATE authority.cases SET decision_id=$2::uuid,status=$3,revision=revision+1 WHERE id=$1::uuid`, id, decision, status); err != nil {
			return err
		}
		c.revision++
		result = receipt(c)
		return remember(ctx, tx, actor, scope, body, keyHash, result)
	})
	return
}
func (s *Store) StaffCase(ctx context.Context, actor, id string) (result contract.StaffAccessReview, err error) {
	id, err = canonical(id)
	if err != nil {
		return
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		c, err := staffCase(ctx, tx, actor, id, false)
		if err != nil {
			return err
		}
		if err := lockRoles(ctx, tx, actor); err != nil {
			return err
		}
		access, err := roles(ctx, tx, actor)
		if err != nil {
			return err
		}
		reviewer := access.CanReview && c.reviewer != nil && *c.reviewer == actor
		approver := access.CanApprove && c.approver != nil && *c.approver == actor
		if !reviewer && !approver {
			return identity.ErrNotFound
		}
		result.Review = publicCase(s.effective(c), actor)
		result.CanPropose = reviewer && c.status == "under_review" && !s.expired(c)
		result.CanDecide = approver && c.status == "proposed" && !s.expired(c)
		if err := tx.QueryRow(ctx, `SELECT name FROM identity.groups WHERE id=$1::uuid`, c.family).Scan(&result.FamilyName); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `SELECT id,email,NULLIF(display_name,'') FROM identity.users WHERE id IN($1,$2) ORDER BY id`, c.a, c.b)
		if err != nil {
			return err
		}
		result.Participants, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (contract.User, error) {
			var u contract.User
			err := row.Scan(&u.Id, &u.Email, &u.Name)
			return u, err
		})
		if err != nil {
			return err
		}
		if c.proposal != nil {
			p, err := proposalOf(ctx, tx, *c.proposal)
			if err != nil {
				return err
			}
			result.Proposal = &p
		}
		if c.reviewer != nil {
			u, err := staffUser(ctx, tx, *c.reviewer)
			if err != nil {
				return err
			}
			result.AssignedReviewer = &u
		}
		if c.approver != nil {
			u, err := staffUser(ctx, tx, *c.approver)
			if err != nil {
				return err
			}
			result.AssignedApprover = &u
		}
		err = tx.QueryRow(ctx, `SELECT revision FROM authority.child_access WHERE child_id=$1::uuid`, c.child).Scan(&result.AccessRevision)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		return err
	})
	return
}
func staffUser(ctx context.Context, tx pgx.Tx, id string) (u contract.User, err error) {
	err = tx.QueryRow(ctx, `SELECT id,email,NULLIF(display_name,'') FROM identity.users WHERE id=$1`, id).Scan(&u.Id, &u.Email, &u.Name)
	return
}
