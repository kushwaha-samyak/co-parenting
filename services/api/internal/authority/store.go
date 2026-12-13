package authority

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"regexp"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

var (
	ErrExpired  = errors.New("access review request expired")
	ErrInvalid  = errors.New("invalid access review input")
	ErrDenied   = errors.New("access review operation denied")
	ErrStale    = errors.New("access review changed")
	ErrConflict = errors.New("access review command conflict")
	ErrLimit    = errors.New("development review limit reached")
	ErrAccess   = errors.New("child profile access requires review")
	commandKey  = regexp.MustCompile(`^[A-Za-z0-9._:-]{1,128}$`)
)

type Store struct {
	pool *pgxpool.Pool
	now  func() time.Time
}

func New(pool *pgxpool.Pool, now func() time.Time) *Store { return &Store{pool: pool, now: now} }
func (s *Store) transaction(ctx context.Context, run func(pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'`); err != nil {
			return err
		}
		return run(tx)
	})
}
func canonical(id string) (string, error) {
	parsed, err := uuid.Parse(id)
	if err != nil {
		return "", identity.ErrNotFound
	}
	return parsed.String(), nil
}
func newID() (string, error) { id, err := uuid.NewV7(); return id.String(), err }
func policyMatches(version, hash string) bool {
	p := Policy()
	return version == p.Version && hash == p.ContentHash
}
func validRevision(revision int) bool { return revision >= 0 && revision < 2147483647 }

type parent struct{ id, instance string }

func lockFamily(ctx context.Context, tx pgx.Tx, actor, family string) ([2]parent, error) {
	var result [2]parent
	var found string
	err := tx.QueryRow(ctx, `SELECT g.id::text FROM identity.groups g WHERE g.id=$1::uuid AND g.kind='family_setup' AND EXISTS(SELECT 1 FROM identity.memberships WHERE group_id=g.id AND user_id=$2) FOR UPDATE`, family, actor).Scan(&found)
	if errors.Is(err, pgx.ErrNoRows) {
		return result, identity.ErrNotFound
	}
	if err != nil {
		return result, err
	}
	rows, err := tx.Query(ctx, `SELECT user_id,instance_id::text FROM identity.memberships WHERE group_id=$1::uuid ORDER BY user_id FOR SHARE`, family)
	if err != nil {
		return result, err
	}
	people, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (parent, error) {
		var p parent
		err := row.Scan(&p.id, &p.instance)
		return p, err
	})
	if err != nil {
		return result, err
	}
	if len(people) != 2 {
		return result, ErrDenied
	}
	copy(result[:], people)
	return result, nil
}

type caseRecord struct {
	expires                                                                                            time.Time
	id, child, family, reference, requester, a, b, memberA, memberB, policyVersion, policyHash, status string
	consentA, consentB                                                                                 *time.Time
	revision                                                                                           int
	reviewer, approver, proposal, decision, appealOf                                                   *string
}

const caseColumns = `c.id::text,c.child_id::text,c.family_id::text,c.public_reference,c.requested_by,c.parent_a,c.parent_b,c.member_a::text,c.member_b::text,c.consent_a_at,c.consent_b_at,c.policy_version,c.policy_hash,c.status,c.revision,c.assigned_reviewer,c.assigned_approver,c.current_proposal_id::text,c.decision_id::text,c.appeal_of::text,c.expires_at`
const currentParents = ` EXISTS(SELECT 1 FROM identity.memberships WHERE group_id=c.family_id AND user_id=c.parent_a AND instance_id=c.member_a) AND EXISTS(SELECT 1 FROM identity.memberships WHERE group_id=c.family_id AND user_id=c.parent_b AND instance_id=c.member_b) AND EXISTS(SELECT 1 FROM identity.groups WHERE id=c.family_id AND kind='family_setup') `

func scanCase(row pgx.Row) (c caseRecord, err error) {
	err = row.Scan(&c.id, &c.child, &c.family, &c.reference, &c.requester, &c.a, &c.b, &c.memberA, &c.memberB, &c.consentA, &c.consentB, &c.policyVersion, &c.policyHash, &c.status, &c.revision, &c.reviewer, &c.approver, &c.proposal, &c.decision, &c.appealOf, &c.expires)
	if errors.Is(err, pgx.ErrNoRows) {
		err = identity.ErrNotFound
	}
	return
}
func parentCase(ctx context.Context, tx pgx.Tx, actor, id string, lock bool) (caseRecord, error) {
	suffix := ""
	if lock {
		c, err := parentCase(ctx, tx, actor, id, false)
		if err != nil {
			return c, err
		}
		if _, err := lockFamily(ctx, tx, actor, c.family); err != nil {
			return c, err
		}

		suffix = " FOR UPDATE OF c"
	}
	return scanCase(tx.QueryRow(ctx, `SELECT `+caseColumns+` FROM authority.cases c WHERE c.id=$1::uuid AND $2 IN(c.parent_a,c.parent_b) AND `+currentParents+suffix, id, actor))
}
func publicCase(c caseRecord, actor string) contract.ParentAccessReview {
	requesterConsented, otherConsented := c.consentA != nil, c.consentB != nil
	if c.requester == c.b {
		requesterConsented, otherConsented = otherConsented, requesterConsented
	}
	return contract.ParentAccessReview{ID: c.id, ChildID: c.child, FamilyID: c.family, CaseReference: c.reference, Revision: c.revision, ExpiresAt: c.expires, Status: c.status, RequesterConsented: requesterConsented, OtherConsented: otherConsented, CanConsent: c.status == "waiting_for_parent" && actor != c.requester, CanCancel: pending(c.status), CanAppeal: c.appealOf == nil && (c.status == "approved" || c.status == "denied"), AppealOf: c.appealOf}
}
func receipt(c caseRecord) contract.AccessReviewReceipt {
	return contract.AccessReviewReceipt{ReviewID: c.id, ChildID: c.child, Revision: c.revision}
}

func replay[T any](ctx context.Context, tx pgx.Tx, actor, scope, key string, input any) (*T, [32]byte, [32]byte, error) {
	var empty [32]byte
	if !commandKey.MatchString(key) {
		return nil, empty, empty, ErrInvalid
	}
	raw, err := json.Marshal(input)
	if err != nil {
		return nil, empty, empty, ErrInvalid
	}
	bodyHash, keyHash := sha256.Sum256(raw), sha256.Sum256([]byte(key))
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,27122026))`, actor+":"+scope+":"+key); err != nil {
		return nil, bodyHash, keyHash, err
	}
	var original, encoded []byte
	err = tx.QueryRow(ctx, `SELECT body_hash,receipt FROM authority.commands WHERE actor_id=$1 AND scope=$2 AND key_hash=$3`, actor, scope, keyHash[:]).Scan(&original, &encoded)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, bodyHash, keyHash, nil
	}
	if err != nil {
		return nil, bodyHash, keyHash, err
	}
	if !bytes.Equal(original, bodyHash[:]) {
		return nil, bodyHash, keyHash, ErrConflict
	}
	var result T
	if err := json.Unmarshal(encoded, &result); err != nil {
		return nil, bodyHash, keyHash, errors.New("review receipt unavailable")
	}
	return &result, bodyHash, keyHash, nil
}
func remember(ctx context.Context, tx pgx.Tx, actor, scope string, body, key [32]byte, value any) error {
	encoded, err := json.Marshal(value)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `INSERT INTO authority.commands(actor_id,scope,key_hash,body_hash,receipt) VALUES($1,$2,$3,$4,$5)`, actor, scope, key[:], body[:], encoded)
	return err
}

func pending(status string) bool {
	return status == "waiting_for_parent" || status == "queued" || status == "under_review" || status == "proposed"
}
func (s *Store) expired(c caseRecord) bool { return pending(c.status) && !s.now().Before(c.expires) }
func (s *Store) effective(c caseRecord) caseRecord {
	if s.expired(c) {
		c.status = "expired"
	}
	return c
}
