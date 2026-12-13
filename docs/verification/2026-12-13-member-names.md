# Authorised member names — 13 December 2026

Story #26 increment. Owner approved restricted family setup and explicitly kept
child/care authority unavailable until review. This change supplies the missing
shared human-name projection without enabling child profiles or parent removal.
No new migration, provider, paid service or native dependency is introduced.

## Red/green and privacy boundary

The real restricted-role SQL regression initially failed because authorised
provider names were absent from the roster. Members now returns only id/email
and optional existing provider directory name after current membership checks.
The regression proves both parents see their provider labels after explicit join,
pending/foreign accounts are denied, and the private user-chosen profile preference
is neither disclosed nor overwritten. Missing provider names remain absent.

Rendered roster/removal and shared-person-label tests initially failed, then
passed after the UI used authorised labels. The removal confirmation captures
name/email/workspace but posts the original account ID; restricted family parents
still have no removal control. Unknown identities never display a raw ID.
The mutation test now waits for completion and unmounts before clearing its query
cache; it retains the ID assertion and does not suppress React warnings.

## Checks actually run

- Focused GroupsScreen/usePersonLabel: 2 suites, 11 tests passed after observed
  behavior failures.
- `./scripts/check.sh` passed, including generated-contract drift, Go checks,
  mobile typecheck/lint/tests, Expo Doctor and delivery fixtures. Final counts
  and release evidence are recorded below.
- `GOTOOLCHAIN=go1.27.5 TEST_DATABASE_URL=<owned UTF-8 loopback PostgreSQL 17.12>
  go test -race -tags=integration ./internal/identity ./internal/httpapi` passed.
  Fixtures use disposable databases on owned port 55593, never shared development.

Canonical OpenAPI/generated clients and the existing identity scope specification
are updated. Payload is additive/read-only and bounded to the provider's existing
120-character directory value. It is not evidence of legal identity or authority.
Native runtime is unverified; builds and historic provider evidence are distinct.
#26 remains open for approved child profiles, reviewed parent-access changes and
relevant native acceptance. Already-issued file URLs still have their documented
ten-minute lease, so immediate issued-link invalidation is not claimed.


## Final local checkpoint

Shared gate passed with **39 suites/185 mobile tests**, typecheck/lint, Expo Doctor
21/21, contract drift, Go race/vet/build/vulnerability and delivery checks. The
updated identity scope validator and its three structural tests passed (two
manifest owners, nine protected scoped operations). All five Lambda ZIPs built.
A real HTTP readback also returned the provider name for a current family member.
JSON/SVG/local-link and diff checks passed. No new migration is present; approved
0012 remains the owning restricted-family boundary.

The user's minimum child fields remain preferred name and birth year with no
child login. They are not collected or exposed while the owner-approved authority
review gate is unresolved. This increment deliberately does not mark the entire
child-profile/membership story Done.


## Development release

[PR #137](https://github.com/kushwaha-samyak/co-parenting/pull/137) merged as
`0944e5b3096b15ffc43c831620ef8642acb13bd7`. Exact-main
[Verify](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49079187559) and
[Deploy development](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49079187418)
passed. The local gate passed before merge; the exact branch and PR Verify checks
also completed successfully. Development delivery ran its full checks/isolated SQL
build before migration verification and API upload. No new migration was added.

Independent read-only verification matched all five exact ZIP hashes, all 13
unchanged migration checksums and narrow runtime permissions, health 200 and five
protected anonymous/spoofed-header 401s. The new names capability was verified
through actual HTTP/SQL fixtures, not a signed-in live-family probe.
[Sanitised runtime metadata](epic3-delivery-2026-12-13/names-runtime.json).

Exact-main [iOS build](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49079187422)
passed. Android remains queued/running behind the preceding non-cancelled build
under existing workflow concurrency. The owner explicitly authorised continuing
development without waiting for builds. Native runtime acceptance is not claimed
from these build results. No unattended polling or scheduled task was installed.
