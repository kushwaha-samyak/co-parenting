package authority

import (
	"context"
	"errors"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

func (s *Store) childAccess(ctx context.Context, tx pgx.Tx, actor, child string) (result contract.ReviewedChildProfile, err error) {
	result.ID = child
	err = tx.QueryRow(ctx, `SELECT s.family_id::text FROM family.child_slots s WHERE s.id=$1::uuid AND EXISTS(SELECT 1 FROM identity.memberships WHERE group_id=s.family_id AND user_id=$2)`, child, actor).Scan(&result.FamilyID)
	if errors.Is(err, pgx.ErrNoRows) {
		return result, identity.ErrNotFound
	}
	if err != nil {
		return
	}
	if _, err = lockFamily(ctx, tx, actor, result.FamilyID); err != nil {
		return
	}
	if _, err = tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,27122028))`, child); err != nil {
		return
	}
	err = tx.QueryRow(ctx, `SELECT a.revision,a.expires_at FROM authority.child_access a JOIN authority.decisions d ON d.id=a.decision_id JOIN authority.cases c ON c.id=d.review_id WHERE a.child_id=$1::uuid AND a.enabled AND a.expires_at>$2 AND c.status='approved' AND $3 IN(c.parent_a,c.parent_b) AND `+currentParents, child, s.now(), actor).Scan(&result.AccessRevision, &result.AccessExpiresAt)
	if errors.Is(err, pgx.ErrNoRows) {
		err = ErrAccess
	}
	return
}
func (s *Store) Child(ctx context.Context, actor, child string) (result contract.ReviewedChildProfile, err error) {
	child, err = canonical(child)
	if err != nil {
		return
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		var err error
		result, err = s.childAccess(ctx, tx, actor, child)
		if err != nil {
			return err
		}
		err = tx.QueryRow(ctx, `SELECT preferred_name,revision FROM family.child_profiles WHERE child_id=$1::uuid`, child).Scan(&result.PreferredName, &result.Revision)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		return err
	})
	return
}
func (s *Store) Children(ctx context.Context, actor, family string) (result contract.ReviewedChildProfiles, err error) {
	result.Children = []contract.ReviewedChildProfile{}
	family, err = canonical(family)
	if err != nil {
		return
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		if _, err := lockFamily(ctx, tx, actor, family); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `SELECT id::text FROM family.child_slots WHERE family_id=$1::uuid ORDER BY id LIMIT 20`, family)
		if err != nil {
			return err
		}
		ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
		if err != nil {
			return err
		}
		for _, id := range ids {
			profile, err := s.childAccess(ctx, tx, actor, id)
			if errors.Is(err, ErrAccess) {
				continue
			}
			if err != nil {
				return err
			}
			err = tx.QueryRow(ctx, `SELECT preferred_name,revision FROM family.child_profiles WHERE child_id=$1::uuid`, id).Scan(&profile.PreferredName, &profile.Revision)
			if err != nil && !errors.Is(err, pgx.ErrNoRows) {
				return err
			}
			result.Children = append(result.Children, profile)
		}
		return nil
	})
	return
}
func (s *Store) SaveChild(ctx context.Context, actor, child string, input contract.ReviewedChildProfileInput, key string) (result contract.ChildProfileReceipt, err error) {
	child, err = canonical(child)
	if err != nil {
		return
	}
	if !input.ConfirmedShare || !validRevision(input.ExpectedRevision) || input.AccessRevision < 1 || !validRevision(input.AccessRevision) || input.PreferredName != strings.TrimSpace(input.PreferredName) || utf8.RuneCountInString(input.PreferredName) < 1 || utf8.RuneCountInString(input.PreferredName) > 80 || strings.ContainsFunc(input.PreferredName, unicode.IsControl) {
		return result, ErrInvalid
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		profile, err := s.childAccess(ctx, tx, actor, child)
		if err != nil {
			return err
		}
		if profile.AccessRevision != input.AccessRevision {
			return ErrStale
		}
		scope := "child:" + child
		old, body, keyHash, err := replay[contract.ChildProfileReceipt](ctx, tx, actor, scope, key, input)
		if err != nil {
			return err
		}
		if old != nil {
			result = *old
			return nil
		}
		var revision int
		err = tx.QueryRow(ctx, `SELECT revision FROM family.child_profiles WHERE child_id=$1::uuid`, child).Scan(&revision)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if revision != input.ExpectedRevision {
			return ErrStale
		}
		_, err = tx.Exec(ctx, `INSERT INTO family.child_profiles(child_id,preferred_name,revision,updated_at) VALUES($1::uuid,$2,$3,$4) ON CONFLICT(child_id) DO UPDATE SET preferred_name=EXCLUDED.preferred_name,revision=EXCLUDED.revision,updated_at=EXCLUDED.updated_at`, child, input.PreferredName, revision+1, s.now())
		if err != nil {
			return err
		}
		result = contract.ChildProfileReceipt{ChildID: child, Revision: revision + 1}
		return remember(ctx, tx, actor, scope, body, keyHash, result)
	})
	return
}
