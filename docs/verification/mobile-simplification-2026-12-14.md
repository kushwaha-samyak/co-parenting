# Mobile simplification — 14 December 2026

## Request and design sources

Owner shared feedback that the new version is confusing and requested a simpler
redesign based on the supplied prototypes, plus Android emulator installation
and investigation of a stuck Google screen. The feedback did not name a specific
in-app screen. The owner explicitly changed the earlier no-Android-emulator
preference and requested removal of iOS simulators in the preceding task.

Consulted the retained `docs/sources/prototype-unpacked.html`, its original
`docs/sources/prototype.html`, `docs/research/prototype-analysis.md`, dated mobile
design evidence and current code/contracts. The prototype prioritises everyday
quick actions, compact calendar cells and a Family tools hub. Its illustrative
entitlements and future domains were not introduced as working features.

## Implemented locally

- Compact welcome screen and visible **Continue with Google** button, with the
  existing busy, error, privacy/policy and account-recovery controls retained.
- Today prioritises four everyday shortcuts, a direct family-setup entry for
  unconnected signed-in adults, and a compact empty attention state. Pending
  decisions, failed reads and retry paths remain explicit.
- My family opens a tools hub. `/groups` still owns family connection/invitation
  management. Personal files, shared family files and parenting documents have
  distinct existing destinations and retain server permissions.
- Compact calendar dates retain full accessible descriptions, overnight shape
  markers, selected-day handovers and call details. Calendar settings move near
  the top. Authorised roster labels replace hosted demo names using the existing
  owner/other-parent care-slot mapping; local synthetic mode retains demo actors.
- Event review explains that provider sync and app reminders depend on Calendar
  settings; it no longer says push is disconnected or that every records-area
  event is already visible to both parents.

## Checks actually run

Test-first failures were observed for the visible sign-in label, first-use
navigation, Family hub destinations, event-review copy and roster-based care
labels. Focused tests passed after implementation. Final `npm run typecheck`,
`npm run lint` and the full Jest suite passed: **50 suites / 256 tests**. A
subsequent focused roster-label run with `--detectOpenHandles` also passed. Query
clients in the new hook test are explicitly cleared after each case. Earlier
completed Jest processes stayed alive on query-cache timers; their owned
processes were stopped after the passing summaries. No API/schema change was
made; no live database was used as a fixture. `git diff --check` passed.

## Native investigation and limits

A separate `app.tesserix.coparenting.review` preview was generated under ignored
`.local/`, with synthetic local auth and a loopback-only API at port 8092. No
real account was used and the installed signed app's data was not erased.
`assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=4` passed in
4m06s. Native screenshots confirmed the redesigned Today and local Family views.
The debug cold-launch/complete-tab Maestro smoke did **not** pass: it encountered
black windows and an Expo Router `useLinking.native` update-before-mount warning.
This is recorded as failed evidence, not authenticated-journey acceptance.

The Android 16 emulator also exhibited a System UI ANR and its prior process
exited 137 during local compilation. It was restarted without wiping data,
using software graphics with guest Vulkan disabled. The Android launcher and
previous signed hosted app both rendered after restart. Google account consent,
the reported external Google page and a complete authenticated return to the app
remain unverified until the owner completes sign-in; no password or consent was
invented or bypassed.

Local signed-build attempts initially failed on Java 11 and later Gradle
Metaspace. The rerun uses Java 17, two Gradle workers, ARM64, and a 1 GB Metaspace
limit. Final artifact/install evidence follows below.

No commit, push, issue update or store release is part of this local review task.
Source changes are isolated in the delivery worktree; unrelated original working
tree changes were preserved.


## Signed development app installed

Local EAS team-testing build succeeded using the existing upload certificate.
`apksigner verify --print-certs` passed with SHA-1
`3adaf9964e8cb06538131aece270d11942650e5e`. `aapt dump badging` confirmed package
`app.tesserix.coparenting`, **1.0.0 (39)**, ARM64. SHA-256:
`0e6778f9dad6aa6485dfad05fab8b1429e163ace600a7b11229020061840e01b`.
`adb install -r` succeeded without uninstalling/clearing the existing app.
Device package readback confirms version 39. Cold launch rendered the compact
welcome with its visible Google action and both policy links on the first screen.
[Native sign-in screenshot](mobile-simplification-2026-12-14/sign-in.png).

Tapping the app's Google action exposed the actual duplicate-screen cause:
Android activity-stack readback shows Chrome `firstrun.FirstRunActivity` opening
Google Play Services `MinuteMaidActivity` to add an account **to the device**.
This is browser first-use setup, not a second Cognito/app login. The app already
requests `identity_provider=Google`, so it skips Cognito's login UI. Chrome's
initial setup must be completed without adding a device account if the owner
wants web-only Google sign-in. No browser first-use terms, credentials or OAuth
consent were accepted on the owner's behalf. The original supplied screenshot
is retained under `docs/architecture/snapshots/2026-12-14-emulator-google-first-use.png`.

The new label-hook tests now set `gcTime: Infinity` and clear clients; their
focused `--detectOpenHandles` rerun passes and exits normally.


## Refinement after the owner's emulator screenshots

The owner correctly identified the missing profile/invitation/gallery controls
in the visible local preview and the oversized calendar/safety controls. The
preview was not signed in; those hosted-only controls were intentionally absent,
not removed from the product. The temporary app was removed from the review path.
Original supplied screenshots are retained under `docs/architecture/snapshots/`
with the `2026-12-14-review-` prefix.

Calendar now uses one compact month row (previous/next/today) and one action row
(Add event, Care requests, Settings). It retains exact selected-date navigation,
failed-read recovery and disabled creation while required reads are unavailable.
The shared page title row has small, labelled Help and Exit controls with their
original accessible names and callbacks; account menu and notification controls
remain in the brand row for authenticated adults. Tests cover both safety
callbacks and calendar success/failed-read navigation. Latest typecheck, lint and
full Jest result: **52 suites / 259 tests passed**.

The embedded synthetic review build passed Gradle release assembly. An initial
preview-only loopback network-resource build was rejected by lint for missing
`includeSubdomains`; the generator was corrected with `includeSubdomains=false`.
Its network exception permits HTTP only to 127.0.0.1. This configuration exists
only in the ignored isolated review copy; it is not in the signed development
app or tracked source.

On the embedded preview, native Maestro checks passed Today → Family → Calendar
→ Add event → enter title → Review → Save. The first script wrongly tapped the
visible field label instead of its TextInput and then backed out while hiding an
already closed keyboard. Correcting it to the existing `input-Event title` test
ID and the app's Done editing action made the form sequence pass. The subsequent
viewport-only title assertion failed because the event list was below the
calendar. A follow-up scroll found the saved event, then stop/launch/scroll found
the same event again on Today. The complete follow-up `ux-reopen.yaml` passed.
These are real local synthetic persistence/reopen checks, not real-provider or
real-family acceptance. Screenshots: [calendar](mobile-simplification-2026-12-14/ux-calendar-verified.png),
[family](mobile-simplification-2026-12-14/ux-family-verified.png),
[saved event](mobile-simplification-2026-12-14/ux-event-saved.png) and
[reopened event](mobile-simplification-2026-12-14/ux-event-reopened.png).

The temporary review package was uninstalled after testing, its Metro was
stopped, and its owned local API was stopped. The unrelated existing port 8080
service and installed signed app's data were preserved. The normal signed app
is restored for review. Real Google sign-in, required policy/location setup,
profile/roster/invitations/gallery and provider delivery still need authenticated
runtime acceptance; component coverage is not a substitute for that.


## Final refinement installed — version 40

The final signed development APK supersedes checkpoint version 39 above and
includes the compact safety header and two-row calendar toolbar. Package
`app.tesserix.coparenting`, **1.0.0 (40)**, ARM64, 45,411,685 bytes. SHA-256:
`b91b2fd15c15ab78e430f35e4c62c09c1fe623a7508bd44a94a43c51c8be00d2`. Existing upload certificate readback matches; `adb install -r`
passed and device readback confirms version 40. The embedded bundle contains the
verified development host and contains no preview API at 127.0.0.1:8092. Existing
app data was preserved. Package-list readback shows only the normal Co-Parenting
package after uninstalling the temporary review app.

Cold launch and native UI hierarchy confirm Continue with Google, Read Privacy
Notice and Read Terms of Use. [Final installed sign-in](mobile-simplification-2026-12-14/final-installed-sign-in.png).
The app is left running on the owner's Android emulator. Source remains local,
uncommitted in the isolated delivery worktree. No Play-track release, provider
consent, real-family invitation or production deployment occurred in this task.


## Authenticated Victoria testing and setup recovery

The owner selected Australia/Victoria on 14 December 2026. The real signed
Android development app completed separate AU / AU-VIC residence and care
saves, with server readback advancing to Today. No child details, other-parent
identity, shared authority or actual invitation was invented. Chrome first-use
and Google login were completed by the owner; this is hosted authentication,
not the removed synthetic review package.

The first country-selector automation searched for Australia then tapped the
ambiguous text, leaving the country unselected. Native hierarchy showed the
radio option was enabled. Searching AU and selecting Australia completed the
flow. Location controls now display the current country inside the actionable
row, wrap AU states into compact choices and explain the next missing field.
Setup reuses the compact shared Help/Exit actions and retains Sign out.
Focused checks progressed from the recorded failing location/guidance tests to
three passing suites/eight tests.

Authenticated navigation exposed a separate real defect: opening Location and
policies mounted a second observer of setup data. Its background refetch made
the outer gate return a spinner and unmount the navigation stack. The new
regression first failed with Checking required setup replacing family content.
The gate now waits only when required data is absent, retains the current
navigation while revalidating, and still blocks it on a failed check. The
regression explicitly verifies both preservation and failure denial.

`npm --prefix apps/mobile run typecheck`, `npm --prefix apps/mobile run lint`
and the focused setup regression pass. `./scripts/check.sh` passed before and
after the navigation fix, including mobile tests, API race/vet/build/vulnerability
checks, contracts, dependency checks and Expo Doctor. Final gate: 53 mobile
suites / 262 tests passed. No API contract, migration or backend deployment
was needed for this mobile-only fix.

Native checks reached profile (Edit name loaded), Family & invitations (Create
a family available), My records (empty gallery loaded), Calendar (Add event)
and signed-in Today after stop/relaunch. Initial automation incorrectly
expected My gallery instead of My records, and a reversed/formatted location
string; those failures are not product acceptance. The location attempt did
also reveal the navigation-unmount defect described above. Private profile and
Google-account screenshots remain outside tracked evidence.

The event harness initially expected Save event; the actual action is Save
shared event. The corrected save returned to Today, which is the correct
origin for its quick action; the harness had incorrectly expected Calendar.
Readback is checked separately in Calendar without resubmitting the event.
These diagnostic failures are retained in local logs rather than reported as
successful flows.


### Final installed artifact and native acceptance

Signed APK **1.0.0 (42)**, package `app.tesserix.coparenting`, ARM64,
45,412,469 bytes, SHA-256
`a3a82ec88404b32c00459183631ac75aa6381c2a33e916f9b4621c4fefd3d2b2`.
The certificate matches the existing app. Embedded development API and absence
of the old synthetic preview URL were independently checked. `adb install -r`
succeeded and package-manager readback confirms version 42. Source is still
local/uncommitted on `fix/mobile-clarity-20261214`; no new Play publication.
Intermediate version 41 was built before the native navigation defect was fixed;
it was not installed as the final delivery.

The final installed artifact passed the local native harness:

- Authenticated cold launch and persisted Victoria/Australia residence and care
  readback. Location review remained open during revalidation.
- Residence editor retained Australia and checked Victoria; Cancel preserved data.
- Help, Close help, Quick exit and Return recovered to authenticated Today.
- Hosted profile loaded; family invitation entry and empty personal gallery loaded.
- The synthetic event saved earlier through the hosted development API remained
  visible after stop/relaunch and after the version 42 update.
- Calendar connection settings loaded: **Google Calendar is not connected**.
- Returned to Today and left the signed-in app running.

Native harness, redacted receipts and logs remain under the original workspace's
untracked `.local/android-emulator-20261214/`; current view XML may contain private
profile data and must not be published. The final Today screenshot was inspected
and contains no account email, verification code or real child data:
[authenticated Today](mobile-simplification-2026-12-14/victoria-authenticated-today.png).

Remaining acceptance: connect Google with separate calendar consent; confirm one
provider event in Google and Apple Calendar while Common Ground is closed;
exercise actual provider outage/duplicate/revocation behavior, second-parent
invitation receipt/acceptance and physical-phone reminders. The invitation entry
is verified, not invitation delivery. Gallery loading is verified, not a complete
upload/share journey. No iOS simulator was recreated and no physical iOS result
is inferred from Android. MVP1 as a whole remains open.
