# Calendar development deployment — 14 December 2026

Owner approved migration 0014 and deployment in the active conversation. All
cloud changes below target development only: AWS account `737498657979`,
`ap-south-1`, `co-parenting-development-*`, database `co_parenting`; Google
project `co-parenting-517401`. AWS SSO profile `tesserix-development` and active
Google owner identity were verified before mutation. AU date is 14 December;
artifact timestamps fall on 13 December UTC.

## Delivered and independently checked

- Google Calendar API enabled through `gcloud services enable
  calendar-json.googleapis.com --project co-parenting-517401 --quiet`.
- Existing `co-parenting/development/google-oauth` secret: initialized a fresh
  32-byte token-vault key, preserving the entire Google `web` credential object.
  In-memory readback verified both. No credential was rotated, no secret values
  were printed or saved, and no paid secret/service was created.
- Before migration, an owned SSM tunnel and certificate-verified read-only
  transaction checked the actual migrator role, database and canonical ledger:
  **14 existing entries matched; only 0014 was pending**. No live test fixtures.
- `AWS_PROFILE=tesserix-development python3 scripts/deploy-development.py` passed,
  applying 0014 before API release. The independent read-only
  `go run ./cmd/verify-database -tunnel-port 55442` then passed: **15 canonical
  entries**, 12 schemas, required tables, checksum and scoped runtime grants.
  Calendar migration SHA-256:
  `5124746b3f51ba0a1789c89ac70665ced72b8ded01d10beca5d65abab23c789c`.
- Owning foundation worktree: `../aws-foundation-calendar-20261213`, based on
  `b27c00b`, preserving current email/CDN configuration. Reviewed saved plan:
  **2 add / 2 update / 0 delete**. Only API/delivery get read permission for the
  existing Google secret; only calendar environment keys are added. Original
  environment values and migrator/signup credential boundaries are preserved.
  Exact saved plan applied successfully. A fresh post-apply plan returned
  **No changes**. The dev module now defaults calendar wiring to enabled;
  explicit disabled configuration remains tested. No imperative Lambda
  configuration workaround or new scheduler was introduced.

## Current-main reconciliation and release identity

During delivery, an independent release ran for main
`2ed3a26f5a0f8fcdffcb3f1629fb7cb47401afe4` and its file-sharing changes. Its old
migrator artifact could not verify the new calendar ledger; deployment stopped
before replacing the API. It was not cancelled. The calendar task was then
combined with that main source in isolated worktree
`../co-parenting-calendar-deploy-20261214`, preserving the original dirty checkout
and unrelated staged/untracked work. Canonical contracts were regenerated.
The combined source passed checks and was released using the normal deployment
script. It restored the current migrator artifact and retained the newer
file-sharing source. No extra migration was introduced or replayed as a fixture.

All five deployed artifacts were independently matched to the final isolated
worktree builds, with Active/Successful Lambda state:

| Component | AWS CodeSha256 (base64) |
| --- | --- |
| api | `1o5eBlzCEl+WX45p8v46v4PbrB16dmdZoaa9bZMllkw=` |
| migrate | `+SkoKY+mUSkSWf3AriqHvGpRsXrXiKNwGDCCqdPOzfE=` |
| delivery | `J7TOHettNs99r/IbHITFJgcFF6v+V5uH6Fw5cWvbJ6o=` |
| signup | `GF+fGg6A2hiq9lVeGeWUeUP+MyzxtfK6jdzOP983xaQ=` |
| workflow-start | `uKtvTg16YqmqiMKYr2lrdcRxTMQb2qjeYzYOy6ShljM=` |

These are verified **working-tree artifacts** atop the named main commit;
calendar source publication is recorded in the follow-up below. Main Verify run 49154912664 passed,
but old-source Deploy run 49154912786 failed as described above. This section records the initial working-tree release; exact-main calendar CI
and source-publication results are recorded separately after completion.

## Verification commands and limits

- `./scripts/check.sh` on the combined source: passed, **48 Jest suites / 249
  tests**, generated contracts, scope checks, Go format/race/vet/build/security,
  Expo Doctor and delivery-script checks.
- `TEST_DATABASE_URL=... go test -C services/api -tags=integration -race -count=1
  ./...`: passed on owned disposable PostgreSQL at loopback port 55479. The first
  preflight exposed host/VM clock dependence in two calendar tests; fixtures now
  obtain database `clock_timestamp()` before claiming due work. Failure evidence
  was retained; no production rule, assertion or retry budget was weakened.
- `./scripts/build-lambda.sh` and final deployment script: passed.
- Terraform local init/validate/format and **12 mocked safety scenarios**: passed;
  live saved-plan apply and post-apply no-change plan: passed.
- Anonymous hosted checks: `/healthz` 200; session, calendar connection and
  calendar exports 401; missing/invalid callback 400; syntactically valid
  synthetic callback 302 only to `commonground`. All use no-store/no-referrer.
- Recent scheduled delivery observation: 10 REPORT records in the inspected
  five-minute window, zero runtime-error/timeout reports. This is worker health,
  not proof of Google/Expo acceptance or displayed notifications.
- Android static export of combined source: passed. **No Android emulator**.
- Owned iOS simulator loads the hosted-config Metro build and Maestro confirms
  Google sign-in is visible. Screenshot path was corrected in the test harness
  after the first screenshot step was rejected; the complete rerun passed.
  [Hosted iOS sign-in](calendar-deployment-2026-12-14/hosted-sign-in.png).
  This screen does not prove an authenticated calendar connection. Native
  creation/reopen evidence remains in the previous day's review.

## Still pending

After explicit action-time owner confirmation, Google Data Access saved
`calendar.events.owned` with its development-use justification, and the existing
OAuth client saved `https://co-parenting-dev.tesserix.app/calendar/callback`.
Console success notifications were observed and the client was reopened to verify
all three redirects, preserving both Cognito callbacks. No credential or audience
was changed. Google marks this sensitive scope **not yet verified**; public
verification is separate. Individual parents must still grant calendar consent.
The owner also approved source commits/pushes and delivery PRs. Source/history
Gitleaks scans were reviewed: 25 historical artifact/source-hash findings and
15 current-source findings (14 hashes and one explicitly synthetic Expo fixture),
with no unclassified credential finding. Reports remain redacted and untracked.

Real-account connection, Google creation/readback, the same Google event shown
in Apple Calendar while Common Ground is closed, recipient invitation acceptance
and physical-phone APNs/FCM/Expo delivery remain unverified. At this initial checkpoint, native store/internal
distribution had not been performed; the completed internal release is recorded below. Free/busy slot selection, autonomous scheduling,
inbound sync, edit/cancel/recurrence and historical backfill remain outside this
creation increment. Issue #89 stays open.


## Source delivery follow-up

The owner approved commits, pushes and delivery PRs. Calendar source is published
in [app PR #148](https://github.com/kushwaha-samyak/co-parenting/pull/148), rebased
onto the stronger verifier from merged #147. Infrastructure is merged in
[foundation PR #22](https://github.com/tesserix/aws-foundation/pull/22). Foundation
hosted Terraform jobs did not start: GitHub rejected them for account payment /
spending-limit reasons. No billing or visibility settings were changed. Local
12-scenario Terraform checks and live apply/no-change evidence remain applicable.
The foundation history scan's single generic-key finding was a non-secret KMS key
identifier; the calendar infrastructure diff scan found no credential leak.

Initial app branch CI exposed an existing test-server bootstrap race: parallel
packages both checked then created the same cluster-wide NOLOGIN role. A fresh,
owned disposable PostgreSQL cluster reproduced duplicate-role/catalog errors.
The test helper now serializes both role creations inside an advisory-locked
transaction and closes failed setup connections. An eight-way concurrent fixture
regression passed on a fresh role bootstrap; full isolated suite results and final
main CI/deployed artifact results are recorded with the final issue update. This
changes test infrastructure only, without changing live grants or migration SQL.


## Android FCM activation follow-up

Read-only EAS credential discovery found no Android FCM V1 credential and no iOS
signing/APNs credentials. The owner was asked which existing Apple Developer
team/account should own the iPhone setup; no Apple credential was created or
subscription purchased. Calendar provider configuration remains separate.

Android: free Firebase Cloud Messaging was configured in existing Google project
`co-parenting-517401`. A dedicated Firebase app uses package
`app.tesserix.coparenting`. Custom role `commonGroundPushSender` contains only
`cloudmessaging.messages.create` and `resourcemanager.projects.get`, assigned to
`common-ground-expo-push@co-parenting-517401.iam.gserviceaccount.com`. Its fresh
sender credential was transferred in memory directly to the existing EAS app's
FCM V1 managed credential boundary; no private JSON/key was saved locally or
printed. EAS readback verified the assignment and that the separate Play
submission credential was unchanged. No existing credential was rotated.

The Android public client key was restricted to the expected package/release
certificate and the Firebase Installations / FCM Registrations APIs. Readback
verified the restrictions and exact match with the generated client config.
Firebase's automatically created, unused browser key was also restricted to the
development website and Firebase Installations; no key was deleted or rotated.
No Analytics, data store, storage resource or billing upgrade was configured.

The missing `googleServicesFile` mapping first failed a client/project/privacy
contract check; adding the matching public Android client passed it. Native
prebuild initially lacked FCM/analytics opt-in metadata; the Expo plugin now
sets messaging auto-initialization and analytics collection false. The real
regenerated Android manifest and copied Google client file were checked, and a
plugin regression verifies repeated application preserves unrelated metadata.
The existing Expo native token module explicitly requests a Firebase token only
when called after the app's OS-permission check. No Android emulator was run.

New signed-APK build evidence and physical delivery remain separate; FCM metadata
assignment does not establish receipt on a phone. iOS signing/APNs setup remains
blocked on the existing Apple Developer team/account information.


The Android follow-up passed the shared gate: **49 mobile suites / 250 tests**,
plus the native-plugin regression, store-config checks and Android workflow
checks. Real Android prebuild confirmed the manifest consent flags and copied
matching Firebase client. Gitleaks identified one intended public Firebase client
API key; its Android certificate/API restrictions and exact config mapping were
verified before publication. No private sender key is present in that file.
The original main calendar iOS Simulator build (abb0594) passed and its archive
checksum was verified before installation on the owned simulator. This artifact
is for simulators, not an iPhone signing/APNs release.


## Final verified development artifacts

App main `35d370fb0ec337d50c0aba0f25a86c0137c7cd20` passed
[Verify](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49160152936),
[Deploy development](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49160152743)
and the [iOS Simulator build](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49160152807).
All five running Lambda hashes independently match the final source builds. The
latest live migrator report (13 December 20:35 UTC) matches all 15 local canonical
checksums and verifies runtime grants. Hosted liveness remains 200 and protected
session/calendar routes remain anonymous 401 with no-store/no-referrer.

The latest iOS archive checksum/source receipt was verified, then installed on the
owned Calendar Review simulator. The complete standalone Maestro launch/sign-in
screen check passed, using its embedded hosted bundle rather than Metro.
[Latest standalone iOS screen](calendar-deployment-2026-12-14/standalone-sign-in.png).
This is not authenticated Google Calendar or APNs acceptance.

A local EAS `team-testing --local` build of the exact same main source succeeded
in 4m07s, constrained to **arm64-v8a** for a development-phone review artifact.
APK package `app.tesserix.coparenting`, version 1.0.0 (33), is non-debuggable;
apksigner verified the expected existing certificate. Compiled resources match
Firebase app ID, sender/project number and restricted client key; compiled
manifest flags defer FCM auto-initialization and disable analytics collection.
Existing camera permission from the current-main file/camera journey was
preserved rather than treated as an FCM addition. No Android emulator was used.

APK SHA-256: `f0794bd381c10a447f8638fe3bd90181ea79b9ff47213cb1a5982ee052adcac2`.
APK size: 45410581 bytes. The owner-workspace file is
`.local/calendar-deploy-20261214/common-ground-calendar-arm64.apk`.
The universal APK run for superseded commit abb0594 was stopped so the final
universal build can proceed; its independent status remains visible in
[the final APK run](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49160152660).
The verified local artifact does not establish Android runtime or physical-push
acceptance, and, at that checkpoint, no store submission had been performed.

Read-only Play Console review found three existing Play app-signing certificates
separate from the direct APK/upload certificate. The Firebase registration key now
allows exactly those four certificates for the one package; live restriction
readback passed. Source is recorded in merged foundation PRs #22, #23 and #24.
No Play signing key was changed, reset or rotated.

Remaining acceptance is explicit: each parent connects their Google account;
one real Google record displayed by both Google and Apple Calendar while this
app is closed; reviewed invitation receipt/acceptance; physical Android push;
and iPhone signing/APNs after the owner supplies the intended Apple team/account.
Google still marks the sensitive scope unverified for public use. No elapsed wait
was treated as Apple-team selection or provider consent. Issue #89 stays open.


## Google Play internal release — 14 December 2026

A local `eas build --platform android --profile play-testing --local
--non-interactive` succeeded (Gradle reported 5m06s) from main
`c0ca6a6828e14433c91a289d05906bbecd2e111e` (documentation follow-up to verified
code `35d370f`). Unlike the smaller review APK, this bundle includes all four
architectures: arm64-v8a, armeabi-v7a, x86 and x86_64. No emulator was launched.

- Package `app.tesserix.coparenting`, version **1.0.0 (35)**, 73,349,227 bytes.
- SHA-256: `cab4bf6850688c8854ad9f08e8baa14af2141b8fcf4de971ffe9869a0ebd6a5b`.
- `jarsigner -verify` passed; `keytool -printcert -jarfile` matched existing
  upload certificate SHA-1 `3adaf9964e8cb06538131aece270d11942650e5e`.
  Expected self-signed upload-certificate and missing-timestamp warnings were
  reported; these do not claim a public CA signing chain.
- Official bundletool 1.18.1 `validate` passed. Manifest readback confirmed the
  package/version, non-debuggable application, disabled FCM auto-initialization
  and disabled analytics collection. An initial attempt using all cached Gradle
  JARs failed because mixed protobuf versions conflicted; the standalone official
  bundletool completed validation and manifest decoding successfully.
- `eas submit --platform android --path <verified-aab> --profile internal
  --non-interactive --wait` exited 0: **Submitted your app to Google Play Store**.
  Existing EAS-managed Play credential was reused without changes.
  [Submission receipt](https://expo.dev/accounts/tesserix-org/projects/co-parenting/submissions/9396107d-741f-4108-a5a7-959ac09ac535).
- Independent Play Console readback: TESSERIX PTY LTD developer
  `8954783266163102142`, app `4975190706728269342`, internal track
  `4700860646952238107`, release **2**, new bundle **35 (1.0.0)**, four ABIs,
  **Available to internal testers**, released 14 December at 08:14 Melbourne time.
  Prior bundle 4 is deactivated within this track. No production release occurred.
- Existing invited testers can use the unchanged
  [internal-test opt-in link](https://play.google.com/apps/internaltest/4700860646952238107).
  The app still has Google's temporary unreviewed presentation. No actual tester
  install, authenticated provider consent or physical notification was observed.

Local artifact and redacted receipts are under the owner workspace's
`.local/calendar-deploy-20261214/` (`common-ground-calendar-internal.aab`,
`local-play-receipt.json`, `play-submit.log`). Physical iPhone delivery remains
blocked on the owner's explicit intended Apple Developer team/account choice;
no existing unrelated Apple team was reused. Provider/device acceptance and
broader issue #89 criteria remain open as described above.
