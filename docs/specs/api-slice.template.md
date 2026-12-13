# <Domain> API slice <version>

Status: proposed / implemented / development-verified (state evidence separately).
Owner: <existing domain/module>. User outcome: <actor completes and reopens result>.

## Scope and dependencies

Name the delivered journey, supported contexts, existing implementation reused,
canonical business rules and legal/policy decisions still unresolved. Define
which capability remains unavailable and the safe recovery path. Keep transport,
domain rules and persistence within existing repository ownership.

## Canonical contracts and authority

Reference OpenAPI operation IDs and generated consumers; do not copy schemas.
For each operation specify session identity, actor/resource/child/membership scope,
current restrictions/consent, expected version and exact disclosure projection.
Explain why a generic member/owner, subscription or uploaded claim is insufficient
for a legal decision. List bootstrap exceptions explicitly; fail closed on missing
required authority and preserve safe help/personal recovery.

## Data and command lifecycle

Specify minimum fields, constraints, sensitive classifications, permitted audience,
current and historical data, retention/replay purpose and removal/rights-request
limits. Hashes/identifiers can still be personal data. For mutations define command
identity, canonical fingerprint, concurrency lock ordering, atomic effect/result,
unknown outcomes and reauthorisation before replay/disclosure. Name any existing
outbox/provider boundary; do not add one to a purely local transaction needlessly.

## Errors and misuse

Define missing/invalid/oversized/foreign/revoked/stale/conflicting/unsupported/
unavailable responses, safe reason codes, bounded inputs and cache/log rules.
Cover member/tenant switching, old asynchronous work and accidental disclosures.
Do not include raw exception text or sensitive policy evidence in responses/logs.

## Verification and release

List focused TDD cases and real boundaries: contract/router, isolated PostgreSQL,
role grants/denials, races, lost responses and persisted reopen. Add native checks
for changed screens separately on iOS/Android. Record actual commands and gaps.

Name the exact environment/account/region/functions/database, migrations and
mixed-version compatibility. Build/check before release. Preserve named approvals
for live migrations, production and hard-to-recover actions. Verify migration
ledger/constraints/grants, artifact hashes, authenticated runtime boundary and
applicable CI runs; a push or uploaded ZIP alone is not acceptance.
