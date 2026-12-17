# Event details and travel itinerary — 16 December 2026

Local, synthetic data only. Branch `feat/event-details-20261216`.

## Runtime evidence

- Android emulator: a single-stop overseas trip was entered, reviewed, saved and
  reopened in event details with its ticked checklist steps.
- iPhone simulator: the same saved trip opened in event details, and the new
  event form displayed. No trip was entered on iPhone.

## Not yet accepted

- The multi-stop itinerary is covered by component, domain and disposable
  PostgreSQL tests. It was entered on Android on 17 December, below,
  but not yet on iPhone.
- Outbound access from the hosted Lambda is unverified.
- Event attachments are covered by component tests and disposable PostgreSQL tests
  with a fake object store, and on devices with local storage, below. They have not
  been tried with a real account or against real private storage.
- Migration `0016_event_details.sql` has not been applied to a hosted database.

## Checks run on 17 December 2026

- `./scripts/check.sh` passed contracts, API scopes, Go race tests, vet, build,
  vulnerability scan, typecheck, lint and 404 mobile tests. It then stopped at
  `expo-doctor` because CocoaPods is not installed on this Mac.
- The remaining checks were run separately. They passed except two errors in
  `scripts/test_deploy_development.py`, which also occur on an unmodified `main`
  with this Mac's Python 3.9.
- The full Go integration suite passed with race detection on a new disposable
  PostgreSQL 17.7, after two `internal/database` tests were corrected to expect 17
  migrations instead of 16.
- Word and Excel attachments: 419 mobile tests (iOS preset) and 182 calendar,
  gallery and document tests (Android preset) passed, as did the Go integration
  suite. The content check accepted real `.docx` and `.doc` files made by macOS;
  real Excel files were accepted on Android, below.

## Device run on 17 December 2026

Both phones used a throwaway signed-in copy of the app and API with two synthetic
parents, a disposable PostgreSQL and local file storage. Only sign-in, onboarding,
the HTTPS link rule and cloud storage were replaced. No hosted service was used,
except live place lists.

- Android emulator, new native build: picked real `.docx`, `.doc`, `.xlsx`, `.xls`
  and PDF files in the system picker. A fake `.docx` was refused with a clear message.
- Android: entered, reviewed, saved and reopened a three-stop trip using the country,
  region and city lists. The second parent's API read returned the same trip.
- Android: a test-only viewer received identical bytes with read-only access for all
  four Office types. With no viewer installed, the app says which apps to install.
  Word, Excel and Google apps themselves were not tested. The PDF link reached
  Chrome's first-run screen; the PDF itself was not seen on Android.
- iPhone simulator, second parent: the trip opened with all stops and the checklist,
  and the PDF displayed. **`.docx` and `.xlsx` did not display**: iOS showed "Open in…".
  `.doc` and `.xls` were not opened. No file was added and no trip entered on iPhone.
- Fixed from this run: a newly added stop now scrolls to its first field; a refused
  Office file no longer offers a retry; the missing-viewer message is now an alert
  (its wording and the retry change are covered by component tests only).

### In-app Word and Excel reader, same day

- Android emulator and iPhone simulator, with the same throwaway setup: a real
  `.docx` (heading, lists, table) and a two-sheet `.xlsx` (dates, percentages)
  displayed inside the app. This replaces the failed iPhone result above.
- Android: switching sheets, the back key and the missing-app alert worked.
- iPhone: "Done" worked, and "Open in another app" reached the "Open in…" page.
  Sheet switching was not tried on iPhone.
- Not tested: large real-world files on a phone, large text, screen readers, and
  `.doc`/`.xls` on iPhone.

### Calendar dates everywhere and warning fixes, same day

- Every date is chosen from the shared calendar. iPhone simulator scripts, each on
  a throwaway local API: calendar (event, care request, agreement, reopen),
  documents (signed and care start dates saved exactly, then applied), messages and
  the event picker passed. The event picker script also passed on the Android
  emulator. The documents scripts needed new navigation steps: they still used
  buttons removed since 11 December.
- Not run on a device: itinerary stop dates, special care period dates and the
  reviewer's access expiry. Component tests cover them on both platform presets.
- Android "state update on a component that hasn't mounted yet": caused by Expo
  Router and fixed with a patch; five link launches showed no warning.
- iPhone "Cannot connect to Expo CLI": a development-only warning 60 seconds after
  launch, because the simulator tried IPv6 and Metro listens on IPv4.
  `scripts/dev-mobile.sh` now gives booted simulators the IPv4 address.
- The scripts need the simulator's on-screen keyboard
  (`AutomaticMinimizationEnabled` off in `com.apple.keyboard.preferences`).
