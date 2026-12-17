# Calendar month/year navigation — 17 December 2026

The calendar heading opens a month/year picker using the existing theme,
Choice, Button and ModalFrame controls. Year pages cover twelve years at a time
within the existing 1900–2200 route range. Confirm selects the first day of the
chosen month. Cancel/native Back discard changes; reopening starts from the
displayed calendar month. Help/Quick exit remain reachable. No dependency,
native configuration, API, persistence or care-rule changes were made.

## Local checks

From `apps/mobile`:

- Red: `npm test -- --runTestsByPath src/features/calendar/CalendarScreen.test.tsx`
  failed five new cases because the month/year control did not exist; three
  existing cases passed.
- Green: the same focused command passed all nine cases, covering past/future
  jumps, confirmation before queries, Add event's selected date, cancellation,
  native dismissal, year paging and range bounds.
- `npm test`: 69 suites, 359 tests passed.
- `npm run typecheck`: passed.
- `npm run lint`: passed with existing warnings; no errors.
- From repository root, `git diff --check`: passed.

The full API/SQL/cloud/dependency gate was not run for this navigation-only
change. No new dependencies or native modules require a rebuilt binary.

## Android runtime

Used the owner's already-running `Common_Ground_Android`, `emulator-5554`,
Android API 36 arm64, installed development app `app.tesserix.coparenting` with
Metro/Fast Refresh. No new emulator was created for this change; no app/device
data was erased. Existing hosted development authentication and scoped queries
remain in place.

Native taps plus UIAutomator readback verified:

1. Open December 2026's header, choose 2024 and February, confirm. Header and
   selected day become February 2024 and 1 February 2024.
2. Reopen, page years forward, choose 2040 and March, confirm. Header becomes
   March 2040.
3. Choose another month, press Android system Back. Header stays March 2040.
4. Choose another month, press Cancel. Header stays March 2040.
5. Today restores December 2026. Reopen picker and verify Help/Quick exit are
   reachable. Left this picker open for the owner to test.

[Android picker screenshot](calendar-month-picker-2026-12-17/android-picker.png).
No event, care-rule, invitation or provider writes were used for verification.

## Remaining acceptance

iOS runtime was not exercised: no iOS simulator was booted, and the owner asked
to avoid extra emulator disk usage. The shared implementation is present for
both platforms; Android evidence does not establish iOS acceptance. VoiceOver,
TalkBack and enlarged system text have not been manually verified.


## Latest main reconciliation

After synchronizing main 1fcf684, the earlier uncommitted month chooser was
restored without dropping main's newer filter/outage tests. Both platform Jest
presets passed all 12 calendar tests; typecheck passed. A fresh Maestro smoke
on the same signed-in emulator passed Calendar → month/year header → visible
month/year picker → Cancel → Calendar. The replacement Firebase configuration
is installed in place; app data remain intact and device font scale remains 1.0.
This does not add an iOS runtime claim for the month chooser.


## Publication checks — 17 December 2026

The remaining calendar chooser changes were isolated from unrelated My records
and upload-review work. The current focused CalendarScreen suite passed all
12 tests with the iOS preset and all 12 with the Android preset. Typecheck
passed; lint reported only the five existing import-order warnings in
DocumentsScreen.test.tsx. git diff --check and relative-link checks passed.
The Android screenshot was reviewed before publication and contains only the
month/year controls. The required Verify workflow runs the shared gate for
this PR; native builds are manual and do not gate merging. The iOS runtime and
manual accessibility limitations above remain explicit.
