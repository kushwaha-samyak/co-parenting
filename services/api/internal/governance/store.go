// Package governance owns private residence and membership-bound care declarations.
// A declaration never establishes parentage, contact permission or legal authority.
package governance

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"regexp"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

var (
	ErrInvalid  = errors.New("invalid governance input")
	ErrConflict = errors.New("governance command conflict")
	ErrStale    = errors.New("governance revision changed")
)
var commandKey = regexp.MustCompile(`^[A-Za-z0-9._:-]{1,128}$`)

type Store struct{ pool *pgxpool.Pool }

func New(pool *pgxpool.Pool) *Store { return &Store{pool: pool} }

func (s *Store) transaction(ctx context.Context, run func(pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'`); err != nil {
			return err
		}
		return run(tx)
	})
}

func lockActor(ctx context.Context, tx pgx.Tx, actor string) error {
	var found string
	err := tx.QueryRow(ctx, `SELECT id FROM identity.users WHERE id=$1 FOR UPDATE`, actor).Scan(&found)
	if errors.Is(err, pgx.ErrNoRows) {
		return identity.ErrNotFound
	}
	return err
}
func lockMember(ctx context.Context, tx pgx.Tx, actor, group string) (string, error) {
	if _, err := uuid.Parse(group); err != nil {
		return "", identity.ErrNotFound
	}
	// Group removal locks the group before deleting membership; acquire the FK
	// parent lock in that same order, without locking foreign groups.
	var found string
	err := tx.QueryRow(ctx, `SELECT g.id::text FROM identity.groups g JOIN identity.memberships m ON m.group_id=g.id WHERE g.id=$1::uuid AND m.user_id=$2 FOR KEY SHARE OF g`, group, actor).Scan(&found)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", identity.ErrNotFound
	}
	if err != nil {
		return "", err
	}
	if err := identity.LockMembership(ctx, tx, actor, group); err != nil {
		return "", err
	}
	var instance string
	err = tx.QueryRow(ctx, `SELECT instance_id::text FROM identity.memberships WHERE group_id=$1::uuid AND user_id=$2`, group, actor).Scan(&instance)
	return instance, err
}

func validLocation(ctx context.Context, tx pgx.Tx, location contract.GovernanceLocation) error {
	var valid bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM governance.countries WHERE code=$1) AND governance.valid_subdivision($1,$2)`, location.CountryCode, location.Subdivision).Scan(&valid); err != nil {
		return err
	}
	if !valid {
		return ErrInvalid
	}
	return nil
}

func readRecord(ctx context.Context, tx pgx.Tx, actor, group, instance string) (*contract.GovernanceLocationRecord, error) {
	var record contract.GovernanceLocationRecord
	var err error
	if group == "" {
		err = tx.QueryRow(ctx, `SELECT country_code,subdivision,revision FROM governance.residences WHERE user_id=$1`, actor).Scan(&record.Location.CountryCode, &record.Location.Subdivision, &record.Revision)
	} else {
		err = tx.QueryRow(ctx, `SELECT country_code,subdivision,revision FROM governance.care_declarations WHERE group_id=$1::uuid AND user_id=$2 AND membership_id=$3::uuid`, group, actor, instance).Scan(&record.Location.CountryCode, &record.Location.Subdivision, &record.Revision)
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return &record, err
}

// SetResidence changes only the verified adult's private declaration.
func (s *Store) SetResidence(ctx context.Context, actor string, input contract.ResidenceInput, key string) (contract.GovernanceReceipt, error) {
	return s.write(ctx, actor, "", "", input.Location, input.ExpectedRevision, key)
}

// SetCareDeclaration binds the declaration and replay scope to the current membership instance.
func (s *Store) SetCareDeclaration(ctx context.Context, actor, group string, input contract.CareDeclarationInput, key string) (contract.GovernanceReceipt, error) {
	if group == "" {
		return contract.GovernanceReceipt{}, identity.ErrNotFound
	}
	return s.write(ctx, actor, group, input.MembershipId, input.Location, input.ExpectedRevision, key)
}

func (s *Store) write(ctx context.Context, actor, group, expectedInstance string, location contract.GovernanceLocation, expected int, key string) (receipt contract.GovernanceReceipt, err error) {
	if !commandKey.MatchString(key) || expected < 0 || expected >= 2147483647 {
		return receipt, ErrInvalid
	}
	if group != "" {
		id, parseErr := uuid.Parse(group)
		if parseErr != nil {
			return receipt, identity.ErrNotFound
		}
		group = id.String()
		membership, parseErr := uuid.Parse(expectedInstance)
		if parseErr != nil {
			return receipt, identity.ErrNotFound
		}
		expectedInstance = membership.String()
	}
	fingerprint, _ := json.Marshal(struct {
		Location contract.GovernanceLocation
		Expected int
	}{location, expected})
	bodyHash, keyHash := sha256.Sum256(fingerprint), sha256.Sum256([]byte(key))
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		var instance string
		scope := "residence"
		if group == "" {
			if err := lockActor(ctx, tx, actor); err != nil {
				return err
			}
		} else {
			if _, err := uuid.Parse(group); err != nil {
				return identity.ErrNotFound
			}
			if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,13122026))`, group); err != nil {
				return err
			}
			var err error
			instance, err = lockMember(ctx, tx, actor, group)
			if err != nil {
				return err
			}
			if instance != expectedInstance {
				return identity.ErrNotFound
			}
			scope = "care:" + group + ":" + instance
		}
		var prior []byte
		err := tx.QueryRow(ctx, `SELECT body_hash,revision FROM governance.commands WHERE actor_id=$1 AND scope=$2 AND key_hash=$3`, actor, scope, keyHash[:]).Scan(&prior, &receipt.Revision)
		if err == nil {
			if !bytes.Equal(prior, bodyHash[:]) {
				return ErrConflict
			}
			return nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if err := validLocation(ctx, tx, location); err != nil {
			return err
		}
		current, err := readRecord(ctx, tx, actor, group, instance)
		if err != nil {
			return err
		}
		revision := 0
		if current != nil {
			revision = current.Revision
		}
		if expected != revision {
			return ErrStale
		}
		receipt.Revision = revision + 1
		if group == "" {
			_, err = tx.Exec(ctx, `INSERT INTO governance.residences(user_id,country_code,subdivision,revision) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO UPDATE SET country_code=EXCLUDED.country_code,subdivision=EXCLUDED.subdivision,revision=EXCLUDED.revision,updated_at=now()`, actor, location.CountryCode, location.Subdivision, receipt.Revision)
		} else {
			_, err = tx.Exec(ctx, `INSERT INTO governance.care_declarations(group_id,user_id,membership_id,country_code,subdivision,revision) VALUES($1::uuid,$2,$3::uuid,$4,$5,$6) ON CONFLICT(group_id,user_id,membership_id) DO UPDATE SET country_code=EXCLUDED.country_code,subdivision=EXCLUDED.subdivision,revision=EXCLUDED.revision,updated_at=now()`, group, actor, instance, location.CountryCode, location.Subdivision, receipt.Revision)
		}
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO governance.commands(actor_id,scope,key_hash,body_hash,revision) VALUES($1,$2,$3,$4,$5)`, actor, scope, keyHash[:], bodyHash[:], receipt.Revision)
		return err
	})
	return receipt, err
}

func careContext(ctx context.Context, tx pgx.Tx, actor, group, instance string) (result contract.CareContext, err error) {
	result.MembershipId = instance
	result.ReviewRequired = true
	result.Status = contract.Unset
	own, err := readRecord(ctx, tx, actor, group, instance)
	if own != nil {
		result.Status = contract.ReviewRequired
	}
	return result, err
}

// Onboarding is an account-private projection, not a collaboration capability grant.
func (s *Store) Onboarding(ctx context.Context, p identity.Principal) (result contract.GovernanceOnboarding, err error) {
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		instance, err := lockMember(ctx, tx, p.User.Id, p.Group.ID)
		if err != nil {
			return err
		}
		result.Residence, err = readRecord(ctx, tx, p.User.Id, "", "")
		if err != nil {
			return err
		}
		result.OwnCareDeclaration, err = readRecord(ctx, tx, p.User.Id, p.Group.ID, instance)
		if err != nil {
			return err
		}
		result.CareContext, err = careContext(ctx, tx, p.User.Id, p.Group.ID, instance)
		result.SetupRequired = result.Residence == nil || result.OwnCareDeclaration == nil
		return err
	})
	return
}

func (s *Store) CareContext(ctx context.Context, actor, group string) (result contract.CareContext, err error) {
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		instance, err := lockMember(ctx, tx, actor, group)
		if err != nil {
			return err
		}
		result, err = careContext(ctx, tx, actor, group, instance)
		return err
	})
	return
}

func (s *Store) Catalogue(ctx context.Context) (result contract.LocationCatalogue, err error) {
	result.Version = contract.N202612131
	result.ForeignSubdivisionMode = contract.SelfDeclared
	for _, table := range []string{"countries", "australian_subdivisions"} {
		// Identifiers are fixed here; neither table nor sort comes from a request.
		rows, e := s.pool.Query(ctx, `SELECT code,name FROM governance.`+table+` ORDER BY name,code`)
		if e != nil {
			return result, e
		}
		options, e := pgx.CollectRows(rows, func(row pgx.CollectableRow) (option contract.LocationOption, err error) {
			err = row.Scan(&option.Code, &option.Name)
			return
		})
		if e != nil {
			return result, e
		}
		if table == "australian_subdivisions" {
			result.AustralianSubdivisions = options
		} else {
			result.Countries = options
		}
	}
	return result, nil
}
