// Package authority owns explicit consent, separated review and scoped child-profile access.
package authority

import (
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

//go:embed policy.json
var policySource []byte

// Policy returns the immutable consent text and its exact source fingerprint.
func Policy() contract.AuthorityReviewPolicy {
	var policy contract.AuthorityReviewPolicy
	if err := json.Unmarshal(policySource, &policy); err != nil {
		panic("invalid authority policy")
	}
	digest := sha256.Sum256(policySource)
	policy.ContentHash = hex.EncodeToString(digest[:])
	return policy
}
