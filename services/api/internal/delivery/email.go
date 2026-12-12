package delivery

import (
	"context"
	"errors"
	"github.com/jackc/pgx/v5"
	mail "github.com/kushwaha-samyak/co-parenting/services/api/internal/email"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

type invitationEmail struct{ id, to, from, join string }

// SendInvitationEmails processes a bounded batch. Crashes and ambiguous sends are retained for reconciliation, never cross-provider failover.
func (s *Store) SendInvitationEmails(ctx context.Context, provider string, sender mail.Sender) error {
	if (provider != "resend" && provider != "ses") || sender == nil {
		return identity.ErrInvalid
	}
	// A lost acknowledgement is not permission to send a second message.
	if _, err := s.pool.Exec(ctx, `UPDATE reliability.invitation_emails SET state='unknown',error_code='worker_interrupted',completed_at=now() WHERE state='sending' AND started_at<now()-interval '2 minutes'`); err != nil {
		return err
	}
	for range 3 {
		var job invitationEmail
		err := s.tx(ctx, func(tx pgx.Tx) error {
			err := tx.QueryRow(ctx, `SELECT j.invitation_id::text,i.email,j.from_address,j.join_url FROM reliability.invitation_emails j JOIN identity.invitations i ON i.id=j.invitation_id WHERE j.state='queued' ORDER BY j.created_at,j.invitation_id FOR UPDATE OF j SKIP LOCKED LIMIT 1`).Scan(&job.id, &job.to, &job.from, &job.join)
			if err != nil {
				return err
			}
			var valid bool
			if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM identity.invitations i JOIN identity.groups g ON g.id=i.group_id JOIN identity.memberships m ON m.group_id=g.id AND m.user_id=i.invited_by WHERE i.id=$1::uuid AND g.owner_id=i.invited_by AND i.revoked_at IS NULL AND i.accepted_by IS NULL AND i.expires_at>now() AND (i.recipient_id IS NULL OR EXISTS(SELECT 1 FROM identity.users u WHERE u.id=i.recipient_id AND u.email=i.email)))`, job.id).Scan(&valid); err != nil {
				return err
			}
			if !valid {
				_, err = tx.Exec(ctx, `UPDATE reliability.invitation_emails SET state='cancelled',completed_at=now() WHERE invitation_id=$1::uuid`, job.id)
				job.id = ""
				return err
			}
			_, err = tx.Exec(ctx, `UPDATE reliability.invitation_emails SET state='sending',provider=$2,started_at=now() WHERE invitation_id=$1::uuid`, job.id, provider)
			return err
		})
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		if err != nil {
			return err
		}
		if job.id == "" {
			continue
		}
		receipt := sender.Send(ctx, mail.InvitationV1(job.id, job.to, job.from, job.join))
		if receipt.State != mail.Accepted && receipt.State != mail.Failed && receipt.State != mail.Unknown {
			receipt = mail.Receipt{State: mail.Unknown, Code: "invalid_receipt"}
		}
		if _, err = s.pool.Exec(ctx, `UPDATE reliability.invitation_emails SET state=$2,provider_id=$3,error_code=$4,completed_at=now() WHERE invitation_id=$1::uuid AND state='sending' AND provider=$5`, job.id, string(receipt.State), receipt.ID, receipt.Code, provider); err != nil {
			return err
		}
	}
	return nil
}
