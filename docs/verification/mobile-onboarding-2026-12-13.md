# Mobile required setup — 13 December 2026

Status: implementation and local full checks complete; merge, development
deployment and exact-commit native build links will be recorded when observed.
No simulator/emulator is run: the owner explicitly requested development/builds
without emulators. No native runtime or fresh real-provider E2E acceptance is claimed.

## Delivered source

The shared iOS/Android `HostedGate` requires current-version policy acknowledgement,
private adult residence and a separate private membership-bound care declaration
before rendering app navigation, including deep links. Existing users also complete
missing inputs, and workspace changes require the selected membership's own care
context. Country/state is self-declared; no address or GPS/location permission is
collected. Account menu → Location and policies reopens saved declarations and
notices, with explicit location edits. Children still have no login.

Privacy and Terms are short development notices from one immutable server-owned
JSON source. Public `/privacy` and `/terms` and the mobile review render identical
content. Google sign-in can be preceded by reviewing both public notices; after
sign-in neither explicit checkbox is preselected. The signed-in acknowledgement
binds exact version/hash and server timestamp to the verified account. Optional
processing is separate. The notices accurately disclose AWS Mumbai, provider
categories, private declaration/sharing scope, persistent immutable records,
rights-request contact and lack of automatic/certified erasure. They do not claim
reviewed real-family privacy compliance or verified legal authority.

Two new protected account methods at `/api/v1/profile/policy-acceptance` use the
existing immutable `governance.commands` ledger, with per-account locking and a
policy/version/content-hash scope. Repeats return the first timestamp. No new SQL
migration, paid service, dependency or cloud configuration is introduced. No prior
migration is edited. Existing schema/permission verification remains applicable.
The native gate is not a new global authorisation policy for all legacy APIs.

## Failure and privacy behavior

- Unavailable setup does not open app content. Retry, return-to-private-workspace,
  sign-out, Help and Quick exit remain available. Setup avoids mounting workspace
  notification/profile queries before the normal app is available.
- Searchable country selection has no inferred/default country. AU requires one
  of eight server-owned states/territories. Foreign state/region is bounded and
  self-declared, with explicit not-applicable choice. A changed country resets
  the previous region. Care is never silently copied from residence.
- Uncertain/disputed/multiple care contexts cannot be falsely completed. Contact
  and sign-out are available; legal review/supported-complex-case work remains gated.
- Unknown saves keep exact reviewed input and command key fixed for retry.
  Readback controls progression; stale policy/revision/membership requires review.
  Restart reads persisted server state; there is no plaintext location/policy draft
  or offline command queue. Account/workspace keys remount the journey and the
  existing transport rejects late results from prior scopes.

## TDD and commands actually run

- Policy persistence test first failed for missing methods/types, then passed
  against isolated real PostgreSQL with the restricted app role. It checks explicit
  choices, stale content, private reopen, stable repeated/concurrent receipts.
- Public-notice test first found the old privacy page differed from the acceptance
  source, then passed after both public documents rendered the same source.
- Mobile setup suite first failed for the absent gate, then passed policy choices,
  required country/state, stable unknown-outcome retry, separate care scope,
  uncertain care denial, foreign-region/reset behavior and blocked unavailable state.
- Actual hosted-boundary tests preserve CSRF/current-membership checks and confirm
  the policy account path ignores stale workspace selection. The real HTTP/router
  suite checks generated response schemas, malformed/unchecked inputs, own receipt
  readback and cross-account denial. All protected operations reject anonymous or
  spoofed local identity before storage/input access.
- Focused `go test -race -tags=integration` for governance/httpapi/hosted passed with
  owned loopback PostgreSQL on port 55483 and disposable test databases. The shared
  live development database is never a test fixture.
- Mobile `npm run typecheck`, `npm run lint` and focused Jest checks run during
  implementation. Initial fixture nullability, missing mocked error class and
  Jest dynamic-import setup errors were corrected; no assertions were weakened
  and no test was skipped. Ref render-state lint findings were fixed by using
  state for the pending command and an event-only submission guard.

Full shared gates, exact commit/CI/release identities, artifact links/checksums and
remaining acceptance will be appended after observation. Existing synthetic-only,
legal, authority, retention and real-data residency gates remain in force.

## Final local checkpoint

- `./scripts/check.sh` passed: generated-contract drift, seven scoped protected
  operations/validator tests, Go race/vet/build/vulnerability checks, mobile audit,
  typecheck/lint, **38 suites / 176 tests**, Expo doctor **21/21**, and existing
  delivery/store/workflow/security/recovery checks. No vulnerabilities reported.
- In `services/api`, `GOTOOLCHAIN=go1.27.5 TEST_DATABASE_URL=<owned loopback target>
  go test -race -tags=integration ./...` passed across all packages.
- `./scripts/build-lambda.sh` passed for all five Linux arm64 ZIPs.
- `python3 scripts/check-api-scopes.py` passed: seven protected operations.
- `python3 docs/governance/australia/validate.py` passed: 15 Markdown files,
  215 links/anchors, 55 sources/88 retrieval records. Global governance retrieval
  validation passed (17 Markdown files/203 links).
- `git diff --check` passed. Changed Markdown local-link targets and notice JSON
  structural/length checks passed. Native runtime checks remain intentionally
  unrun under the owner's no-emulator instruction.
