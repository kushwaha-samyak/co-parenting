package governance

import (
	"context"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

//go:embed policies/development-2026-12-13-2.json
var policyContent []byte

// CurrentPolicies returns the immutable notices rendered by both web and mobile.
func CurrentPolicies() contract.PolicyBundle {
	var bundle contract.PolicyBundle
	if err := json.Unmarshal(policyContent, &bundle); err != nil {
		panic("invalid embedded policy")
	}
	digest := sha256.Sum256(policyContent)
	bundle.ContentHash = hex.EncodeToString(digest[:])
	return bundle
}

func policyScope(bundle contract.PolicyBundle) string {
	return "policy:" + bundle.Version + ":" + bundle.ContentHash
}

func readAcceptance(ctx context.Context, tx pgx.Tx, actor string) (result contract.PolicyAcceptance, err error) {
	result.Policy = CurrentPolicies()
	var accepted time.Time
	err = tx.QueryRow(ctx, `SELECT created_at FROM governance.commands WHERE actor_id=$1 AND scope=$2 ORDER BY created_at LIMIT 1`, actor, policyScope(result.Policy)).Scan(&accepted)
	if errors.Is(err, pgx.ErrNoRows) {
		return result, nil
	}
	if err == nil {
		result.AcceptedAt = &accepted
	}
	return
}

// PolicyAcceptance discloses only the caller's acknowledgement of the current notices.
func (s *Store) PolicyAcceptance(ctx context.Context, actor string) (result contract.PolicyAcceptance, err error) {
	err = s.transaction(ctx, func(tx pgx.Tx) error { var e error; result, e = readAcceptance(ctx, tx, actor); return e })
	return
}

// AcceptPolicies records explicit current-version acceptance once per account.
func (s *Store) AcceptPolicies(ctx context.Context, actor string, input contract.PolicyAcceptanceInput, key string) (result contract.PolicyAcceptance, err error) {
	bundle := CurrentPolicies()
	if !commandKey.MatchString(key) || !bool(input.PrivacyAcknowledged) || !bool(input.TermsAccepted) {
		return result, ErrInvalid
	}
	if input.Version != bundle.Version || input.ContentHash != bundle.ContentHash {
		return result, ErrStale
	}
	err = s.transaction(ctx, func(tx pgx.Tx) error {
		if err := lockActor(ctx, tx, actor); err != nil {
			return err
		}
		var e error
		result, e = readAcceptance(ctx, tx, actor)
		if e != nil || result.AcceptedAt != nil {
			return e
		}
		body, _ := json.Marshal(input)
		bodyHash := sha256.Sum256(body)
		keyHash := sha256.Sum256([]byte(key))
		var accepted time.Time
		if err := tx.QueryRow(ctx, `INSERT INTO governance.commands(actor_id,scope,key_hash,body_hash,revision) VALUES($1,$2,$3,$4,1) RETURNING created_at`, actor, policyScope(bundle), keyHash[:], bodyHash[:]).Scan(&accepted); err != nil {
			return err
		}
		result.AcceptedAt = &accepted
		return nil
	})
	return
}
