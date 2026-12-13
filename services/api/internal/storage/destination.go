package storage

import (
	"context"
	"errors"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

// destination derives personal storage from identity, or verifies an explicit family choice.
// A selected family context never turns an ordinary personal upload into a shared file.
func (s *Service) destination(ctx context.Context, p identity.Principal, familyID *string) (identity.Principal, error) {
	var kind string
	var err error
	if familyID == nil {
		err = s.pool.QueryRow(ctx, `SELECT g.id::text,g.name,g.owner_id,g.kind FROM identity.users u JOIN identity.groups g ON g.id=u.default_group_id WHERE u.id=$1 AND g.owner_id=u.id AND g.kind='workspace'`, p.User.Id).Scan(&p.Group.ID, &p.Group.Name, &p.Group.OwnerID, &kind)
	} else {
		if _, e := uuid.Parse(*familyID); e != nil {
			return p, identity.ErrInvalid
		}
		err = s.pool.QueryRow(ctx, `SELECT g.id::text,g.name,g.owner_id,g.kind FROM identity.groups g JOIN identity.memberships m ON m.group_id=g.id WHERE g.id=$1::uuid AND g.kind='family_setup' AND m.user_id=$2`, *familyID, p.User.Id).Scan(&p.Group.ID, &p.Group.Name, &p.Group.OwnerID, &kind)
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return p, identity.ErrNotFound
	}
	if err != nil {
		return p, err
	}
	p.Group.Kind = &kind
	return p, nil
}

// Uploading bytes into a family requires a current parent, independently of child-profile authority.
func lockFamilyDestination(ctx context.Context, tx pgx.Tx, user, familyID string) error {
	if err := identity.LockMembership(ctx, tx, user, familyID); err != nil {
		return err
	}
	var kind string
	if err := tx.QueryRow(ctx, `SELECT kind FROM identity.groups WHERE id=$1::uuid`, familyID).Scan(&kind); err != nil {
		return err
	}
	if kind != identity.FamilySetupKind {
		return identity.ErrNotFound
	}
	return nil
}
