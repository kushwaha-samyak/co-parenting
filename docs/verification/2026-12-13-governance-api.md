# Governance declarations API — 13 December 2026

Status: implementation and local verification complete; named live-migration
approval and development deployment are pending. No development migration
or deployment has occurred for this slice yet. The owning scoped API/reference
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
  209 links/anchors and existing 55 source/88 retrieval evidence records.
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

Named live-migration approval is required by `services/api/AGENTS.md` and root
agreements. Before it, finish local checks/build and present this additive
migration, exact target and minimal receipt-lifecycle contract for approval.
Do not merge to main and trigger its automatic deployment before that approval.
Real-family processing, retention/right-request lifecycle, shared jurisdiction,
legal-source activation and reviewed parent authority remain separately gated.

## Locally built release identities

Migration checksum: `e7ce865f3e9bf7e3dd7449393eccaca1bcd77210e8fd2a18e4e0790fcf8a540c`.

| ZIP | Base64 SHA-256 |
| --- | --- |
| `api.zip` | `RX/BEls5vqlxraH/SMo7x80aBDUxTkn3MJcc54YhWws=` |
| `delivery.zip` | `gczJLhojCmfa/KUhOvZ2GFw4qyvrI4yUOi7l+ZPfCA4=` |
| `migrate.zip` | `WxF7ZPexgsXa5a3xSLmo1E4SVxlSsr6Yw9CwvK0aL4o=` |
| `signup.zip` | `GF+fGg6A2hiq9lVeGeWUeUP+MyzxtfK6jdzOP983xaQ=` |
| `workflow-start.zip` | `oKUs8wZN7/52yzVCPVUSCa8LQ4XZML/2+crORgVwjn8=` |

No live migration, production action or development release has been performed
for this slice at this checkpoint. Branch/main CI and runtime evidence will be
added only when actually observed; local build/test success is not deployment.
