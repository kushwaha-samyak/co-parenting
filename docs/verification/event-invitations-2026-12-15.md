# In-app event invitations — 15 December 2026

Status: owner-approved migration 0015 and API/worker development rollout completed. Android v55 installed, with signed-in live inbox and Google connection verified. Real two-person/provider acceptance remains pending an approved second account.

## Observed results

- Real Android v53 registered an Expo/FCM device after removing the obsolete
  physical-device-only guard (Expo SDK 57 supports Google Play emulators).
- A synthetic timed event produced a real generic Android notification while
  Common Ground was backgrounded and its process killed normally. Tapping the
  notification reopened the persisted event on its authorised calendar date.
  Android force-stop was not used: it blocks FCM until manual launch.
- Prior Google creation/readback with Common Ground stopped is recorded in
  [connection evidence](calendar-connection-2026-12-15.md).
- `python3 .local/android-emulator-20261214/run-invitation-sql.py
  ./internal/calendarlink ./internal/family ./internal/database ./internal/httpapi`
  (private runner in original checkout): all four packages passed `-race` with
  real disposable PostgreSQL 18. The fixture uses localhost:55440 and isolated
  databases; no shared development data is used.
- SQL tests prove no recipient export/timed reminder before acceptance, one export
  and one reminder under concurrent replay, decline with neither effect, first
  calendar connection after acceptance, unchanged legacy attendee behavior,
  restricted-role grants, persisted reopening and remove/rejoin denial.
- Initial full SQL run caught legacy event roundtrip normalization and outdated
  ledger-count expectations; corrected and rerun successfully.
- `npm test -- --silent`: 59 suites / 290 tests passed, including unchanged command
  identity after an unknown acceptance outcome and decline without acceptance.

## Remaining release acceptance

Shared checks and final Android build passed (details below). Obtain named approval for migration
0015 on the verified dedicated development database before rollout. New invitation
UI must follow its API deployment. A second approved test account has not been
provided; no real invitation has been sent. Real recipient acceptance → provider
readback → phone reminder remains unverified. iPhone/Apple Calendar runtime is
unverified; do not recreate the owner's removed iOS simulators. Google sensitive
scope public verification and physical APNs/FCM acceptance remain separate.

Private raw emulator screenshots and timing receipts stay in the original
checkout's excluded `.local/android-emulator-20261214/`; they are not public
release artifacts. No new service, subscription, backup or production change.


## Final local checks and prepared artifacts

- `./scripts/check.sh`: passed, including generated-contract consistency, scope
  manifests, Go race/vet/build/vulnerability checks, mobile audit/dependency
  checks, typecheck, lint, Expo doctor and workflow/delivery checks. Five existing
  import-order warnings remain in `DocumentsScreen.test.tsx`; no lint errors.
- Added inbox retry/empty-state and scoped acceptance-cache tests afterward;
  `npm run typecheck`, `npm run lint`, `npm test -- --silent`: passed, final
  **60 suites / 292 tests**.
- Isolated database verifier regression first failed for disabled invitation
  guard/delivery triggers and missing version UPDATE grant. After hardening
  verification, the complete database integration package passed.
- Isolated worker integration proves an app invitation uses an opted-in device
  without Google, even with timed reminders off, and sends only once when the
  provider outcome is unknown. This proves dispatch/retention, not real delivery.
- `./scripts/build-lambda.sh`: all five Linux ARM64 ZIP artifacts built.
- EAS local `team-testing` Android build: **1.0.0 (55)**, ARM64, signature verified;
  retained archive byte-matches 11 affected runtime source files. Version 54 was
  cancelled before compilation to correct a lint finding; it is not a release.
- APK SHA-256: `42e8803c0615728a48f36ae418b943e66900531d1832b6194efac911949ea7b1`.
  Signing SHA-1 remains `3adaf9964e8cb06538131aece270d11942650e5e`.
  Private prepared artifact: original checkout
  `.local/android-emulator-20261214/common-ground-invitations.apk`.
  At build time it had not been installed against the old live API.
- `git diff --check`: passed. Repository visibility independently read as
  **PRIVATE** and left unchanged. No source commit, push, merge or live mutation
  had been performed at this local-check checkpoint.

## Exact development rollout target (subsequently approved)

Read-only STS discovery verified profile `tesserix-development`, assumed SSO admin
identity in AWS account **737498657979**. Region **ap-south-1**. There is no
Kubernetes context/namespace for these Lambda targets. Dedicated database
`co_parenting`, migrator `co_parenting_migrator`, enforced by migration executable.
The repository release script updates the five existing
`co-parenting-development-{google-signup,migrate,delivery,workflow-start,api}`
functions and verifies artifact hashes and authentication. It invokes migration
before worker/API. Proposed new SQL: **0015_event_invitations.sql** only; all
previous migrations retain canonical checksums. No production or infrastructure
configuration change is proposed. After approval: verify current identity again,
release in order, independently verify live ledger/grants, install v55 preserving
Android login, and exercise native/API/provider flow with an approved second test
account. Broader issue #89 remains open.


## Approved live rollout — 15 December 2026

The owner explicitly approved the named migration, development deployment and
Android installation. Active identity was reverified as the SSO admin in account
737498657979, ap-south-1. The existing repository release script deployed all five
Lambda artifacts in migration → worker → API order. An initial AWS update waiter
failed; read-only status showed the function had completed successfully. A full
ordered retry succeeded without rollback, data deletion or infrastructure change.

Independent checks compared each deployed CodeSha256 with its local ZIP and
confirmed Successful status. The migration log's schema report confirms the exact
16-file ledger checksums, `calendar.event_invitations`, runtime permission and
trigger verification under `co_parenting_migrator`. Hosted unauthenticated session
returned 401 and public JSON health returned 200. Raw allowlisted schema evidence
is retained privately as `.local/android-emulator-20261214/invitation-live-schema.json`.

`adb install -r` installed signed **v55**, preserving login, Google connection and
notification registration data. The long-running emulator initially stayed at
Checking sign-in; restarting the same AVD with `-no-snapshot-load` and its existing
userdata restored the app. No data was wiped and no iOS simulator was recreated.
Live native inbox returned its authorised empty state and Google connection
settings loaded connected. Private screenshots: `v55-inbox.png` and
`v55-connections.png` in the original checkout's excluded native evidence folder.
No real co-parent invitation was sent. Creation/acceptance with an approved second
account and independent recipient provider readback remain required acceptance.

GitHub collaborator `RanjeetSinghKushwaha` was independently found to have Read
only. Following explicit owner approval he was upgraded to Admin, and the final
repository permission was read back as Admin. No invitation message was sent.

History secret scanning found 27 existing candidates (public Firebase client API
configuration and generic verification/test identifiers); no history was rewritten
and repository visibility stayed PRIVATE. A whole-changed-file scan flagged one
existing synthetic integration-test variable; staged-diff scanning is recorded
separately during commit preparation. No actual credential values were printed.
