package authority

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

func (s *Store) Request(ctx context.Context, actor, family string, input contract.AccessReviewRequestInput, key string) (result contract.AccessReviewReceipt, err error) {
	family, err = canonical(family)
	if err != nil {
		return
	}
	if !input.Consented || !policyMatches(input.PolicyVersion, input.PolicyHash) {
		return result, ErrInvalid
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		parents, err := lockFamily(ctx, tx, actor, family)
		if err != nil {
			return err
		}
		scope := "request:" + family
		old, body, keyHash, err := replay[contract.AccessReviewReceipt](ctx, tx, actor, scope, key, input)
		if err != nil {
			return err
		}
		if old != nil {
			if _, err := parentCase(ctx, tx, actor, old.ReviewID, false); err != nil {
				return err
			}
			result = *old
			return nil
		}
		id, err := newID()
		if err != nil {
			return err
		}
		child := ""
		if input.ChildID != nil {
			child, err = canonical(*input.ChildID)
			if err != nil {
				return err
			}
			var found string
			if err := tx.QueryRow(ctx, `SELECT id::text FROM family.child_slots WHERE id=$1::uuid AND family_id=$2::uuid`, child, family).Scan(&found); errors.Is(err, pgx.ErrNoRows) {
				return identity.ErrNotFound
			} else if err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, `UPDATE authority.cases SET status='expired',revision=revision+1 WHERE child_id=$1::uuid AND status IN('waiting_for_parent','queued','under_review','proposed') AND expires_at<=$2`, child, s.now()); err != nil {
				return err
			}
			var open bool
			if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM authority.cases WHERE child_id=$1::uuid AND status IN('waiting_for_parent','queued','under_review','proposed'))`, child).Scan(&open); err != nil {
				return err
			}
			if open {
				return ErrConflict
			}
		} else {
			var count int
			if err := tx.QueryRow(ctx, `SELECT count(*) FROM family.child_slots WHERE family_id=$1::uuid`, family).Scan(&count); err != nil {
				return err
			}
			if count >= 20 {
				return ErrLimit
			}
			child, err = newID()
			if err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, `INSERT INTO family.child_slots(id,family_id) VALUES($1::uuid,$2::uuid)`, child, family); err != nil {
				return err
			}
		}
		var a, b *time.Time
		now := s.now().UTC()
		if parents[0].id == actor {
			a = &now
		} else {
			b = &now
		}
		_, err = tx.Exec(ctx, `INSERT INTO authority.cases(id,public_reference,child_id,family_id,requested_by,parent_a,parent_b,member_a,member_b,consent_a_at,consent_b_at,policy_version,policy_hash,status,retention_review_due_at,created_at,expires_at) VALUES($1::uuid,$2,$3::uuid,$4::uuid,$5,$6,$7,$8::uuid,$9::uuid,$10,$11,$12,$13,'waiting_for_parent',$14,$15,$16)`, id, publicReference(id), child, family, actor, parents[0].id, parents[1].id, parents[0].instance, parents[1].instance, a, b, input.PolicyVersion, input.PolicyHash, now.AddDate(0, 0, Policy().RetentionReviewDays), now, now.Add(48*time.Hour))
		if err != nil {
			return err
		}
		result = contract.AccessReviewReceipt{ReviewID: id, ChildID: child, Revision: 1}
		return remember(ctx, tx, actor, scope, body, keyHash, result)
	})
	return
}
func publicReference(id string) string {
	sum := sha256.Sum256([]byte(id))
	return "R-" + strings.ToUpper(hex.EncodeToString(sum[:8]))
}

func (s *Store) ParentCase(ctx context.Context, actor, id string) (result contract.ParentAccessReview, err error) {
	id, err = canonical(id)
	if err != nil {
		return
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		c, err := parentCase(ctx, tx, actor, id, false)
		if err != nil {
			return err
		}
		result = publicCase(s.effective(c), actor)
		return nil
	})
	return
}
func (s *Store) Consent(ctx context.Context, actor, id string, input contract.AccessReviewConsentInput, key string) (result contract.AccessReviewReceipt, err error) {
	id, err = canonical(id)
	if err != nil {
		return
	}
	if !input.Consented || !validRevision(input.ExpectedRevision) || !policyMatches(input.PolicyVersion, input.PolicyHash) {
		return result, ErrInvalid
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		c, err := parentCase(ctx, tx, actor, id, true)
		if err != nil {
			return err
		}
		if _, err = lockFamily(ctx, tx, actor, c.family); err != nil {
			return err
		}
		if s.expired(c) || c.status == "expired" {
			return ErrExpired
		}
		scope := "consent:" + id
		old, body, keyHash, err := replay[contract.AccessReviewReceipt](ctx, tx, actor, scope, key, input)
		if err != nil {
			return err
		}
		if old != nil {
			result = *old
			return nil
		}
		if actor == c.requester {
			return ErrDenied
		}
		if c.revision != input.ExpectedRevision {
			return ErrStale
		}
		if c.status != "waiting_for_parent" || c.policyVersion != input.PolicyVersion || c.policyHash != input.PolicyHash {
			return ErrDenied
		}
		now := s.now().UTC()
		if actor == c.a {
			c.consentA = &now
		} else {
			c.consentB = &now
		}
		if _, err := tx.Exec(ctx, `UPDATE authority.cases SET consent_a_at=$2,consent_b_at=$3,status='queued',revision=revision+1 WHERE id=$1::uuid`, id, c.consentA, c.consentB); err != nil {
			return err
		}
		c.revision++
		result = receipt(c)
		return remember(ctx, tx, actor, scope, body, keyHash, result)
	})
	return
}

func (s *Store) Cancel(ctx context.Context, actor, id string, input contract.AccessReviewActionInput, key string) (result contract.AccessReviewReceipt, err error) {
	id, err = canonical(id)
	if err != nil {
		return
	}
	if !input.Confirmed || !validRevision(input.ExpectedRevision) {
		return result, ErrInvalid
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		c, err := parentCase(ctx, tx, actor, id, true)
		if err != nil {
			return err
		}
		if s.expired(c) || c.status == "expired" {
			return ErrExpired
		}
		scope := "cancel:" + id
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
		if c.status == "approved" || c.status == "denied" || c.status == "cancelled" {
			return ErrDenied
		}
		if _, err := tx.Exec(ctx, `UPDATE authority.cases SET status='cancelled',revision=revision+1 WHERE id=$1::uuid`, id); err != nil {
			return err
		}
		c.revision++
		result = receipt(c)
		return remember(ctx, tx, actor, scope, body, keyHash, result)
	})
	return
}

func (s *Store) ParentCases(ctx context.Context, actor, family string) (result contract.ParentAccessReviewList, err error) {
	result.Items = []contract.ParentAccessReview{}
	family, err = canonical(family)
	if err != nil {
		return
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		if _, err := lockFamily(ctx, tx, actor, family); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `SELECT `+caseColumns+` FROM authority.cases c WHERE c.family_id=$1::uuid AND $2 IN(c.parent_a,c.parent_b) AND `+currentParents+` AND NOT EXISTS(SELECT 1 FROM authority.cases newer WHERE newer.child_id=c.child_id AND newer.id>c.id) ORDER BY c.id DESC LIMIT 50`, family, actor)
		if err != nil {
			return err
		}
		cases, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (caseRecord, error) { return scanCase(row) })
		if err != nil {
			return err
		}
		for _, c := range cases {
			result.Items = append(result.Items, publicCase(s.effective(c), actor))
		}
		return nil
	})
	return
}

// Appeal opens a fresh jointly consented request without changing existing access.
func (s *Store) Appeal(ctx context.Context, actor, id string, input contract.AccessReviewAppealInput, key string) (result contract.AccessReviewReceipt, err error) {
	id, err = canonical(id)
	if err != nil {
		return
	}
	if !input.Confirmed || !validRevision(input.ExpectedRevision) || !slices.Contains([]string{"scope_disputed", "process_error", "new_information", "safety_concern"}, input.Reason) {
		return result, ErrInvalid
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		c, err := parentCase(ctx, tx, actor, id, true)
		if err != nil {
			return err
		}
		scope := "appeal:" + id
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
		if c.status != "approved" && c.status != "denied" || c.appealOf != nil || !policyMatches(c.policyVersion, c.policyHash) {
			return ErrDenied
		}
		var open bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM authority.cases WHERE appeal_of=$1::uuid OR child_id=$2::uuid AND status IN('waiting_for_parent','queued','under_review','proposed'))`, id, c.child).Scan(&open); err != nil {
			return err
		}
		if open {
			return ErrConflict
		}
		review, err := newID()
		if err != nil {
			return err
		}
		now := s.now().UTC()
		var a, b *time.Time
		if actor == c.a {
			a = &now
		} else {
			b = &now
		}
		_, err = tx.Exec(ctx, `INSERT INTO authority.cases(id,public_reference,child_id,family_id,requested_by,parent_a,parent_b,member_a,member_b,consent_a_at,consent_b_at,policy_version,policy_hash,status,appeal_of,appeal_reason,created_at,expires_at,retention_review_due_at) VALUES($1::uuid,$2,$3::uuid,$4::uuid,$5,$6,$7,$8::uuid,$9::uuid,$10,$11,$12,$13,'waiting_for_parent',$14::uuid,$15,$16,$17,$18)`, review, publicReference(review), c.child, c.family, actor, c.a, c.b, c.memberA, c.memberB, a, b, c.policyVersion, c.policyHash, id, input.Reason, now, now.Add(48*time.Hour), now.AddDate(0, 0, Policy().RetentionReviewDays))
		if err != nil {
			return err
		}
		result = contract.AccessReviewReceipt{ReviewID: review, ChildID: c.child, Revision: 1}
		return remember(ctx, tx, actor, scope, body, keyHash, result)
	})
	return
}
