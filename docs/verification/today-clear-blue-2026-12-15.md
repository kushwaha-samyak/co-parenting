# Today "Clear blue" restyle — 15 December 2026

Base commit: `3278c87`; changes were uncommitted when verified.

## Checks run

- Test-first: 6 new or updated Today tests failed before implementation.
- `npm run typecheck`: passed. `npm run lint`: 0 errors, 5 warnings.
- Full Jest suite: 60 suites / 302 tests passed. Dependency tests: 6 passed.

## Android emulator

AVD `cg_pixel_api35`, debug build with Metro, synthetic auth-off mode and an
isolated loopback API with its own sample data file.

- [Today](today-clear-blue-2026-12-15/today.png) and
  [Coming up](today-clear-blue-2026-12-15/today-coming-up.png) at 1.0 text size
- [Enlarged text, 1.5](today-clear-blue-2026-12-15/today-large-text.png)
- [Care with the viewer](today-clear-blue-2026-12-15/today-with-you.png), captured
  by temporarily viewing Today as the other synthetic parent; code restored after
- Message, Event, Swap and the care-request row opened their screens. More/Fewer
  toggled the remaining actions.

## Not verified

iOS, signed-in mode, a screen reader, the Maestro Today flow and
`./scripts/check.sh`. The development overlay partly covers the tab bar in these
captures; it reports require cycles that this change did not introduce.

Later the same day the trial font was removed and themes were added; see
[the next record](profile-settings-week-plan-2026-12-15.md).
