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
- `npm test`: 69 suites / 362 tests passed, including the keyboard/Back regression.
- `npm run typecheck`: passed.
- `npm run lint`: no errors; five existing import-order warnings remain in
  DocumentsScreen.test.tsx.
- `python3 -m unittest discover -s scripts -p 'test_*workflow.py'`: seven tests passed.
- `./scripts/check.sh`: passed, including contract/scope checks, Go race tests,
  vet/build/vulnerability checks, mobile checks and delivery-script tests.
- `git diff --check`: passed.

## Android and Google Calendar acceptance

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

Android's real Maestro journey passed, including review, save, reopening and
loopback API readback of exactly one matching synthetic event: 24 December 2026,
15:30, 45 minutes, Australia/Brisbane. This preserves the selected wall time and
duration rather than converting through the device timezone.

The native run exposed two test-harness issues: redundant keyboard dismissal
invoked Android Back, and newer Maestro versions prohibit absolute screenshot
paths. The flow now uses explicit Done editing controls, relative screenshot
names and a scoped test-output directory. A separate red/green regression also
fixed the draft handler so Back dismisses a visible keyboard before considering
discard. The keyboard-closed discard confirmation and locked-save protection
remain tested. The same keyboard action is available in timezone search.

At the owner's explicit request, the signed-in development app created a separate
labelled test event for 18 December 2026, 15:30–16:15 Australia/Melbourne, kind
Other, with synthetic notes and no invitation. Native review/save/reopen passed.
The export progressed from pending to Google accepted. The emulator's actual
Google Calendar then independently displayed one matching private event at
15:30–16:15 on that date. Google correctly used the generic title Common Ground
event under the existing privacy setting; private notes were not exported.
An older 09:30 test was distinct from the new 15:30 test. The ChatGPT Calendar
connector used a different account, so it was not used as acceptance evidence.
Provider screenshots remain private/untracked under `/private/tmp/issue160-*`.

Large-text and iOS native results, plus final merge/issue status, will be added
after those runs finish. No iOS runtime claim is made by this increment.


## Hosted iOS test follow-up

Run 49931211156 built, architecture-checked and packaged the x86_64 simulator
app, then failed to locate input-Event title after Add event. Artifact upload
independently failed with ENOTFOUND, so that run did not establish native
acceptance. The test now waits for an enabled Add event and the Event details
screen before scrolling to the field, captures an iOS failure screenshot, and
retries artifact transport once without ignoring the native test result.

The opt-in verified-binary reuse path is for this test-harness correction only.
The known binary's runtime fingerprint matches current tracked mobile inputs,
including sources, assets, configuration, native plugins and dependency lockfile.
Only test/docs/ignore files, the added Android Jest script, and the Android-only
Firebase file are excluded. Runtime or native/build-input changes reject reuse.
The fixed prior run's archive checksum, bundle ID, simulator platform,
architecture and codesign are checked. Binary source commit and test-harness
commit are recorded separately. It has read-only contents/artifact access, no
cloud/store secrets, and is refused outside explicit picker acceptance. This
avoids recompiling an unchanged app while preserving actual save/reopen/readback
acceptance, which is still pending in this increment.


Run 49941871824 verified the matching cached binary and passed form readiness,
title entry and date selection. It then overscrolled the time control between
scrollUntilVisible and tap; the captured iOS hierarchy omitted that now-offscreen
control while the screenshot showed the duration and later fields. The flow
now centers scroll targets and waits for animation completion, matching the
repository's existing native document/message flows. No product typography or
owner device settings changed. Native acceptance remains open until the full
save/reopen/readback finishes.


Run 49945943698 captured a delayed iOS Open in Co-Parenting confirmation over
Calendar. The optional immediate Open tap had run before that OS prompt appeared.
The journey now selects 18 December directly in Calendar, then selects the saved
24 December after returning from the editor. This preserves calendar-default,
picker, save and reopened-result assertions and removes the unrelated external
deep-link handshake. The independent persisted-value readback is unchanged.


Native build push filters now exclude apps/mobile/e2e-only changes, which the
runtime fingerprint already excludes. Shared Verify and explicit native picker
acceptance still exercise test changes. Shipping mobile inputs and native build
workflow changes continue to trigger native builds. This avoids recompiling an
unchanged app on each test-flow correction.


Run 49949585193 stayed in Calendar and opened the event editor. Its capture and
accessibility hierarchy both contained Event details and the unique
input-Event title control, but the heading visibility predicate timed out.
Readiness now waits for the navigation animation and that interactive input
identifier. Date/time/duration, review/save, reopened-result and exact persisted
readback assertions remain unchanged; the static heading was not a data outcome.


Run 49952680707 passed editor readiness, but a redundant centered scroll moved
the already-visible title input behind the fixed header. Its hierarchy placed
the input at y=99–149 while the form viewport began at y=186; the screenshot
showed no keyboard and no Done editing action. The flow now taps the already
visible input directly and requires the entered title before keyboard dismissal.
No application runtime, typography or owner settings changed. Native iOS
save/reopen/readback acceptance remains pending.


Run 49957421079 passed title entry (including the entered-value assertion),
keyboard dismissal and selection of 24 December. It failed the forced-centered,
100%-visibility scroll predicate for Use date. The captured hierarchy and
screenshot contained the enabled action at y=699–749, with a scroll indicator
over its bottom edge. The flow now scrolls slowly only as needed, accepts 60%
visibility (keeping the tap center inside the visible control) and does not
force centering. Exact selected values, review/save, reopened UI and independent
API readback remain mandatory.

The hosted Intel simulator also spends several minutes starting its test driver.
The native subprocess now has a bounded 30-minute budget inside a 35-minute
workflow step so startup does not consume the complete journey's execution time.
This is a synthetic acceptance harness budget, not an application response-time
claim. iOS native completion is still pending.


Run 49961307646 passed title entry, date selection and applying 24 December.
After toggling all-day, its failing accessibility capture still reported the
previous checked state with no time control, while the later screenshot showed
the unchecked control, Event time 09:00 and a restored title keyboard. The next
scroll had raced the modal/React accessibility update.

The journey now waits for the applied date/time/timezone labels after each
modal closes, dismisses a restored keyboard only when Done editing is present,
and waits for the timed control after toggling all-day. Scroll/navigation waits
are bounded at 60 seconds for this hosted driver. Reopened time and duration
are scrolled into view separately and still asserted. Exact independent saved
values remain mandatory. This changes test synchronization, not application
behavior or the owner's fonts. iOS acceptance remains pending, separately from
PR verification and the new manual-only build policy.


Run 49966973594 passed date application, timed-field readiness, hour 15 and
minute 30 selection. Use time remained in its modal: its frame was y=749–798
while the modal viewport ended at y=769, leaving the tap center outside the
scroll area. The required applied 15:30 assertion correctly failed.

Inspection of the pinned Maestro 2.14.0 source found
`visibilityPercentageNormalized = (visibilityPercentage / 100).toDouble()`:
integer division made the prior 60% setting zero, matching the command log.
Its visibility calculation also reported this parent-clipped button as fully
inside the device window. The flow now uses 100% and performs an explicit slow
upward gesture inside the picker body before confirming time, bringing the
end-of-content action above the fixed footer. The applied-time assertion and
independent persisted-value readback remain unchanged.

[Upstream normalization source](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.14.0/maestro-orchestra-models/src/main/java/maestro/orchestra/Commands.kt#L138).
No application/dependency/font change was made. Native iOS acceptance remains
pending and is not a PR gate. The existing verified binary can be used only
with its matching Calendar-feature baseline; a later unrelated My records
feature changed runtime inputs and is not covered by that binary's receipt.
