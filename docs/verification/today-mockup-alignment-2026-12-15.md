# Today prototype alignment — 15 December 2026

Request: align the Today home page with the supplied prototype, MVP 1 scope only.
Sources: `docs/sources/prototype-unpacked.html` and issue #40.
Base commit: `3278c87`; changes were uncommitted when verified.

## Checks run

- Test-first: 7 new or updated tests failed before implementation, then passed.
- `npm run typecheck`: passed. `npm run lint`: 0 errors, 5 warnings, none in the
  changed files.
- Full Jest suite: 60 suites / 297 tests passed.

## Android emulator

AVD `cg_pixel_api35`, debug build with Metro, synthetic auth-off mode and an
isolated loopback API with its own data file.

- [No plan or events](today-mockup-alignment-2026-12-15/today-empty.png)
- [Plan, care request and events](today-mockup-alignment-2026-12-15/today-synthetic.png)
- [Coming up](today-mockup-alignment-2026-12-15/today-coming-up.png)
- More/Fewer actions toggled; an event row opened 21 December in Calendar; the
  attention row opened the pending care request.

## Not verified

iOS, signed-in mode on a device, screen reader and enlarged text. The updated
Maestro Today flow was not run; its earlier "A little clarity for today."
assertion already predates this change and does not match the screen.
