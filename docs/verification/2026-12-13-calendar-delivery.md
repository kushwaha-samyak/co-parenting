# Calendar delivery implementation — 13 December 2026

Issue: https://github.com/kushwaha-samyak/co-parenting/issues/89. Related #88, #41,
#51. Scope: new event → personal export or reviewed parent-group invitation →
independent app reminder → authorised reopened record. Creation delivery is
implemented locally. Broader inbound sync, edits/cancellation, recurrence and
existing-event backfill remain outside this increment. **No cloud/provider
runtime acceptance or deployment is claimed.**

## Source and protocol evidence

- Red/green regression tests reproduced missing stable export/mapping, invalid
  timed duration, consent without calendar scope, reviewed-recipient UI and
  cross-group phone registration behaviour before implementation.
- Focused `go test -race` passed for `calendarlink`, `family`, `httpapi`, `hosted`.
  Full `go test -race ./...` passed before the final additional regression tests.
- Isolated PostgreSQL container `cg-calendar-tests-20261213`, bound only to
  `127.0.0.1:55479`, uses synthetic data and disposable databases. It is not the
  shared development database. Actual SQL role tests cover atomic event/effect
  replay, foreign account denial, revoked membership/recipient, exact parent
  invitation, safe token encryption, unknown push non-replay, and cross-group
  device registration/account takeover denial. Migration/role verification passes.
- `TestCalendarFromAuthorisedHTTPThroughClosedAppDeliveryToBothParents` uses
  real authorised HTTP routes, generated schema validation, app/worker SQL roles
  and synthetic OAuth/Calendar/Expo HTTP servers. Both parents connect; incorrect
  state is denied; duplicate completion/save retains one result; a calendar POST
  commits but returns 503; worker lookup reconciles the same provider ID. With no
  mobile reads during dispatch, one organizer event and two accepted phone sends
  result. The other parent reopens the same event through the authorised route.
  No synthetic acknowledgement proves Google/iCloud/APNs delivery.
- Mobile typecheck and lint passed. Full Jest suite passed: **42 suites / 208
  tests** at that checkpoint; later regressions and final gate results follow.
  Existing gallery tests emit React `act` warnings; notification imports in the
  Expo Jest preset emit the Expo Go remote-push warning. These were not presented
  as native/device acceptance.
- The issue body was updated and read back, then refined to record primary
  calendar/`calendar.events.owned` and the owner's explicit parent-group invite
  request. It stays open for unverified provider acceptance and broader scope.

## Native/environment boundary

- Android emulators were never launched. Android runtime remains unverified.
- A separate **Common Ground Calendar Review** iOS 26.5 / iPhone 17 Pro simulator
  was created; the already running Common Ground Dev simulator and its data were
  preserved. ID and detailed logs are untracked under
  `.local/calendar-integration-20261213/`.
- Expo native prebuild for iOS passed, preserving existing plugins and adding
  Notifications. Native compilation reported `Build Succeeded`, zero errors and
  the duplicate `-lc++` linker warning. The Expo CLI post-build invocation exited
  unsuccessfully during its long initial simulator/launch wait; manual `simctl
  install` and `simctl launch` of the built app succeeded. A direct Xcode build
  and app-flow results are recorded below after completion.
- Local synthetic API runs on `127.0.0.1:8089`; its independent Metro runs on
  `8091` with `EXPO_PUBLIC_AUTH_MODE=off`. Existing app/server sessions and their
  ports were not reused. Local actor selection cannot disable hosted API auth.
- Initial default AWS authentication failed; the named `tesserix-development`
  profile subsequently verified account `737498657979` and the owner's SSO Admin
  role. All discovery explicitly used `ap-south-1`, rather than the machine's
  `ap-southeast-2` default. No cloud mutation or live migration was performed.
- Existing secret field metadata was checked without printing or saving values.
  It uses Google's downloaded nested `web` format and lacks `vaultKey`. The loader
  now accepts that format, with focused Go race regression tests passing.
- API/delivery lack `CALENDAR_SECRET_ARN`; delivery also lacks `BASE_URL`.
  Google project `co-parenting-517401` / number `185081039449` is active. Read-only
  enabled-service discovery confirms Calendar API is not enabled. Google Cloud
  OAuth-client review found both existing Cognito callbacks, but not
  `https://co-parenting-dev.tesserix.app/calendar/callback`. No form was saved.
- Repository visibility was independently checked with `gh repo view`: **PRIVATE**.
  This task did not change visibility.

## Remaining activation/acceptance

Use the existing Google credential secret, add a stable vault key without
replacing identity credentials, grant exact API/worker secret reads and set
`CALENDAR_SECRET_ARN`/`BASE_URL` through the owning infrastructure repository.
Enable Calendar API, register the HTTPS callback and verify sensitive-scope
consent readiness. Verify native APNs/FCM credentials for the existing Expo
project. These are prerequisites, not verified configuration from this task.
Live migration 0014 still needs explicit named approval after cloud identity and
exact development target verification under AGENTS.md.

Then verify: one real Google event, the same event displayed by Apple Calendar
while Common Ground is closed, the reviewed parent's invite acceptance path,
revocation and real phone push/background handling. The iOS simulator cannot
substitute for these provider/device checks; no Android emulator is needed or
permitted. Privacy/authority/residency release gates remain unchanged.


## Final local gates

- `./scripts/check.sh` — **passed**, including generated-contract consistency,
  four API scope manifests / 33 protected operations, Go formatting/race tests,
  vet/build/vulnerability scan, npm audit, dependency/typecheck/lint checks,
  **44 Jest suites / 211 tests**, Expo Doctor **21/21**, deployment/workflow/store
  configuration checks and hosted JavaScript tests.
- `TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55479/postgres?sslmode=disable
  GOTOOLCHAIN=go$(awk '$1 == "go" {print $2}' services/api/go.mod) go test -C services/api -tags=integration -race ./...`
  — **passed** against the disposable local target. Initial full-gate compilation
  caught a misplaced dispatch error variable; it was fixed before these passing
  final runs. No live SQL target was used.
- `./scripts/build-lambda.sh` — **passed**; API/delivery/migration artifacts are
  local only, not deployed.
- `npx expo export --platform android --output-dir
  ../../.local/calendar-integration-20261213/android-export` — **passed**;
  static JS/assets only, with no Android emulator or Android runtime claim.
- Direct `xcodebuild -workspace apps/mobile/ios/CoParenting.xcworkspace -scheme
  CoParenting -configuration Debug -sdk iphonesimulator -destination id=<owned
  simulator> build` — **passed**, `BUILD SUCCEEDED`. This is separate from the
  earlier Expo CLI post-build launch failure, which is retained in its log.
- Structural documentation checks — **passed** for seven documents / 82 local
  targets; `git diff --check` and scope-manifest validation passed.

The iOS harness initially resolved the existing hosted `.env.local` through SDK
57's virtual environment module despite shell overrides and cache clears. The
passing local bundle check used an isolated copy of current app source/config,
shared read-only native dependencies and a two-value localhost `.env.local` under
`.local/calendar-integration-20261213/ios-app`; the original hosted configuration
was not edited. `ios-source-hashes.json` records the source snapshot. Bundle
inspection confirmed local mode `off`, not hosted mode `on`. Any simulator flow
results below refer to this isolated local/synthetic setup.


## Completed iOS creation journey

`maestro test apps/mobile/e2e/calendar/create-timed-event.yaml` passed against the
owned iOS simulator and isolated localhost source/API setup described above.
It created “Calendar delivery verified”, 14 December 2026 at 15:30 Melbourne time,
with a 45-minute duration. Review and the reopened calendar card both show the
same duration. The connections screen correctly explains that local mode needs
a signed-in account. Independent API readback as the other synthetic parent
confirmed the same event ID, date and duration, rather than another event.

- [Native event review](calendar-delivery-2026-12-13/event-review.png)
- [Reopened shared event](calendar-delivery-2026-12-13/event-reopened.png)

Screenshots contain synthetic fixture data only. Local connection-unavailable
behaviour does not prove hosted OAuth or provider delivery. The screenshots and
untracked native-acceptance JSON are dated evidence of creation/readback only.
The final `./scripts/check.sh` and `./scripts/build-lambda.sh` were repeated
after nested Google-secret format support; both exited 0. The shared gate
again passed 44 Jest suites / 211 tests.


## Infrastructure preparation and provider readiness

A separate, uncommitted foundation worktree was prepared at
`../aws-foundation-calendar-20261213`, based on `b27c00b` (the email/CDN-aware
revision). The original foundation checkout and its unrelated log-retention
changes were preserved. Changes are confined to the owning development module:
`calendar.tf`, API/delivery environment merges, safety tests and README.
`enable_calendar` defaults to false. Enabled configuration grants only API and
delivery GetSecretValue on the existing Google secret, with BASE_URL on delivery;
no new service, scheduler, paid secret or migration-role access is added.

- `terraform init -backend=false -input=false` — passed; local provider setup.
- `terraform test -no-color -filter=tests/safety.tftest.hcl` — the new disabled
  test first failed on the missing calendar policy; after implementation,
  **12 passed / 0 failed**, including enabled/disabled calendar settings,
  preserving email and excluding migrator access. Providers are mocked.
- `terraform validate -no-color` and changed-file `terraform fmt -check` — passed.
- No remote-state plan or apply was performed; no infrastructure mutation is
  claimed. A fresh saved plan and live-drift review are required before applying.

Read-only Google Cloud UI review confirmed External / **In production** OAuth
publishing status and **no scopes configured** on Data Access. This existing
provider audience status is not Common Ground production-deployment acceptance.
Calendar's sensitive scope needs explicit configuration and verification/readiness
review. No scope, callback, credential or audience changes were saved.

Activation order: approved additive migration 0014; existing-secret vault-key
initialization preserving the Google `web` credentials; provider API/callback/
scope readiness; narrowly reviewed infrastructure activation; verified new API/
worker artifacts; native build and real-account/device acceptance. Never replace
an initialized vault key. Any unrelated pending migrations or infrastructure drift
must be resolved separately rather than silently included. Migration approval is
pending for the named development target; the broader issue remains open.
