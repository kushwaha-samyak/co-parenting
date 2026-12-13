# Mobile required setup — 13 December 2026

Status: native source merged at `9b15c523c58f9180538be0bcc0605718cfeec272`,
both native builds passed; current API/notice correction deployed at
`fddacf4253b5659caa8a1c810f065fbe47d26229`.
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

The final local gate and observed release/artifact identities are recorded below. Existing synthetic-only,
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

## Initial setup development release

[PR #131](https://github.com/kushwaha-samyak/co-parenting/pull/131) merged at
04:40:04 UTC as `9b15c523c58f9180538be0bcc0605718cfeec272`.
Both exact branch/PR Verify checks passed before merge:
[49067366640](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49067366640)
and [49067392208](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49067392208).
Exact-main [Verify 49067741480](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49067741480)
and [Deploy development 49067741471](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49067741471)
passed. Development deployment completed at 04:44:51 UTC. The existing scoped
workflow ran all checks, isolated SQL integration tests and five ZIP builds before
verifying migrations and updating the Lambda bundle. No active release was
cancelled/interleaved. No new migration, cloud configuration or capacity change.

Read-only verification used the verified `tesserix-development` SSO account
`737498657979`, explicit `ap-south-1`, existing `co-parenting-development-*`
functions and database `co_parenting`. All five Active/Successful deployed hashes
match the independently built ZIPs. All 12 canonical migration ledger/checksums,
governance tables and runtime permissions match; migration 0011 retains checksum
`e7ce865f3e9bf7e3dd7449393eccaca1bcd77210e8fd2a18e4e0790fcf8a540c`.
The deployment runner checked existing schema; this increment adds no migration.

Sequential bounded HTTPS requests returned health 200 and anonymous 401 on all
seven protected setup operations, including both policy methods. Public Privacy
and Terms each returned 200 and every section/version/content fingerprint matched
the canonical notice source. Notice version: `development-2026-12-13.1`, SHA-256
`1ba36584d452054a53d2694d34c55796ac250b3d622d340f9fc8fb0f39ff55e5`.
Public URLs:
[Privacy](https://co-parenting-dev.tesserix.app/privacy) and
[Terms](https://co-parenting-dev.tesserix.app/terms).

The sanitised [runtime/build record](mobile-onboarding-2026-12-13/runtime.json)
contains exact metadata, not response bodies, tokens or family data. Verification
performed only filtered metadata/log reads and bounded unauthenticated HTTP
requests, not a shared-database fixture or signed-in impersonation. Existing
[development concurrency limits](2026-12-13-governance-api.md) were not changed;
this release does not claim a new capacity or load acceptance result.

## Native artifacts and acceptance

Exact-main [iOS release build 49067741408](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49067741408)
passed and published the
[Apple Silicon Simulator artifact](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49067741408/artifacts/16656363701).
The downloaded archive's checksum and build commit were independently checked.
Archive SHA-256: `24451ab5bd91c847f78471701d5bc1542bcb0d4a94de4ce6d55f52598a840cb0`.
Its plist identifies `au.commonground.local` / `iPhoneSimulator`, and the packaged
bundle contains the setup API/acknowledgement markers. CI verified arm64, code
signature and bundle presence. This is a compile/package check, not native runtime
acceptance or a physical-iPhone/TestFlight release. No simulator was launched.

Exact-main [Android build 49067741454](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49067741454)
passed, including release signature/package checks. The
[installable Android APK ZIP](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49067741454/artifacts/16657736082)
contains `co-parenting-dev.apk`, its SHA-256 and package/build evidence. GitHub
repository access is required and artifact retention is 30 days. Unzip and install
the APK; no uninstall or device-data deletion is instructed.

Downloaded APK checksum:
`a38b377bf5df90522c7531e052e2f6decf1efd5e3044cc24732c54b36d48e36a`.
Its metadata independently matches commit `9b15c52`, package
`app.tesserix.coparenting`, version **1.0.0 (24)**. The packaged Hermes bundle
contains the setup API paths and explicit notice acknowledgement marker. These
are artifact identity checks, not execution of the native flow. No emulator was
launched. The API-fetched notice version is independent of the native build and
can require fresh acknowledgement without another binary when text changes.

The owner explicitly deferred emulators. Keyboard/back/screen-reader/device-state
and fresh real-Google create/read/replay journeys remain unexercised. Source,
component, contract, real-SQL, deployed boundary and artifact evidence are distinct
from those runtime claims. The development notices remain synthetic-only and do
not waive the real-family residency, authority, retention, rights or legal gates.

## Final notice correction and current API

[PR #132](https://github.com/kushwaha-samyak/co-parenting/pull/132) merged at
05:15:35 UTC as `fddacf4253b5659caa8a1c810f065fbe47d26229`. A final comparison
with actual processing found that the initial notice omitted the existing global
parent directory and generic file metadata. The correction explicitly describes
account ID/display name/masked email hint disclosure outside a workspace; photos
remain account-private. It also explains generic source-file metadata retention.
No discovery/photo/file permissions change; opt-in/protected-contact and store
privacy release gates remain open. The initial published notice is retained
byte-for-byte; it is not silently edited or treated as approval of the correction.

Current notice version is `development-2026-12-13.2`, SHA-256
`5d889eaa547294567ae99ab739bc9c00dba3b65a64eae58264695063ccfd7787`. Both public URLs and mobile
API render this exact current source. A pinned original-source checksum test and
an isolated SQL old-receipt fixture verify that version-1 acknowledgement cannot
satisfy version 2. The new test failed before the correction and then passed.
Affected governance/HTTP/hosted race integration tests, the full shared gate and
all five Lambda builds passed locally. Hosted exact-branch/PR Verify
[49070283105](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49070283105)
and [49070310289](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49070310289)
passed before merge. Exact-main
[Verify 49070719913](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49070719913)
and [Deploy development 49070719899](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49070719899)
passed; deployment completed at 05:20:56 UTC.

Final independent read-only verification passed all five code hashes, all 12
unchanged schema/migration entries and runtime permissions, health 200, all seven
anonymous protected-operation 401s and the exact full text/version/hash of both
public notices (200). No new migration, paid service, capacity/configuration,
credential or production change was made. The setup and correction API releases
did not overlap. Because mobile fetches the current document bundle and the API
contract did not change, the already verified Android/iOS binaries from `9b15c52`
remain current; no redundant native rebuild was started. The APK requires fresh
acknowledgement of changed content when setup is checked again.

The runtime record's top level describes final API commit `fddacf4` and explicitly
identifies native source `9b15c52`. `initialSetupRelease` retains the original
release/public-notice observations. Native artifact records include their own
commit, checksum and package/bundle verification. These identities are not
interchangeable and do not constitute device or signed-in provider acceptance.
