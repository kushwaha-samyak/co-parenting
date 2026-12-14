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
