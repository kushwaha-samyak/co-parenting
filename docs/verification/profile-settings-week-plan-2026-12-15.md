# Profile settings, themes and week plan — 15 December 2026

Base commit: `3278c87`; changes were uncommitted when verified.

## Checks run

- `npm run typecheck`: passed. `npm run lint`: 0 errors, 5 warnings.
- Full Jest suite: 64 suites / 325 tests passed. Dependency tests: 6 passed.

## Android emulator

AVD `cg_pixel_api35`, debug build, synthetic auth-off mode, text size 1.5.

- Local data: [week with no plan](profile-settings-week-plan-2026-12-15/week-no-plan.png),
  [parenting approach](profile-settings-week-plan-2026-12-15/parenting-approach.png),
  [parenting orders](profile-settings-week-plan-2026-12-15/parenting-orders.png)
- Isolated test API: [week with an applied plan](profile-settings-week-plan-2026-12-15/week-test-plan.png)
- [Theme picker](profile-settings-week-plan-2026-12-15/theme-picker.png);
  [Calm green after a process restart](profile-settings-week-plan-2026-12-15/theme-green.png)

## Not verified

iOS, signed-in mode, a real file upload, a screen reader, the changed Maestro
flows and `./scripts/check.sh`. A week containing both parents' days was checked
by component test only, because the supported week-about plan hands over on Monday
in the test data.
