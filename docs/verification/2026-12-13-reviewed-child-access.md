# Reviewed child access — 13 December 2026

Status: locally verified development implementation, ready for review; **not merged/deployed**.
Migration 0013 and real reviewer appointments are not approved or applied live.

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
