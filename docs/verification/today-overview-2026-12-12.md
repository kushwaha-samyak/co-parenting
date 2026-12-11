# Today overview verification — 12 December 2026

Scope: authenticated mobile home using the existing development API and persisted
PostgreSQL records. No synthetic record is bundled into the home screen, and no
new endpoint, migration or backend deployment is required by this read overview.
The user authorised committing, merging and pushing this increment after checks.

## Local evidence

TDD captured failing selection assertions before implementation, a failing
first-login screen assertion, a partial-source failure regression, a private-
workspace query regression, and a hosted care-label regression. Selection tests
cover year/month boundaries, each event's timezone, ongoing/all-day versus
finished timed events, duplicates, expired invitations and recipient filtering.
Component tests cover actual reminder/invitation rendering, navigation, failure/
retry, missing identity, scope switching and available items during partial failure.

Commands exercised include focused `npm test -- --runTestsByPath ...`, full
`npm test`, `npm run typecheck`, `npm run lint`, and `npx expo-doctor` in
`apps/mobile`. Full mobile checks and native final outcomes are updated below
once the final source and installed artifacts are verified.

## Native setup and failure evidence

- iOS: `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer EXPO_PUBLIC_AUTH_MODE=on npm exec -- expo run:ios --device DBB452DC-726A-478E-9992-B9B80E774381 --no-bundler`
  built and installed successfully, zero errors and an existing duplicate `-lc++`
  warning. The app-container Metro preference needed correction from an older
  test server to `127.0.0.1:8081`; editing the global simulator defaults alone
  did not select the current source. The signed-in home was then observed.
- Android: local Gradle debug compilation passed. The CLI requires the AVD name,
  not its adb serial. Installation first failed because the installed team-testing
  release used the EAS identity rather than the local debug key. No uninstall or
  app-data clearing was performed.
- Existing EAS credentials were obtained through the authorised local build flow.
  The compiled development APK was signed using that existing build identity;
  credential values were never printed or added to source. `adb -s emulator-5566
  install -r -d` succeeded on the already-running emulator. The app's Metro host
  and `adb reverse` select current authenticated source on port 8081.
- A redundant all-architecture EAS release compilation was stopped after the
  signed development build was ready. That stopped job is not a successful
  release build or a store upload. No store submission occurred.
- Existing native accessibility automation was intermittent. Initial Maestro
  failures involved the old Metro source, custom keyboard dismissal and editor
  navigation; these are retained as failed attempts, not passing evidence.
  Manual rendered checks and final flow results must be distinguished below.

## Development boundary

Native testing targets `https://co-parenting-dev.tesserix.app` with auth on.
Unauthenticated session/events/swaps/invitation reads returned 401. The default
AWS credential was invalid; explicit `tesserix-development` read-only discovery
verified account `737498657979`, region `ap-south-1`, and the assumed SSO identity.
Scoped CloudWatch inspection showed real swap reads returning 200. Temporary
service failures remain visible as unavailable sections and support retry;
available invitations must not disappear when another source fails.

No Lambda, database, IAM or other cloud mutation was performed during this
verification. Testing does not bypass login or substitute local Alex/Jordan
headers for hosted identity. Photos, tokens and private screenshots remain in
ignored `.local/today-native/`, not in the published documentation.

## Final acceptance

The isolated publication tree passes mobile typecheck, lint and 30 suites / 117
assertions. The larger original workspace also passed 120 assertions; three
unrelated session assertions are intentionally outside this publication. An
initial concurrent release run hit a 5-second Composer timeout; the focused
Composer rerun and final complete suite passed without changing its assertions.
The final repository gate is `./scripts/check.sh`; release CI is tracked separately.

Android: the existing emulator-5566 (API 36) passed the notification inbox flow
(53 seconds) and authenticated reminder save → Today → stop/restart → retained
reminder flow (205 seconds). No app state was cleared. iOS: iPhone 17 Pro Max,
iOS 26.5, explicit Debug build passed compilation (zero errors, one duplicate
library warning), connected to the current Metro source, and passed the inbox
flow (29 seconds). A real delivered message appeared in the iOS inbox. The first
iOS inbox attempt exposed a modal safe-area overlap; nesting a SafeAreaProvider
fixed the unreachable close control. Jest uses the library's native-provider mock;
layout acceptance comes from the real iOS rerun, not that mock.

The iOS centered-scroll variant saved the reminder and displayed it on Today.
Its combined restart assertion scrolled down from a retained offset and missed
an item above it; a separate stop/launch/readback flow scrolled up and passed
(11 seconds), confirming that saved reminder after restart. The original checked-in
cross-platform runner needs this retained-scroll handling for repeatable iOS
write/reopen automation. Earlier uncentered tapping selected the Calendar tab
instead of the offscreen editor action; that failed attempt is retained. iOS also passed a real delivered-calendar activity → mark seen → close →
stop/launch → no new marker flow (28 seconds). A calendar activity entry appeared
after the saved reminder; the earlier inbox had contained a message entry only.
Late IDs, account/workspace isolation and storage/feed failures have component
coverage, not complete native coverage.
No new SNS event delivery was injected or inferred from a successful save.
The inbox reads existing delivered activity; full fresh-event pipeline latency
and APNs/FCM background pushes are not claimed. Private native artifacts remain
ignored. Main is `6ad3a8a805430548d40e7f9d001160d2d9c19b95` (fast-forward push).
The exact commit's [Verify](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48895837777)
and [Deploy development](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48895837708)
workflows completed successfully. The signed APK is tracked in
[Build Android APK](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48895837755);
it is still compiling at this documentation update. A later Android seen-state
native attempt could not connect after the shared emulator's reverse mapping
changed from host port 8081 to 8085; this is not recorded as a passed native
seen-persistence test. The isolated component coverage remains passing.


## Signed Android handoff

[Build Android APK run 48895837755](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48895837755)
completed successfully for feature commit `6ad3a8a805430548d40e7f9d001160d2d9c19b95`.
Its mobile Git tree matches the subsequent documentation commits on main.
The downloadable [artifact](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48895837755/artifacts/16583040611)
contains the APK, SHA-256, package and source evidence. Retention is 30 days.

The downloaded APK passed `shasum -a 256 -c co-parenting-dev.apk.sha256`
and `apksigner verify --verbose`. `aapt dump badging` confirmed package
`app.tesserix.coparenting`, versionName `1.0.0`, versionCode `11`, not debuggable.
`adb -s emulator-5566 install -r` succeeded without clearing existing data.
The installed release's notification inbox flow passed in 24 seconds on rerun.
The first release attempt loaded the inbox but it closed before the final Close
action; that automation inconsistency remains recorded, not silently counted as
a clean first-attempt pass. The earlier Debug inbox and reminder flows and iOS
inbox, persisted reminder readback and seen-state flow have separate results above.

Partner installation uses the signed APK with the development HTTPS API and auth
on; Metro is not required. Each partner signs in separately and accepts a shared
workspace invitation. This is internal APK distribution, not a Play Store upload.
Feature and documentation commits through `d35698c` passed Verify and Deploy
development; this final evidence-only follow-up does not change the mobile artifact.
