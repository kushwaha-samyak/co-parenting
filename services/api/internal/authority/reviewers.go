package authority

import (
	"context"
	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

func roles(ctx context.Context, tx pgx.Tx, actor string) (result contract.ReviewerAccess, err error) {
	err = tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM authority.reviewer_bindings WHERE user_id=$1 AND role='reviewer' AND active),EXISTS(SELECT 1 FROM authority.reviewer_bindings WHERE user_id=$1 AND role='approver' AND active)`, actor).Scan(&result.CanReview, &result.CanApprove)
	return
}
func (s *Store) Roles(ctx context.Context, actor string) (result contract.ReviewerAccess, err error) {
	err = s.transaction(ctx, func(tx pgx.Tx) error { var e error; result, e = roles(ctx, tx, actor); return e })
	return
}

const staffEligible = ` $1 NOT IN(c.parent_a,c.parent_b) AND NOT EXISTS(SELECT 1 FROM authority.cases original WHERE original.id=c.appeal_of AND $1 IN(original.assigned_reviewer,original.assigned_approver)) AND ` + currentParents

func (s *Store) Queue(ctx context.Context, actor, cursor string) (result contract.ReviewerQueue, err error) {
	result.Items = []contract.ReviewerQueueItem{}
	if cursor != "" {
		cursor, err = canonical(cursor)
		if err != nil {
			return result, ErrInvalid
		}
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		access, err := roles(ctx, tx, actor)
		if err != nil {
			return err
		}
		if !access.CanReview && !access.CanApprove {
			return ErrDenied
		}
		rows, err := tx.Query(ctx, `SELECT `+caseColumns+` FROM authority.cases c WHERE `+staffEligible+` AND c.expires_at>$5 AND ($2='' OR c.id<NULLIF($2,'')::uuid) AND (( $3 AND c.status IN('queued','under_review','proposed')) OR ($4 AND c.status='proposed' AND c.assigned_reviewer<>$1)) ORDER BY c.id DESC LIMIT 51`, actor, cursor, access.CanReview, access.CanApprove, s.now())
		if err != nil {
			return err
		}
		cases, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (caseRecord, error) { return scanCase(row) })
		if err != nil {
			return err
		}
		for i, c := range cases {
			if i == 50 {
				last := result.Items[49].ID
				result.NextCursor = &last
				break
			}
			mine := c.reviewer != nil && *c.reviewer == actor || c.approver != nil && *c.approver == actor
			reviewerActive, approverActive := false, false
			if c.reviewer != nil {
				reviewerActive, err = active(ctx, tx, *c.reviewer, "reviewer")
				if err != nil {
					return err
				}
			}
			if c.approver != nil {
				approverActive, err = active(ctx, tx, *c.approver, "approver")
				if err != nil {
					return err
				}
			}
			duty := "reviewer"
			canClaim := access.CanReview && !reviewerActive
			if c.status == "proposed" && reviewerActive {
				duty = "approver"
				canClaim = access.CanApprove && !approverActive && c.reviewer != nil && *c.reviewer != actor
			}
			result.Items = append(result.Items, contract.ReviewerQueueItem{ID: c.id, CaseReference: c.reference, Status: c.status, Revision: c.revision, Appeal: c.appealOf != nil, AssignedToMe: mine, CanClaim: canClaim, CanDecide: c.approver != nil && *c.approver == actor && access.CanApprove, ClaimDuty: duty})
		}
		return nil
	})
	return
}
