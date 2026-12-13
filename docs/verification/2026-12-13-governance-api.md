# Governance declarations API — 13 December 2026

Status: implemented, locally verified and deployed to the approved development
target at main commit `ff640347ed4dbf7f08701fef042ee5b4930f8fc9`. The owning scoped API/reference
is [governance declarations v1](../specs/governance-declarations-v1.md); canonical
HTTP schemas are in OpenAPI, with generated Go/TypeScript/hosted consumers.

## Scope

Five verified-session operations provide geographic options, own onboarding,
private adult residence, private current-membership care declarations and the
caller's care review/setup status. Both location fields are mandatory per write.
The catalogue has 249 ISO-country/territory entries and eight AU subdivisions;
foreign region names remain explicitly self-declared. No address/GPS/child
identity is collected. No other member's declaration, comparison/count/alignment
signal or private residence is disclosed. Legal authority and guidance flags
remain false. Native signup and the broader authority/safety/legal workflows
remain future slices, not acceptance implied by these APIs.

## TDD and local evidence

- First persistence/replay integration test failed because `governance.New` did
  not exist, then passed with real PostgreSQL and the restricted app role.
- Schema verification regression failed because the new governance tables were
  absent from the report, then passed after ledger/table/constraint/grant checks.
- UUID-scope regression failed for uppercase equivalent group/generation UUIDs,
  then passed after canonicalising before locks, comparison and command scope.
- Scoped-manifest validator tests failed for the missing validator, then passed;
  malformed/anonymous/missing/duplicate/out-of-repository bindings are rejected.
- Focused HTTP test passes actual request/response schema checks, persisted reopen,
  anonymous/foreign denial, strict inputs, stale/conflicting command and cache
  rules. Service tests exercise concurrent deduplication/stale writers, generation
  revocation/rejoin, original-receipt replay after later writes, injected receipt
  rollback and restricted-role/SQL constraint denials.

All SQL fixtures use an owned local PostgreSQL cluster on loopback port 55483
and unique disposable databases through `internal/testdb`; no shared/live database
is used as a test fixture. Final commands actually run from the owning worktree:

- `./scripts/generate-contracts.sh` — generated canonical Go/TypeScript/hosted
  contracts; the shared gate's contract drift check passed.
- In `services/api`, with `TEST_DATABASE_URL` targeting the owned loopback
  server: `go test -race -tags=integration ./...` — passed across all packages,
  including eight governance service integration tests and the real HTTP test.
- `./scripts/check.sh` — passed: contract drift, scoped manifest/three validator
  tests, Go race/vet/build/vulnerability checks, npm audit/dependency checks,
  typecheck/lint, 37 mobile suites/169 tests, Expo doctor 21/21 and existing
  delivery/auth/store/workflow/recovery checks. No vulnerabilities reported.
- `./scripts/build-lambda.sh` — passed for Linux arm64 API, migration, signup,
  delivery and workflow-start ZIPs. Builds are deterministic with VCS metadata
  disabled; no credentials are included.
- `python3 scripts/check-api-scopes.py` — passed: one manifest/five protected
  canonical operations.
- `python3 -I docs/governance/validate-retrievals.py` — passed: 17 Markdown files,
  203 links/anchors and the current India/New Zealand retrieval evidence.
- `python3 docs/governance/australia/validate.py` — passed: 15 Markdown files,
  211 links/anchors and existing 55 source/88 retrieval evidence records.
- `git diff --check` — passed.

Additional reproduced/fixed adverse cases: missing care scope cannot become a
residence write; Unicode whitespace cannot satisfy a required location; a
controlled group-removal race initially produced SQLSTATE 40P01, then correctly
reauthorised to unavailable after group-before-membership lock ordering. Tests
wait on an observed PostgreSQL lock with a bounded deadline, not guessed timing.
The initial integration run also identified missing feature-tag documentation;
the canonical Governance tag was added and regenerated. The shared gate initially
stopped on formatting of an ignored local country-generation helper; formatting
that owned helper corrected it. No test was skipped or assertion weakened.

The final hosted-auth recovery review reproduced a separate scope regression:
with a valid signed-in session and revoked selected workspace, location options
and private residence writes returned 404 before reaching their account-scoped
handler. New cases in the public hosted-boundary suite failed with `status=404
want 204`, then passed after the exact account-path exceptions were added.
Onboarding/unknown paths retain the selected-membership check, and foreign-origin
residence writes remain denied. The fix changes no schema or legal permissions.
The hosted race suite, full shared gate, isolated PostgreSQL race/integration
suite and five Lambda builds were rerun and passed for the follow-up commit.

`main` advanced with unrelated country research during development; the branch
was fast-forwarded to `6d12876` before the final checks, preserving those changes.
No native screen or mobile runtime behaviour changed; native signup/platform
acceptance is not claimed by generated types or mobile unit tests.

## Deployment target and remaining authority

Read-only discovery verified the SSO principal in AWS account `737498657979`,
region `ap-south-1`, existing active Lambda targets
`co-parenting-development-api` and `co-parenting-development-migrate`.
The default AWS profile was invalid; the named `tesserix-development` profile
verified the expected development account. No production profile was used.
The intended database is `co_parenting`, migration role `co_parenting_migrator`,
runtime `co_parenting_app`, new migration `0011_governance_declarations.sql`.
There is no cluster/namespace and no new paid infrastructure.

The owner explicitly approved this named development migration and deployment
after local checks/builds and both branch/PR Verify checks passed. The approved
scope includes the minimal receipt-lifecycle contract in the specification.
Real-family processing, retention/right-request lifecycle, shared jurisdiction,
legal-source activation and reviewed parent authority remain separately gated.

## First-release local artifact identities

Migration checksum: `e7ce865f3e9bf7e3dd7449393eccaca1bcd77210e8fd2a18e4e0790fcf8a540c`.

| ZIP | Base64 SHA-256 |
| --- | --- |
| `api.zip` | `RX/BEls5vqlxraH/SMo7x80aBDUxTkn3MJcc54YhWws=` |
| `delivery.zip` | `gczJLhojCmfa/KUhOvZ2GFw4qyvrI4yUOi7l+ZPfCA4=` |
| `migrate.zip` | `WxF7ZPexgsXa5a3xSLmo1E4SVxlSsr6Yw9CwvK0aL4o=` |
| `signup.zip` | `GF+fGg6A2hiq9lVeGeWUeUP+MyzxtfK6jdzOP983xaQ=` |
| `workflow-start.zip` | `oKUs8wZN7/52yzVCPVUSCa8LQ4XZML/2+crORgVwjn8=` |

The section above records the pre-deployment local checkpoint. The approved
live release and independently observed runtime results follow. No production
rollout, rollback, live data deletion or credential rotation was performed.

## Approved development release

[PR #128](https://github.com/kushwaha-samyak/co-parenting/pull/128) merged to main
as `fdf99fc7fc6c421ab81e28a19be41a422f85abe0` at 03:40:41 UTC on 13 December 2026.
Both branch/PR Verify runs passed before merge:
[49062158497](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49062158497)
and [49062233785](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49062233785).

The exact main-commit
[Verify run 49062739808](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49062739808)
and [Deploy development run 49062739845](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49062739845)
passed. Deployment completed at 03:45:42 UTC. The job ran the shared harness,
isolated PostgreSQL race/integration suite and all five builds before assuming
the scoped `co-parenting-development-deploy` role. It updated/invoked the migration
function, verified migration/schema state and only then updated the delivery,
workflow and API artifacts. Existing signup code was included in the standard
bundle. No active migration/release was cancelled or interleaved.

Read-only post-release commands used the verified `tesserix-development` SSO
profile and explicit `ap-south-1` region:

- `aws lambda get-function-configuration` for all five named development functions:
  each is Active/Successful and every deployed `CodeSha256` equals the locally
  built ZIP hash listed above (5/5). No environment/secret fields were requested.
- `aws logs filter-log-events` on the migration function, scoped after the merge
  time and filtered to the schema report: database `co_parenting`, role
  `co_parenting_migrator`, all 12 canonical ledger entries/checksums, five new
  governance tables, and `runtimePermissionsVerified=true` match the source.
  Migration 0011 has the checksum listed above. No migration was reinvoked just
  for verification and no data was queried as a shared test fixture.
- Bounded HTTPS smoke requests to the deployed host: `/healthz` returned JSON
  200; each of the five new protected operations returned 401 without a verified
  session. Successful signed-in persistence/replay remains proven locally through
  the real router/restricted-role PostgreSQL suite, not claimed as live OAuth E2E.
- Initial six-request parallel probe: one care-declaration request received 503.
  `aws lambda get-function-concurrency` verified the existing reserved limit is
  four; read-only CloudWatch `Throttles` showed one throttle at 03:47 UTC. All six
  sequential probes then passed. The original burst is preserved in the
  [machine-readable runtime evidence](2026-12-13-governance-api/runtime.json).
  This is a development capacity limit, not evidence of an authentication grant.
  No live capacity, infrastructure, backup or paid-service setting was changed.

The ignored local `.local/verify-governance-release.py` performs only filtered
metadata/log reads and unauthenticated bounded probes; its committed sanitised
result is [runtime.json](2026-12-13-governance-api/runtime.json). It suppresses
response bodies and contains no cookie, token, signed URL or private family data.

## Account-scope follow-up release

[PR #129](https://github.com/kushwaha-samyak/co-parenting/pull/129) merged as
`ff640347ed4dbf7f08701fef042ee5b4930f8fc9` at 04:10:44 UTC. It fixes the
stale-workspace recovery regression described above and adds no migration.
The existing named development approval covers this necessary roll-forward fix.
Both follow-up branch/PR Verify runs passed:
[49064870026](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49064870026)
and [49064893884](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49064893884).
Exact-main [Verify 49065280897](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49065280897)
and [Deploy development 49065280999](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49065280999)
passed; deployment completed at 04:15:45 UTC. The prior release had completed
before this release began, and neither was cancelled or interleaved.

The final independent read-only verifier passed all five artifact comparisons,
the unchanged canonical 12-entry migration ledger/schema/permission checks,
health 200 and all five sequential anonymous 401 probes. Final API ZIP SHA-256:
`rE9ls6piK0P5wMklwa60JCMBMz3FnqZleE1Nm49l0Vo=`. The other four ZIP hashes remain
as listed for the first release. Migration 0011 is unchanged and was not edited
after application. No capacity/configuration change or new live schema operation
was introduced by the fix.

The top level of [runtime.json](2026-12-13-governance-api/runtime.json) records
this final release; `previousRelease` preserves the initial artifact/schema/CI
observations and `initialParallelProbe` preserves the earlier burst/throttle
result. Successful live signed-in create/read/replay and native onboarding remain
unverified; the auth regression uses local signed test credentials and a real
hosted-boundary test, not a claim of live provider acceptance.

## Native builds and remaining acceptance

For first release `fdf99fc`, the exact-commit
[iOS Simulator build 49062739882](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49062739882)
passed. [Android APK build 49062739884](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49062739884)
passed. These automatic build jobs are distinct
from platform-specific runtime acceptance; no native signup screen was added or
claimed as delivered by generated API types. The follow-up changes only hosted
authentication Go source/tests and does not trigger new native builds.

The computer-use browser host was unavailable, so no fresh signed-in live
browser/create-read journey was exercised and no credentials were extracted or
copied into chat. The five unauthenticated denials, live schema/permissions,
exact artifacts and local verified-principal/router/SQL journeys are the evidence
actually obtained. Real-family release, shared care comparisons, parent authority,
legal guidance and retention/rights workflows remain gated as stated in the spec.
