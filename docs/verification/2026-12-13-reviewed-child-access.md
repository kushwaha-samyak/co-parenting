# Reviewed child access — 13 December 2026

Status: merged and development-runtime verified at main
`1321e279feb106b9a12d4aec8a63a787f1096d76`; see the dated delivery evidence below.
The owner explicitly approved migration 0013 and development deployment on
13 December 2026 after reviewing PR #138. Real reviewer appointments are not
approved or applied. Historical pre-deployment notes below are retained; the
delivery outcomes supersede their pending status.

User requirements: both parents explicitly consent using separate accounts;
preferred name only, no child login/birth year; proper idempotency, review queues,
notifications and a 48-hour request deadline allowing fresh requests afterwards.
See the [bounded specification](../specs/reviewed-child-access-v1.md).

Implemented: versioned policy, independent parent consent, separate staff claims,
structured evidence references, distinct proposer/approver, time-limited scoped
profile grants, fresh-consent independent appeals, metadata-only receipts,
48-hour API enforcement and delayed expiration in the existing durable outbox.
In-app parent status notifications and a staff worklist are included. No outbound
messages or new paid resources are created.

Verified locally with Go 1.27.5, PostgreSQL 17.12 and task-owned disposable
UTF-8 databases. The restricted application and worker roles were exercised;
the shared development database was not used as a fixture.

Commands actually run:

- `./scripts/check.sh` — passed: generated contracts/scopes, Go race tests/vet/build,
  vulnerability scan, mobile dependency checks/typecheck/lint, **41 suites / 191
  tests**, Expo Doctor **21/21**, and workflow/configuration checks. No dependency
  vulnerabilities found.
- From `services/api`, `go test -race -tags integration -p 2 ./...` — full SQL suite
  passed. After final changes, `go test -race -tags integration ./internal/authority
  ./internal/httpapi ./internal/database ./internal/delivery` passed all affected
  SQL/HTTP/delivery/verifier checks again.
- `./scripts/build-lambda.sh` — all five Linux ARM64 ZIPs built.
- `python3 -m unittest discover -s docs/architecture-atlas -p 'test_*.py'` — passed;
  only page 03 was re-rendered. Fifteen changed-document relative links validated.
- `git diff --check` — passed.

Executable coverage includes separate parent consent, foreign/self/stale refusal,
metadata-only replay/conflict, concurrent consent and competing claims, both
request and grant expiry, approval refusal at exactly 48 hours without partial
effects, default-deny staff identity, role-change dry run/audit/runtime denial,
revocation/reassignment, independent appeal, unchanged grant on uphold, membership
generation replacement, queued expiry and duplicate worker delivery. HTTP responses
were checked against canonical schemas; parents receive no staff evidence/identity
projection and birthYear input is rejected. UI tests include own consent, stable
unknown-outcome recovery, explicit expiry acknowledgement, fresh scoped requests,
denied staff entry and explicit role/duty claim.

Initial red runs exposed missing authority methods/screens. Subsequent verification
found an empty-directory-name response violating the schema, two JSX apostrophe
lint errors and an asynchronous recovery-test ordering issue; these were corrected
before the final passing gate. No failing/omitted checks are presented as passes.

No runtime proof on iOS/Android, no real reviewer appointment, no real evidence
processing, no live family consent and no production/legal readiness is claimed.
Stories #25–27 retain native and wider real-family policy acceptance gaps.

## Named deployment approval and hosted runner limitation

PR #138 head 808d7c1c12feee0408f95823f22d2457a5f3f7da contains the tested
implementation. The owner approved: “Approve migration 0013 and development
deployment.” Target: existing AWS development account 737498657979, ap-south-1,
`co_parenting` as `co_parenting_migrator`, existing API/migrate/signup/delivery/
workflow-start Lambda functions. No production or real role appointment approval
is implied.

Hosted Verify runs 49086113234 and 49086154586 failed before any steps started.
GitHub's check annotation states: “The job was not started because recent account
payments have failed or your spending limit needs to be increased.” This is not a
passing hosted verification and is not a code-test failure. No billing, spending,
workflow security or subscription setting is changed. Under the owner's local
verification/direct development delivery agreement, the passing local gates and
named migration approval support deployment through the owning repository script.
Independent live artifact/schema/authentication verification remains required.

## Development delivery verified — 13 December 2026, 08:33 UTC

PR #138 merged as `a1406f68ab168d43b5575f1ed1336e27551c1b90`. PR #139 added
the owner-requested repository-only temporary-public CI/restoration rule to
`AGENTS.md`; main `1321e279feb106b9a12d4aec8a63a787f1096d76` has the identical
application tree plus that instruction change.

Hosted runs for main 1321e279:

- [Verify 49086752841](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49086752841): success.
- [Deploy development 49086752769](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49086752769): success,
  including real SQL checks, migration 0013, schema verification and all five artifacts.
- iOS Simulator 49086926958 and Android APK 49086930073 were building at this
  snapshot. Their final outcomes/artifact receipts and visibility restoration
  will be linked from the final PR #138 delivery comment. Builds do not establish
  native review-journey acceptance.

Independent read-only verification used the existing SSO Admin identity in AWS
account 737498657979, ap-south-1. All five deployed function ZIP SHA256 hashes
matched locally built canonical source. `co_parenting`/`co_parenting_migrator`
reported eleven domain schemas, fourteen canonical migration checksums and
verified runtime privileges/protection triggers. Public health returned 200;
eleven protected calls returned 401, including spoofed local actor headers on the
new policy, reviewer and child routes. No consent, review, appointment or child
record was created in the shared development database during verification.

The metadata-only [runtime receipt](epic3-delivery-2026-12-13/review-runtime.json)
contains artifact hashes, schema ledger and twelve HTTP outcomes. No credentials,
application records or secret values are included. Source/history scanning found
thirty generic-key matches; all were inspected as source/artifact SHA256 checksum
false positives, with zero unresolved findings. Reports stayed redacted/untracked.
Public visibility was explicitly owner-authorised to resolve the private-runner
billing block; restoration to private remains the final active delivery step.

The [business rules](../business-rules.md) now explicitly record preferred-name-only
profiles and independent consent/48-hour review. Earlier 0012 and authorised-name
runtime receipts are included alongside this release. #25–27 remain open for
native and wider real-family policy acceptance; no real reviewers were appointed.
