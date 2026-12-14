# Profile safety menu — 15 December 2026

The owner marked the Today Help/Exit icons and requested removal if unnecessary,
or placement inside the profile if needed. Help opens urgent support; Quick exit
hides app content and clears sensitive query state, without promising deletion
of device history. Both functions remain; signed-in screens now expose them at
the top of the existing account/profile menu, removing the separate title icons.
The account icon remains persistent across signed-in Screen pages. This adds a
menu-opening tap to Quick exit, explicitly following the owner's placement choice.
Onboarding and account-free preview retain direct controls because they have no
profile menu. The Support page's existing support entry remains unchanged.

SafetyContext now has a leaf module so AccountMenu can consume it without a
Screen → AccountMenu → Screen import cycle. Screen re-exports the same context
for existing consumers. Help/Exit close the account modal before invoking the
existing root handlers; no authentication, history or retention behavior changes.

Two focused tests failed first: the signed-in header still exposed Help and the
account menu had no safety actions. After implementation, focused Screen,
AccountMenu, GroupsScreen and SetupGate checks passed: 4 suites / 30 tests.
The account menu test checks both callbacks and menu dismissal. The preview test
checks retained direct actions. The group form assertion follows the new header
placement; AccountMenu owns safety behavior coverage rather than a mocked menu.

This increment is delivered together with the previously tested, uncommitted
mobile simplification and Victoria navigation fix. Original workspace changes
remain untouched. Native APK, exact commit, final checks and publication evidence
will be recorded below after execution. iOS simulators remain removed at the
owner's request; Android acceptance does not establish an iOS runtime result.

`./scripts/check.sh` passed before commit: 53 mobile suites / 264 tests,
TypeScript, lint, API checks, dependency/security checks and Expo Doctor.
The changed diff secret scan found zero findings. Full history scan produced
27 findings reviewed as source/artifact/migration hashes, one deliberately
synthetic provider test token and the intentionally public Firebase Android
client key. No server credential or private family payload was found; reports
remain redacted and untracked under `/tmp`. Supplied screenshots were reviewed
for private account/child data before inclusion.


## Signed Android artifact

Built from `add8601f5630de0b386477838198ce1d3462e298` using local EAS
team-testing, Java 17, two Gradle workers and ARM64. Package
`app.tesserix.coparenting`, version **1.0.0 (43)**, 45,412,957 bytes,
SHA-256 `d7578a1536ee6b52948c0d819186fb917caa24bb520f8bcc539b718fd3dbb93e`. `apksigner verify` passed with the existing certificate;
`aapt dump badging` confirmed version, package and architecture. Bundle inspection
confirmed the hosted development API and absence of the synthetic preview URL.
`adb install -r` passed, preserving the signed-in account and event data.

Installed v43 native checks passed: no standalone Help/Quick exit controls on
Today or Calendar, both actions visible without scrolling at the top of the
profile menu, Help opens support after dismissing the account modal, Quick exit
shows the privacy cover after dismissing the account modal, and Return restores
the authenticated session. Existing synthetic event readback selects its original
14 December date; the first harness attempt incorrectly looked on today's
15 December and is recorded as an automation failure, not a lost event.
The new [Today screenshot](profile-safety-menu-2026-12-15/today.png) was inspected
and contains no account email or real child data. Native account-menu screenshots
are not published because they contain the signed-in account email.

Both branch and pull-request hosted Verify runs passed for the source commit,
including isolated SQL integration tests. The first private-repository run was
blocked before execution by account billing; the owner-authorised temporary
public workflow was used only after redacted source/history review. Delivery
must finish by restoring and verifying private visibility. APK release notes
record the exact main merge commit and final run links after execution.
