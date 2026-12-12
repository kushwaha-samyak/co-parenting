# E01-01 session recovery — 12 December 2026

Status: **development acceptance passed; signup hardening deployed to AWS; approved source publication in progress**.
Story [#24](https://github.com/kushwaha-samyak/co-parenting/issues/24) requires
Google/Cognito identity, refresh recovery, account-switch isolation, hosted
authentication enforcement and both iOS/Android acceptance. Existing source and
older checks do not establish full completion.

## Latest completed acceptance

The installed iOS and Android builds both passed real Google sign-out, cold restart remaining signed out, Google relogin and same verified-account profile reload. Reports are retained under [iOS auth lifecycle](session-recovery-2026-12-12/live/ios-auth-lifecycle/report.json) and [Android auth lifecycle](session-recovery-2026-12-12/live/android-auth-lifecycle/report.json). Together with the separate real-expiry tests, component/storage failure and late-response tests, PostgreSQL account/membership isolation and deployed auth checks, these establish the selected story's development acceptance across the relevant boundaries. Native distinct-account switching and a fresh third-party Google account signup are not claimed as additional end-to-end runs.

The isolated PostgreSQL suite passed against an owned loopback-only PostgreSQL 17.7 server. Additional real SQL acceptance proves eight concurrent requests for one verified subject create exactly one account, private group and membership; a different subject with the same email cannot claim that account, and reopen preserves the original owner and group.

The hardened signup Lambda is deployed and its artifact hash is verified. Four direct synthetic AWS trigger cases passed without creating or linking identities; all four other Lambda functions kept their code hashes and revisions. All 90 protected-operation authentication checks passed. The separate health probe was corrected after discovering it followed a sign-in redirect; see the delivery audit for the routing fix. See [AWS delivery audit](mvp1-aws-delivery-2026-12-12.md) for the target, exact evidence and distinction from full MVP acceptance. The user explicitly approved the scoped commit and push. No new database migration, store submission or issue-status change was authorized by that approval.

Earlier attempts, pending statements and dated source snapshots below are historical; they do not override these completed results.

## User-completed sign-in and normal launch

The user reported completing login. Read-only native inspection confirmed signed-in
account controls on the original iOS simulator
`DBB452DC-726A-478E-9992-B9B80E774381` and Android `emulator-5566`. The user then
authorized continuing testing on these signed-in installations. No app data or
Keychain was cleared and no credentials were extracted. Published evidence omits
account names, email addresses and photos.

The latest frozen iOS JS runtime loaded a verified private profile after cold
launch. The installed Android release (versionCode 8) also loaded its private
profile. Its signing certificate differs from the debug test APK, so it was
preserved rather than replaced. Android release results must not be described as
acceptance of the pending source fixes. The expected public OAuth client is
present in that installed JS bundle. Read-only Cognito discovery confirmed its
access-token lifetime is five minutes and refresh-token rotation is enabled.

A controlled six-minute stopped-app test began after both profiles passed. It
was invalidated when iOS reopened before the required stopped duration; that run
is not counted as expired-token recovery acceptance. The user supplied a
**No script URL provided** screenshot. The installed development app had retained
`localhost:8093`, while the tested Metro server was running on 8085, and had no
embedded JS fallback. Only its `RCT_jsLocation` preference was changed to
`127.0.0.1:8085`; comparison verified all other app preferences were preserved.
Normal launch **without** one-shot URL arguments then passed the verified-profile
flow. [Sanitized bootstrap evidence](session-recovery-2026-12-12/live/bootstrap/report.json)
includes the supplied error screenshot and a passing native JUnit report.

A frozen simulator Release build with embedded JavaScript was built and installed using normal Xcode simulator signing (`CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=-`). Initial unsigned/manually signed candidates did not preserve Keychain access and were replaced with the captured original application binary before proceeding. The successful Xcode-signed update preserved a harmless Application Support marker, every existing preference and the same verified profile account. A normal cold launch with the owned Metro server stopped also passed. No application data or credentials were cleared. [Artifact metadata and passing native reports](session-recovery-2026-12-12/live/ios-standalone/artifact.json) bind this result to runtime `f81e5700659176671f46e088612b1cea466c70da4bfb0a8ab3eb6b79608969d2`; the later deletion read-back change is outside that native result.

Shared emulator installations changed during acceptance. Android was replaced from a signed version-8 build with a same-signer version-1 debug build, and a subsequent expiry run detected another APK replacement. This task performed no Android installation, uninstall or data clear in the resumed run. The debug build's Metro host preference was repaired to the owned port 8085, preserving other preferences. Both platforms subsequently passed their signed-in private-profile baseline. An iOS expiry attempt stayed stopped for the required interval but failed the account-menu UI assertion; it is not refresh acceptance. Another dual-platform attempt was invalidated by the Android artifact change. Independent platform runs were then started with installed-artifact guards. Earlier and current artifacts must not be conflated with the retained standalone-build evidence.

## Completed expired-session checks

After other emulator work was paused, independent tests established genuine access-token expiry without reading or editing credentials. The provider access-token lifetime was verified as 300 seconds. Each app stayed stopped for at least 360 seconds, with process and installed-artifact guards, then reopened the same server-verified private profile without another Google sign-in.

- Android: [passing report](session-recovery-2026-12-12/live/android-expiry/report.json), stopped 360.005 seconds, installed APK `72f03792e9417264acb79a36a71a3d5e898b3453a68ee16d72439fb9c8b41068`. This precedes the profile-navigation build and is not acceptance of that later APK.
- iOS: [passing report](session-recovery-2026-12-12/live/ios-expiry/report.json), bundled Release executable `e05ee89e197cb46f1cd521d56c55ef6d5d5cbe27638498b29695a9d47399da02`. This includes the deletion read-back source and compact profile back control. The first attempt after that update was interrupted by the server restart before establishing a baseline; only the retained completed run counts.

The new iOS Release update separately preserved the same account, matching entitlements and an Application Support marker. Its profile back-navigation flow passed. See [profile navigation](profile-navigation-2026-12-12.md) for the build-specific UI evidence. Earlier pending/failed attempts below remain historical evidence, not additional passes. Real native sign-out/failure recovery, distinct-account isolation, provider signup/binding acceptance and hosted source deployment remain open; this story is not Done.

## Storage recovery fixes

TDD reproduced a session-loading race: while sign-out's SecureStore deletion was
pending, `loadSession` read the old credential and restored it into memory. The
test failed with expected `hasSession() === false`, received `true`.

Loading now waits for queued persistence and rechecks the session generation
before reading. A second red/green test reproduced restoration after a rejected
deletion. Persistence retains the latest operation's failure for readers while
allowing a later explicit write/delete to recover. A failed deletion blocks
restoration within the running process; it cannot promise removal from disk or
across process restart when the device storage operation itself failed.

Both regressions now pass. Existing refresh single-flight, rotated credential,
temporary outage, invalid-grant, late refresh and old-token isolation tests also
pass. No token, profile or public HTTP wire format changed.

### Confirming saved credential removal

The installed Expo SecureStore iOS implementation ignores `SecItemDelete` status codes. A fulfilled deletion promise therefore cannot alone establish removal. A new regression first failed when deletion resolved while the old credential remained readable. `clearSession()` now deletes and reads back inside the same serialized persistence operation, rejecting with `Saved sign-in could not be removed.` when a value remains. Private content stays hidden, loaders remain blocked and a successful explicit retry recovers. Read-back failure also fails closed. The adapter test doubles now return `null` for absent items, matching the documented SecureStore contract.

Focused session, gate and transport tests passed. `npm test`, `npm run typecheck` and `npm run lint` passed in the isolated release checkout: **106 tests in 27 suites**. `./scripts/check.sh` also exited 0, including contracts, Go race/vet/build/vulnerability checks, Expo Doctor and delivery fixture checks. Log: `.local/story24-readback-check.log`. Native evidence recorded above predates this sign-out-only change; native acceptance of that delta remains pending.

## Sign-out failure recovery follow-up

A further component regression reproduced a misleading success message when
SecureStore deletion failed: the UI claimed the device was signed out. The gate
now reports that sign-out is unconfirmed and offers **Remove saved sign-in**.
Failed removal remains retryable with private content hidden. Successful removal
confirms only local deletion and explicitly leaves remote revocation unconfirmed.
A late sign-out failure is ignored if a replacement session is already present.

`npm test -- --runTestsByPath src/features/auth/HostedGate.test.tsx` first failed
on the missing truthful message/action, then passed after implementation.
`npm run typecheck`, `npm run lint`, and `npm test` passed afterward: 27 suites,
105 tests. After extending the same test to cover another failed removal and a
successful retry, the focused HostedGate/session run passed 13 tests in 2 suites.
This is component/storage-boundary evidence. Native fault injection while signed
in still requires the authorized test-account acceptance that remains pending.

Updated frozen runtime: `.local/story24-signout.bnilakjp`, SHA-256
`f81e5700659176671f46e088612b1cea466c70da4bfb0a8ab3eb6b79608969d2`.
The first Android launch/cancel rerun reached Google but Back left the provider
tab open (it can dismiss the keyboard instead). Captured accessibility evidence
exposed **Close tab**; the native flow now uses that explicit cancellation control.
The corrected Android run passed in 22s and is retained under
[the updated Android evidence](session-recovery-2026-12-12/signout/android/report.xml).
iOS rerun against the updated runtime passed in 4m01s; its
[retained report](session-recovery-2026-12-12/signout/ios/report.xml) and the
[artifact manifest](session-recovery-2026-12-12/signout/artifacts.json) distinguish
these updated checks from the earlier snapshot. The isolated release runtime's
SHA-256 exactly matches this frozen native runtime. Neither launch/cancel flow
establishes signed-in native failure recovery or a successful Google callback.

A detached release worktree, `.local/story24-release`, was prepared on fetched
`origin/main` commit `609b7384e23e7565bc5850ec39f80733c3215d45`. Only the six
E01-01 source/test files and new native auth flow were copied initially. This
avoids releasing unrelated changes from the shared working tree. Its required
`./scripts/check.sh` passed there, with log `.local/story24-isolated-check.log`;
no commit, push or deployment has occurred. The fixture EAS/Play commands in this
log do not represent a real build submission or app-store upload.

## Google subject binding

Review against #24 found an additional mismatch: the pre-signup hook could link
an unbound Google subject to one of the pre-created developer accounts by email.
The new regression failed on that behavior before the fix. Registration now has
no provider-link operation in its SDK interface. Ordinary verified Google users
can register, and a pre-created account only accepts an already pinned matching
Google subject. Missing/empty/malformed bindings, another provider or another
Google subject are denied. Existing account bindings are not changed. The former
test expecting first-time email linking was updated to the story's explicit
no-email-linking requirement, while preserving positive registration coverage.

These are isolated SDK-boundary tests, not live Cognito acceptance. The signup
source fix is not yet deployed. Pre-created accounts without a Google binding
need a separately authorized account-recovery process; signup cannot create the
binding. No live linking, unlinking, identity deletion or credential rotation ran.

## Commands actually run

From `apps/mobile`:

- `npm test -- --runTestsByPath src/features/auth/session.test.ts`: first failed
  on the pending-deletion regression, then passed; failed again on the
  deletion-failure regression before its fix.
- `npm test -- --runTestsByPath src/features/auth/session.test.ts src/features/auth/HostedGate.test.tsx src/features/auth/HostedGate.local.test.tsx src/api/client.hosted.test.ts src/api/client.workspace.test.ts`:
  5 suites, 18 tests passed after both fixes.
- `npm run typecheck`, `npm run lint`, `npm test`: passed; 27 suites, 104 tests.
- `npx expo-doctor`: 21/21 passed.

From `services/api`, using Go 1.27.5:

- `go test -race ./internal/hosted ./internal/httpapi`: passed.
- `go test ./internal/googleidentity -run TestMatchingDeveloperEmailCannotLinkAnUnboundGoogleSubject`:
  reproduced automatic email linking before the fix.
- `go test -race ./internal/googleidentity`: passed after the fix.
- `go test -race ./...`, `go vet ./...`, `go build ./...`: passed after extending
  the binding-denial matrix. Scratch PostgreSQL integration was not configured
  for this run; package success does not imply those opt-in fixtures ran.
- `GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -trimpath -o <workspace>/.local/story24-signup/bootstrap ./cmd/signup`:
  passed. No live artifact upload was performed.

Repository `git diff --check` passed. SDK 57 SecureStore documentation was fetched
before the change. GitHub connector access returned 404; `gh issue view 24 --repo
kushwaha-samyak/co-parenting --json title,body,state,url` supplied the actual
acceptance criteria. No issue closure, commit, push or cloud mutation occurred.

Read-only AWS discovery verified the active SSO administrator session in account
`737498657979`, profile `tesserix-development`, region `ap-south-1`. The exact
signup target is `co-parenting-development-google-signup`, ARM64,
`provided.al2023`. This is discovery evidence, not deployment approval or delivery.

After the subject-binding change, `./scripts/check.sh` passed with log retained at
`.local/story24-completion-check.log`: contract drift, Go format/race/vet/build,
mobile typecheck/lint/104 tests, Expo Doctor 21/21 and delivery-script fixtures.
The EAS/Play lines in the script-fixture output are simulated commands, not a
real app-store build or upload. Identity atlas page 03 was updated and rendered;
its [dated snapshot](../architecture/session-recovery-snapshots/2026-12-12/atlas.json)
and SVG/PNG are retained separately from supplied historical screenshots.

Scoped commit/push publication was explicitly approved; the exact source and AWS follow-up are tracked in the latest acceptance section. The user has
now completed native login; further live acceptance is in progress as recorded
above. Existing successful GitHub runs
refer to previous commits and do not establish acceptance of these local changes.

## Native attempts and remaining acceptance

Updated `apps/mobile/e2e/auth/sign-in.yaml` from the obsolete password-pilot
screen to current Google launch/cancellation, with parameterized app ID and
Metro address, explicit iOS permission-dialog waiting, and hidden-private-content
assertions. The test does not enter credentials or claim successful Google login.

Frozen hosted JS source: `.local/story24-hosted.u_iqq7qx`, Metro port 8085.
Native modules are unchanged; existing development binaries were reused.
Runtime source SHA-256:
`e4fa3d1ec8341d6f3986c1b4f7141a5483b167009a2264c575373da4626e1332`.

- iOS: dedicated `CG Recovery E03-03`, UUID
  `618D1B74-5E2F-4BD7-863F-E22C86FBA02B`, app `au.commonground.local`.
  Initial Maestro driver startup timed out. A subsequent run reached Google
  launch but failed waiting for the provider form because the iOS system
  permission dialog arrived after an optional tap. Screenshot inspection proved
  that timing error; the flow now waits explicitly for Continue. The next run
  passed in 5m01s: Google form visible, cancellation returns to welcome, private
  account menu absent. [Retained JUnit](session-recovery-2026-12-12/ios/report.xml)
  and [welcome screenshot](session-recovery-2026-12-12/ios/welcome-after-cancellation.png)
  establish only this launch/cancel journey. The dedicated simulator was shut
  down after this check to release memory; its app data was preserved.
- Android: emulator 5566 had been externally replaced with a non-debuggable app;
  it was preserved without reinstallation or data clearing. Created owned AVD
  `cg_session_e01_01`, serial `emulator-5568`, Pixel 7/API 36/arm64, and installed
  `.local/story34-recovery-debug.apk`. Pinned developer host and reverse mappings
  to Metro 8085. First attempt failed on initial welcome visibility. A screenshot
  then showed an Android app-not-responding dialog. Follow-up reached the Google
  launch step but failed on the provider-form assertion; hierarchy evidence
  showed **Chrome isn't responding**. The owned emulator was gracefully restarted
  with `-gpu host` in place of `-gpu swiftshader_indirect`, preserving its data.
  Chrome first-run setup was completed without an account and notifications were
  declined. After verifying `about:blank`, the third native run passed in 42s:
  Google form visible, cancellation returns to welcome, private account menu
  absent. [Retained JUnit](session-recovery-2026-12-12/android/report.xml) and
  [welcome screenshot](session-recovery-2026-12-12/android/welcome-after-cancellation.png)
  establish only this launch/cancel journey. Earlier failures remain retained.

Passing native commands used Java 17 and Xcode's `DEVELOPER_DIR`:

```sh
maestro test --udid 618D1B74-5E2F-4BD7-863F-E22C86FBA02B \
  -e APP_ID=au.commonground.local -e METRO_ADDRESS=127.0.0.1:8085 \
  --debug-output .local/story24-native-ios-third --format junit \
  --output .local/story24-native-ios-third/report.xml apps/mobile/e2e/auth/sign-in.yaml
maestro test --udid emulator-5568 \
  -e APP_ID=app.tesserix.coparenting -e METRO_ADDRESS=127.0.0.1:8085 \
  --debug-output .local/story24-native-android-third --format junit \
  --output .local/story24-native-android-third/report.xml apps/mobile/e2e/auth/sign-in.yaml
```

The passing iOS run used `MAESTRO_DRIVER_STARTUP_TIMEOUT=180000`. Both runs
disabled Maestro analytics. [Artifact identities](session-recovery-2026-12-12/artifacts.json)
bind these results to the frozen runtime and reused Android debug APK.

Raw task-owned native attempts remain under `.local/story24-native-*`. Their
earlier failures are evidence, not passes. The shared signed-in iOS
simulator was not operated or cleared. Real-provider callback, native session
restore/refresh/sign-out, distinct-account isolation and hosted acceptance remain
required before this story is Done.
