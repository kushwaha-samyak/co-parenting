# Calendar connection and actual Google export — 15 December 2026

## Scope and environment

Issue [#89](https://github.com/kushwaha-samyak/co-parenting/issues/89), owner-requested
Google connection, simpler mobile settings and automatic status refresh.
Android emulator-5554, Common_Ground_Android, API 36 ARM64; development API
`https://co-parenting-dev.tesserix.app`. Location Australia / Victoria;
event timezone Australia/Melbourne. Existing account, login and records retained.
No iOS simulators were recreated. Original workspace changes were preserved;
implementation uses the isolated calendar delivery worktree.

## Actual provider verification

Signed Android 1.0.0 (49) completed Google's separate calendar permission flow.
Fresh connection status confirmed connected. The app saved the synthetic event
`Google sync test 20261215`, 16 December 2026 10:30–11:00 Australia/Melbourne,
with no attendee invitation and no real family content. Export status moved from
pending to `Google Calendar accepted this event`.

Common Ground was force-stopped. Google Calendar web in Android Chrome displayed
exactly one event on that day: `Common Ground event`, 10:30–11:00. An independent
`adb shell pidof app.tesserix.coparenting` check returned no process during provider
display. This establishes real server export and independent provider visibility
for this one creation. The generic-title privacy default was retained. A different
Google account in the assistant connector returned no match; that was not used as
provider acceptance evidence. The correct connected account was checked in Android.

Read-only `aws sts get-caller-identity` verified development account 737498657979.
`aws events describe-rule` in ap-south-1 confirmed
`co-parenting-development-outbox` ENABLED at `rate(1 minute)`. Sampled delivery logs
contained REPORT records and no error entries; no private payloads were recorded.
Automatic export can take a minute or longer; no instantaneous timing guarantee
or provider-visibility latency measurement is claimed.

## Google verification configuration

The existing OAuth audience was External / In production. No audience, scopes,
callbacks, client credentials or grants were broadened. In Google project
`co-parenting-517401`, the owner-requested warning remediation ran Google's existing
branding check for `Common Ground Development`; it passed, and the verified branding
was published. Console readback: branding verified and shown to users.

The calendar-sensitive-scope review is still incomplete. The preparation form
reports a missing demo video and disables final confirmation. Branding verification
alone does not remove the sensitive-scope warning or mean public provider approval.
No reviewer credentials or family records were supplied, and no fabricated video
link was submitted.

## UI and regression checks

- Short connection overview and current status; external disclosure is still
  required before opening Google consent.
- Apple setup, reminders/privacy and management are collapsed initially. Existing
  preferences, opt-in defaults and explicit invitations remain unchanged.
- Errors and completion messages appear beside the connection action.
- Pending exports refresh automatically every five seconds while active; polling
  ends when no pending/leased exports remain. A failed status refresh has recovery
  guidance. Keys remain scoped to account and group.
- The supplied OAuth return screenshot reproduced the extra unstyled manual step.
  The return route now dismisses to the existing connection screen with a padded
  transient progress state, preserving the original OAuth completion handler.

Commands actually run:

- Focused Jest red/green: compact panel, pending-to-acknowledged refresh and OAuth
  return regressions failed on old behavior, then passed (3 suites / 5 tests).
- `npm run typecheck` passed.
- `npm run lint` passed with five pre-existing import-order warnings in
  DocumentsScreen.test.tsx; no new errors.
- Initial full mobile suite passed 56 suites / 283 tests before the added return
  regression. `./scripts/check.sh` passed before the return-route follow-up.
- Final native build/runtime evidence is recorded below after artifact acceptance.

Private raw UI dumps/build logs and the synthetic-only provider result are kept
untracked under `.local/android-emulator-20261214/`. No tokens, provider auth URLs,
account screenshots or family content were committed.

## Remaining acceptance

Keep #89 open. Apple Calendar display of the same Google account, physical Android
and iPhone push, second-parent invitation/acceptance and real-provider adverse
revocation/outage/unknown-outcome cases remain unverified. Broader inbound sync,
edit/cancel, recurrence, backfill and automatic slot selection are not delivered by
this creation increment. No API, schema, worker or live database change was needed.

## Final installed artifact and Android acceptance

The signed final EAS local APK is **1.0.0 (52)**, package
`app.tesserix.coparenting`, ARM64. All three changed runtime source files were
byte-compared with EAS's retained build tree, including the final OAuth return
fix. `apksigner verify --print-certs` confirms the existing certificate SHA-1
`3adaf9964e8cb06538131aece270d11942650e5e`.
APK SHA-256:
`2c7a4e0d066fcf93fbdfe5d6e4b37f9c92fe096a923c786681ce399867614bcb`.

`adb install -r` succeeded, retaining login, Google connection and saved records.
Final native Maestro flow:

```sh
JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home \
MAESTRO_DISABLE_UPDATE_CHECK=true maestro --device emulator-5554 test \
  apps/mobile/e2e/calendar/connected-settings.yaml \
  --test-output-dir <private-local-output>
```

Passed: connected status, collapsed reminder/privacy controls, disclosure expand
and collapse, Apple setup explanation, and callback navigation back to the
existing connection screen without an extra manual button. The first harness
attempt raced authenticated cold startup; it was corrected to wait for the tab
navigator before sending the deep link. A missing JAVA_HOME in an earlier
harness invocation was also corrected; neither failure was reported as app
acceptance.

Additionally, a **real Google reconnect on final v52** completed with the same
account and existing scope, then automatically returned to connected settings.
The old unstyled manual return screen no longer appeared. Google's published
Common Ground Development name was visible in the real consent screen; its
sensitive-scope warning correctly remains pending review.

Final `npm test`: **57 suites / 284 tests passed**. Typecheck and lint passed after
the final return-route change, with the same five existing unrelated lint warnings.
The new mobile increment is local and uncommitted on
`fix/calendar-connection-20261215`; it is not a new main/store/backend deployment.
No API/migration/development Lambda redeploy was necessary.

Local shareable copy:
`/Users/samyakrout/Downloads/Common-Ground-1.0.0-52-arm64.apk`.
It was byte-hash compared with the verified build. Untracked receipt:
`.local/android-emulator-20261214/calendar-final-receipt.json` in the original
workspace. Repository visibility was independently checked as PRIVATE.

## Owner-requested repeat on final v52

After the owner explicitly requested a new test event, the installed v52 app
created `Calendar sync test 2`, **17 December 2026 14:15–15:00
Australia/Melbourne**, 45 minutes, without any parent invitation. The app process
was stopped immediately after submission. A reopened authenticated calendar read
confirmed the persisted event and `Google Calendar accepted this event`.
Common Ground was then force-stopped again.

Google Calendar web, using the correct connected account, showed **exactly one
event on 17 December**, visually confirmed as `Common Ground event`, **2:15–3pm**.
`adb shell pidof app.tesserix.coparenting` confirmed Common Ground was not running
during this independent display. The Google day view was left open for the owner.
No title-export preference was changed; the generic Google title is intentional.
Private screenshot/result: `.local/android-emulator-20261214/calendar-test2-google.png`
and `calendar-test2-result.txt` in the original workspace. This repeat does not
establish Apple display or physical reminder delivery.

## Sensitive-scope verification preparation

The owner next asked to address Google Data Access in verification mode. Google's
current official sensitive-scope guide was read successfully. It requires an
Unlisted YouTube demonstration of the grant flow, displayed app name, OAuth
client ID in the browser address bar, and actual scope-enabled functionality.

Prepared a 917-character scope justification and a local **138-second private
video draft** showing the existing account's calendar re-consent, app creation of
`OAuth verification demo` for 18 December 2026 at 09:30 (30 minutes), and its
Google Calendar display while Common Ground is stopped. A final provider
screenshot visually confirms the single generic-title 09:30 event. No invitation
or real family record was sent.

The packet is outside Git at
`/Users/samyakrout/Downloads/Common-Ground-Google-Verification/`, including
`scope-justification.txt`, `review-notes.md` and
`calendar-demo-private-draft.mp4`. `ffprobe` validated duration/container and copies
were hash-compared. The first pull preceded MP4 finalisation; waiting for the
recording process to exit and pulling again produced the validated file.

This is a **draft**, not a submission-ready/public video: client-ID/address-bar
and any requested full sign-in evidence still need to be added, and personal
account details must be reviewed before an Unlisted upload. No YouTube upload,
reviewer credentials, new OAuth scopes, audience change or sensitive-scope
submission occurred. Browser control detected the owner's active Chrome use and
blocked tab changes; the owner was asked to leave the Google Data Access tab
selected when ready. The console's existing scope/justification was not changed.

Official guide:
https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification
