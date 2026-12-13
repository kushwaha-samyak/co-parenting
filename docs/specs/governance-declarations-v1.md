# Governance declarations API v1

Owner: `services/api/internal/governance`. Scope manifest:
[`governance.v1.json`](../../api/scopes/governance.v1.json). Status: implementation
and local verification are recorded in [the evidence](../verification/2026-12-13-governance-api.md);
the named migration was approved and the API is development-deployed at
`fddacf4`; [mobile release evidence](../verification/mobile-onboarding-2026-12-13.md)
records the later consumer/policy increment. Exact runtime/build evidence and
remaining gaps are in those records.
The native consumer is implemented; device/OAuth acceptance and legal-governance
approval remain pending.

## Delivered outcome and boundary

A verified adult discovers location options, records private country/subdivision
of usual residence, declares care country/subdivision privately within a current
workspace membership, and reopens the persisted result. Each location input is
mandatory and both are required for `setupRequired=false`; no address, GPS,
citizenship, child identity or proof document is collected. `setupRequired=false`
only means this caller supplied the two declarations. It grants no family or
legal capability and is not an app-wide access gate in this increment.

Country catalogue: 249 ISO alpha-2 entries from the public-domain IANA tzdata
`iso3166.tab` header dated 1 July 2025, with ISO/TC 46 N1127 (29 February 2024)
baseline. Names include territories and are geographic labels, not supported
legal jurisdictions. Catalogue version `2026-12-13.1` is read-only to the runtime
role; forward migrations change it deliberately. All eight Australian subdivisions
are server-owned validated options. Other countries use a bounded self-declared
region name or explicit `not_applicable`; they are not validated foreign legal
subdivisions and do not activate legal guidance. This avoids false AU defaults
or rejecting an overseas adult merely because the child is in Australia.

The confirmed requirements and unresolved legal decisions remain in
[Australian governance](../governance/australia/README.md). This slice does not
verify parentage, grant contact rights, certify jurisdiction, compare/disclose
members' care declarations, remove parents, apply plans, decide travel permission,
serve legal recommendations or provide a privileged reviewer API. Complex,
multiple or unknown care jurisdictions must remain incomplete/pending a future
review journey rather than using a fabricated state. Existing collaboration APIs
are not silently rewritten into a legal-authority system by this release.

## Canonical operations

See [OpenAPI](../../api/openapi.yaml) for exact schemas and responses. Generated
Go/TypeScript types and hosted specification are derived from that file.

| Operation ID | Method/path | Server authority and projection |
| --- | --- | --- |
| `getLocationOptions` | `GET /api/v1/location-options` | Verified session; immutable geographic metadata only. No provider/network request per lookup. |
| `getGovernanceOnboarding` | `GET /api/v1/onboarding` | Verified adult plus current selected membership. Only own residence, own current-generation care declaration and own setup/review state. |
| `setOwnResidence` | `PUT /api/v1/profile/residence` | Verified subject only; no request user/actor ID. Expected revision and scoped stable command key. |
| `setOwnCareDeclaration` | `PUT /api/v1/groups/{groupId}/care-declaration` | Verified subject, currently locked membership and matching membership generation from onboarding. Writes only the caller's declaration. |
| `getCareContext` | `GET /api/v1/groups/{groupId}/care-context` | Current membership; returns only caller's `unset`/`review_required` state and generation. No shared location, counts, individual declarations or alignment/disagreement signal. |

`authorityVerified=false`, `guidanceAvailable=false`, `reviewRequired=true` are
server constants in the current contract. They cannot be submitted as claims.
Comparing declarations would permit location inference through repeated guesses,
so it is intentionally unavailable until an approved authority/safety slice can
justify and control disclosure. No current workspace role is promoted to parent.

All responses use `Cache-Control: private, no-store` once inside the protected
surface and vary by identity/workspace. The hosted identity boundary continues
to verify provider identity, cookie/bearer rules and CSRF before mutations.
Account-only location options and residence use the verified account even when
`X-Group-ID` contains a stale workspace selection. This is an exact-path rule;
onboarding retains selected-membership validation, and care operations check
the explicit workspace/current generation. Personal setup remains reachable
without treating a revoked workspace as authority.
Missing identity is rejected before body parsing or database access. Anonymous
requests must not be able to reach a nil/unavailable adapter.

## Mobile setup and policy increment — 13 December 2026

The shared iOS/Android hosted gate now consumes declarations through the verified
API client before rendering the app navigator. It requires explicit notice
acknowledgement, personal residence, then a separate care declaration for the
current workspace generation. Existing accounts also complete missing setup;
workspace changes reopen missing care setup. This is a mobile entry gate, not a
new global permission rule on legacy collaboration APIs or proof of legal authority.
Local auth-off remains a synthetic prototype and does not simulate legal signup.

Two additional protected account operations are canonical in OpenAPI:
`GET /api/v1/profile/policy-acceptance` and
`PUT /api/v1/profile/policy-acceptance`. Hosted identity ignores stale workspace
headers on this exact account path, while signature, expiry and CSRF rules remain.
GET returns current notice content/version/hash and only the caller's acceptance
timestamp, or null. PUT requires both explicit true choices, the exact current
version/content hash and a bounded idempotency key. Changed content requires
review again; acknowledgement never grants optional processing consent.

The immutable notice source is
[`development-2026-12-13-2.json`](../../services/api/internal/governance/policies/development-2026-12-13-2.json).
The [original published notice](../../services/api/internal/governance/policies/development-2026-12-13.json)
is retained unchanged; prior receipts never acknowledge corrected content. The
current notice also discloses global name/ID/masked-email directory visibility
and generic file metadata retention. This disclosure does not approve either
flow for real-family release.
The public `/privacy` and `/terms` HTML and signed-in mobile view render the same
source. No person/operator identity is invented: the development project contact
is the existing `samyak.rout@gmail.com`. Notices explain Mumbai hosting, provider
categories, private declarations, scoped workspace sharing, persistent immutable
records, rights requests, lack of automatic erasure, synthetic-only scope and
legal limits. These are development notices, not legal certification for real data.

No schema migration is needed. `governance.commands` already owns immutable
account-scoped receipts. Policy scope is `policy:<version>:<SHA-256 of exact source>`;
key/body hashes, revision 1 and database-created timestamp record the explicit
acknowledgement. Locking the verified account serializes acceptance. Repeats with
any key for the same content return the first timestamp without adding records.
Old notice files/receipts remain immutable when a new version is introduced.
No IP, GPS, device, raw command key or location enters these receipts. The same
restricted runtime grants and approved development retention/release limits apply.

Mobile queries are scoped to verified account and workspace; changing scope
remounts the journey and existing transport rejects late prior-scope responses.
Country is chosen from a searchable catalogue, AU state from the eight options,
and foreign region is explicitly self-declared. No country/state is silently
preselected or copied from another adult or care declaration. Uncertain/disputed
care stays incomplete with help, contact and sign-out available. No native location
permission or GPS dependency is added. Setup does not disclose another adult.

Writes keep reviewed inputs and command identity fixed after unknown outcomes;
retry reuses the same payload/key. Readback determines progression, including after
restart; no location/policy draft is stored in plaintext or queued offline. A stale
revision, changed policy or revoked membership requires reloading and review.
Location/policies can be reopened and location declarations edited from the account
menu. These changes require fresh Android/iOS binaries. Runtime emulator acceptance
is deliberately deferred by owner instruction; builds/tests are recorded separately
in [the mobile evidence](../verification/mobile-onboarding-2026-12-13.md).

## Persistence, validation and command contract

Additive migration `0011_governance_declarations.sql` owns the new `governance`
schema: read-only geographic options, account-private residences,
membership-generation care declarations, and immutable command receipts.
Country FKs and the shared subdivision predicate enforce valid AU pairs, bounded
nonempty/trimmed subdivisions, no control text, Unicode whitespace trimming and positive revisions. The runtime
cannot rewrite owner/membership identifiers, delete data, edit the catalogue,
rewrite a receipt or create schema objects. Delivery workers have no access.
No database row-level-security claim is made: API/domain predicates enforce
personal scope while the trusted application role serves multiple accounts.

Every write requires `Idempotency-Key` (1–128 ASCII letters/digits/`._:-`) and
`expectedRevision` (zero for creation). UUID group/generation identifiers are
canonicalised before lock, replay and comparison so equivalent UUID spellings
cannot split a scope. Command scope is actor + operation + resource, with the
membership generation included for care declarations. SHA-256 key/body digests
and the original resulting revision are stored; the raw request, raw key,
residence history and original location response are not copied into receipts.
Fingerprints/identifiers remain personal operational data, not anonymised data.

Private residence writes lock the user's row; care writes take a transaction
advisory lock for the canonical workspace, then a group key-share lock (matching removal lock ordering), and then a shared
current-membership lock.
Current authority is rechecked before replay. An identical scoped command/body
returns its original revision even if the current declaration has since changed;
changed body under that key conflicts. A new command with a stale expected
revision cannot overwrite. Effect and receipt commit in the same PostgreSQL
transaction with three-second lock and eight-second statement bounds. No external
side effect/outbox is needed for these private local declarations.

A timeout is unknown outcome: retry the original key/body, then GET current state.
A receipt is a historical revision acknowledgement, not a snapshot of current
location. Do not compare a replayed old receipt to a current GET and assume the
newer saved value was rolled back. Removal/rejoin creates a new membership scope;
old request bodies and receipts cannot resurrect earlier declarations.

### Data lifecycle and release restriction

Current residence belongs to the owning account; care declaration history is
bound to the original membership instance and is not projected after removal.
Minimal receipt metadata is retained with that declaration/account's approved
lifecycle for durable replay; there is no automatic expiry that permits an old
command to execute again, and no new operational logs contain the data. This
increment adds no scheduled cleanup, backup or paid service. It does not establish
a universal statutory retention period or approved real-family deletion workflow.

Development domain fixtures must be synthetic. Before real-family use, privacy/
legal owners must approve the category-specific retention, rights/preservation,
account-removal and receipt/replay lifecycle, including old membership records,
exports and existing backups, under G07/G08. The concrete development migration
approval includes this minimal receipt contract; it does not waive those real-data
release gates. No sensitive drafts, tokens, precise addresses or legal documents
are retained by this slice.

## Error and recovery contract

| HTTP/code | Meaning | Recovery |
| --- | --- | --- |
| 400 `invalid_input` | Missing/unknown/duplicate/invalid or overlong body fields, country/subdivision or command key | Correct input; do not invent a location |
| 401 `session_required` | No verified session | Authenticate through the existing supported flow |
| 404 `resource_unavailable` | Foreign/absent workspace, revoked or stale membership generation | Return to current permitted workspace; no existence disclosure |
| 409 `command_conflict` | Same scoped key with different canonical input | Recover the original command/result; refresh before any new command |
| 409 `stale_revision` | Another write changed this declaration | GET current state, review it, then issue a new intended command |
| 413 `body_too_large` | More than 4096 bytes | Submit bounded declaration fields only |
| 503 `governance_unavailable` / `cloud_unavailable` | Adapter unavailable, database failure or unknown outcome | Preserve the original command identity/body; retry safely |

Reuses strict UTF-8, duplicate/unknown-field and depth validation. No identity,
location, raw SQL/exception, command body or key enters routine logs. Care-context
output cannot be used to infer another member's care declaration or private
residence. Every existing contract operation, including these five, has an
anonymous/spoofed-local-identity rejection test.

## Verification and delivery

Focused tests use the actual router/schema validators and the restricted runtime
role against an owned disposable PostgreSQL server. They cover persisted private
reopen; original-receipt replay after later changes; changed-body/stale writes;
concurrent same-command and different-command effects; UUID alias scope; foreign
workspace denial; current-generation revocation/rejoin; response contracts and
cache headers; invalid/duplicate/oversized input; fault-injected receipt rollback;
SQL constraints; and runtime privilege/immutable-receipt denials. The migration
verifier checks the live canonical ledger, new tables/constraints and grants.

Deployment target: AWS account `737498657979`, `ap-south-1`, development Lambda
`co-parenting-development-api` and migration Lambda
`co-parenting-development-migrate`; database `co_parenting`, migration role
`co_parenting_migrator`, runtime `co_parenting_app`. Existing delivery/workflow/
signup ZIPs are built/released by the owning deployment workflow; no new service,
account, processor or paid plan is added. There is no Kubernetes context/namespace.
The existing Mumbai development environment remains synthetic-domain-data only.

Mixed-version-safe expansion adds tables/functions only and changes no existing
payload or grants outside this slice. No backfill or destructive down migration.
On migration/verification failure the API is not updated; use a reviewed
forward fix. Production, rollback, live deletion and other hard-to-recover actions
remain outside this task. Exact Verify/Deploy runs, hashes, schema report and live
authentication acceptance belong in dated evidence. No native screen changed;
iOS/Android signup integration and all later authority/legal slices remain future
work with their own full journey/native acceptance.
