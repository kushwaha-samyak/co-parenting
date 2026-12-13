package authority

import (
	"context"
	"github.com/jackc/pgx/v5"
)

// BindingChange is an operator command, unavailable to the runtime database role.
type BindingChange struct {
	Subject, Role, AppointmentReference, OperatorReference string
	ExpectedRevision                                       int
	Active, Apply                                          bool
}

// ChangeBinding defaults to validation only; appointments need an exact verified subject.
func ChangeBinding(ctx context.Context, conn *pgx.Conn, in BindingChange) error {
	if in.Subject == "" || len(in.Subject) > 128 || (in.Role != "reviewer" && in.Role != "approver") || !verificationReference.MatchString(in.AppointmentReference) || !verificationReference.MatchString(in.OperatorReference) || !validRevision(in.ExpectedRevision) {
		return ErrInvalid
	}
	return pgx.BeginFunc(ctx, conn, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'`); err != nil {
			return err
		}
		if err := lockRoles(ctx, tx, in.Subject); err != nil {
			return err
		}
		var exists bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM identity.users WHERE id=$1)`, in.Subject).Scan(&exists); err != nil {
			return err
		}
		if !exists {
			return ErrDenied
		}
		var revision int
		err := tx.QueryRow(ctx, `SELECT revision FROM authority.reviewer_bindings WHERE user_id=$1 AND role=$2`, in.Subject, in.Role).Scan(&revision)
		if err != nil && err != pgx.ErrNoRows {
			return err
		}
		if revision != in.ExpectedRevision {
			return ErrStale
		}
		if !in.Apply {
			return nil
		}
		if _, err := tx.Exec(ctx, `INSERT INTO authority.reviewer_bindings(user_id,role,active,appointment_reference,revision) VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,role) DO UPDATE SET active=EXCLUDED.active,appointment_reference=EXCLUDED.appointment_reference,revision=EXCLUDED.revision`, in.Subject, in.Role, in.Active, in.AppointmentReference, revision+1); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO authority.reviewer_binding_events(user_id,role,active,appointment_reference,operator_reference,revision) VALUES($1,$2,$3,$4,$5,$6)`, in.Subject, in.Role, in.Active, in.AppointmentReference, in.OperatorReference, revision+1)
		return err
	})
}
