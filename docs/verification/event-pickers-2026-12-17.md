# Event pickers — issue #160 — 17 December 2026

Review found that main `ad9a8a1` still required typed ISO dates, 24-hour clock
strings, raw minute counts and timezone identifiers. No linked implementation
completed issue #160. The change is scoped to ordinary event/travel entry;
care requests and document review retain their existing controls.

## Implemented

- Date picker starts at the selected calendar date, offers month/year browsing,
  real calendar days and explicit confirmation. Return dates before leaving are
  disabled. Moving departure past return explains the adjusted return date.
- All-day toggle, hour/minute clock choices, duration presets and exact
  hour/minute duration selection (1–1440 minutes).
- Searchable platform-independent IANA timezone catalogue, preserving the
  existing applied-plan default and any valid current alias.
- Date-only and wall-clock strings retain the existing API formats. The
  existing family-zone resolver rejects skipped/repeated DST clock times.
- Safety actions, labelled selection states, native Back/Cancel, scrolling
  and existing unknown-command recovery remain intact. No new native module,
  dependency, API/schema or persistent storage was added.

## Automated evidence

Commands ran from the isolated issue worktree, preserving the original
checkout's uncommitted calendar navigation work:

- Red → green: `npm test -- --runTestsByPath src/features/calendar/EventEditor.test.tsx`.
  The missing date control failed first; time/travel controls then failed before
  implementation. The final focused tests cover date selection, time/duration/
  timezone payloads, travel ordering, duration bounds, all-day clearing, picker
  cancellation, DST gaps/folds and existing immutable retry/invitation behaviour.
- `npm test`: 69 suites / 361 tests passed.
- `npm run typecheck`: passed.
- `npm run lint`: no errors; five existing import-order warnings remain in
  DocumentsScreen.test.tsx.
- `python3 -m unittest discover -s scripts -p 'test_*workflow.py'`: seven tests passed.
- `./scripts/check.sh`: passed, including contract/scope checks, Go race tests,
  vet/build/vulnerability checks, mobile checks and delivery-script tests.
- `git diff --check`: passed.

## Native acceptance in progress

`scripts/verify-event-picker-native.py` runs the same Maestro picker journey on
Android/iOS, then requires exactly one matching event from a loopback-only
synthetic API with the exact reviewed date, clock, elapsed duration and timezone.
The journey reopens the saved event through Calendar; mocked UI checks alone do
not establish this acceptance.

Android uses the existing owner emulator; no emulator or app data is erased.
The separate worktree has hard-linked installed dependencies, avoiding a second
dependency download/copy. Its Metro/API use ports 8082/8097 and synthetic mode;
the original checkout/configuration is preserved.

The optional `picker_acceptance` iOS workflow dispatch builds a synthetic
loopback-only app and runs the journey on the GitHub runner's existing iOS
simulator. It has read-only repository permissions and no cloud credentials,
signing authority or store publication step. Normal main builds retain hosted
development configuration. Maestro is pinned by release and SHA-256.

Native results, large-text evidence and merge/issue status will be added after
the real runs finish. No closure or iOS runtime claim is made by this draft.
