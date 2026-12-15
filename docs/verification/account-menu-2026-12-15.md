# Account menu and Today cleanup — 15 December 2026

Base commit: `3278c87`; changes were uncommitted when verified.

## Checks run

- `npm run typecheck`: passed. `npm run lint`: 0 errors, 5 existing warnings.
- Full Jest suite: 66 suites / 345 tests passed.

## Android emulator

AVD `cg_pixel_api35`, debug build, synthetic auth-off mode. The "…" menu opened
from Today, and Account settings, Contact us, About and Help & support each opened
from it. Page headers showed no Help or Quick exit. Quick exit was at the bottom of the
menu and worked; emergency help opened from Support.

## Not verified

Any iOS runtime, signed-in mode (covered by component tests only), opening a real email app,
the hosted Privacy and Terms links, a screen reader, the changed Maestro flows,
the changed gallery keyboard script and `./scripts/check.sh`.

## Today cleanup

On the same emulator: Today without a plan showed no "Whose week is it?" card,
More actions had no family button, and the renamed Co-parenting tab opened. With
a plan applied, the care card was checked by component tests only.

## Unread messages

Same emulator against a separate temporary API with one synthetic message from
Jordan: Today showed it, opening it showed it above the composer, and Today was
caught up after a restart. Care requests were checked by component tests only.

## iOS

The changes are shared code; only icon sizing, keyboard and tab roles differ by platform. The iOS JavaScript
bundle exported successfully and all 66 suites / 345 tests passed with the
`jest-expo/ios` preset. **No iOS native build or simulator run was done:** this Mac
(macOS 14.5) has no Xcode. iOS acceptance is still outstanding.
