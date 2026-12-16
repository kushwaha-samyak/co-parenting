# Event details and travel itinerary — 16 December 2026

Local, synthetic data only. Branch `feat/event-details-20261216`.

## Runtime evidence

- Android emulator: a single-stop overseas trip was entered, reviewed, saved and
  reopened in event details with its ticked checklist steps.
- iPhone simulator: the same saved trip opened in event details, and the new
  event form displayed. No trip was entered on iPhone.

## Not yet accepted

- The multi-stop itinerary is covered by component, domain and disposable
  PostgreSQL tests. Entering one on a device was attempted on Android but not
  completed, because the emulator was in use by someone else.
- Region and city lists were checked through the local API with the real provider,
  not yet on a device. Outbound access from the hosted Lambda is unverified.
- Event attachments are covered by component tests and disposable PostgreSQL tests
  with a fake object store. They need a signed-in account, so they have not been
  opened on a device or against real private storage.
- Migration `0016_event_details.sql` has not been applied to a hosted database.

## Checks run on 17 December 2026

- `./scripts/check.sh` passed contracts, API scopes, Go race tests, vet, build,
  vulnerability scan, typecheck, lint and 404 mobile tests. It then stopped at
  `expo-doctor` because CocoaPods is not installed on this Mac.
- The remaining checks were run separately. They passed except two errors in
  `scripts/test_deploy_development.py`, which also occur on an unmodified `main`
  with this Mac's Python 3.9.
- Disposable PostgreSQL tests were last run on 16 December and passed except two in
  `internal/database`: `TestMigrationsAreRepeatableAndDetectChangedHistory` and
  `TestSchemaVerificationProvesLedgerTablesAndLeastPrivilege`. They have not been
  corrected; they probably still expect 16 migrations instead of 17.
