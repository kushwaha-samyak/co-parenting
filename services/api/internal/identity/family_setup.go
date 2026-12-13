package identity

import (
	"context"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

// FamilySetupKind marks a candidate relationship; it never proves parental authority.
const FamilySetupKind = "family_setup"

func setGroupKind(group *contract.Group, kind string) {
	if kind == FamilySetupKind {
		group.Kind = &kind
	}
}

// RestrictedFamily identifies server-recorded setups with no child/care capabilities.
func RestrictedFamily(group contract.Group) bool {
	return group.Kind != nil && *group.Kind == FamilySetupKind
}

var (
	// ErrFamilyFull prevents a third declared parent from joining a restricted setup.
	ErrFamilyFull = errors.New("family setup has two declared parents")
	// ErrFamilyPending requires resolving the current invitation before inviting someone else.
	ErrFamilyPending = errors.New("family setup has a pending invitation")
	// ErrFamilyReview prevents generic administration from changing family-parent membership.
	ErrFamilyReview = errors.New("family authority review required")
)

func familySetupError(err error) error {
	var failure *pgconn.PgError
	if errors.As(err, &failure) {
		switch failure.Code {
		case "P7501":
			return ErrFamilyFull
		case "P7502":
			return ErrFamilyReview
		}
	}
	return err
}

func familyInvitationPolicy(ctx context.Context, tx pgx.Tx, user, group, email string) error {
	var kind, ownEmail string
	var members, pending int
	if err := tx.QueryRow(ctx, `SELECT g.kind,u.email,(SELECT count(*) FROM identity.memberships m WHERE m.group_id=g.id),(SELECT count(*) FROM identity.invitations i WHERE i.group_id=g.id AND i.accepted_by IS NULL AND i.revoked_at IS NULL AND i.expires_at>now()) FROM identity.groups g JOIN identity.users u ON u.id=$2 WHERE g.id=$1::uuid`, group, user).Scan(&kind, &ownEmail, &members, &pending); err != nil {
		return err
	}
	if kind != FamilySetupKind {
		return nil
	}
	if email == ownEmail {
		return ErrInvalid
	}
	if members >= 2 {
		return ErrFamilyFull
	}
	if pending != 0 {
		return ErrFamilyPending
	}
	return nil
}

// LockCollaboration rechecks membership and denies setup-only relationships before domain writes.
func LockCollaboration(ctx context.Context, tx pgx.Tx, user, group string) error {
	if err := LockMembership(ctx, tx, user, group); err != nil {
		return err
	}
	return checkCollaborationKind(ctx, tx, group)
}

// CheckCollaboration checks the same boundary within a read-only snapshot.
func CheckCollaboration(ctx context.Context, tx pgx.Tx, user, group string) error {
	if err := CheckMembership(ctx, tx, user, group); err != nil {
		return err
	}
	return checkCollaborationKind(ctx, tx, group)
}

func checkCollaborationKind(ctx context.Context, tx pgx.Tx, group string) error {
	var kind string
	if err := tx.QueryRow(ctx, `SELECT kind FROM identity.groups WHERE id=$1::uuid`, group).Scan(&kind); err != nil {
		return err
	}
	if kind == FamilySetupKind {
		return ErrFamilyReview
	}
	return nil
}
