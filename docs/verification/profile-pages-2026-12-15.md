# Profile pages and interaction review — 15 December 2026

The owner requested a cleaner account menu and each destination, and reported
unresponsive buttons. The supplied account screenshot contains a real email;
it is preserved locally under the snapshots directory and excluded from Git.
No unredacted account screenshots will be published.

## Reproduction and observed behavior

On installed signed v43, Your profile and My family opened from the account
menu. The create-family form opened and cancelled without creating records.
Profile → edit name → open account menu → My records also opened on one tap
with the keyboard active. No general dead-button failure was reproduced.
A specific-button clarification was requested while work continued. The
initial family navigation harness incorrectly expected a back control on a
root tab; it failed there, not on an app button. Native evaluation of the new
build is recorded separately below; mocked navigation is not runtime acceptance.

## Implemented changes

- Compact account sheet with two safety tools sharing one row, quiet Sign out,
  clearer personal-account context and consistent accessible touch targets.
  Opening it dismisses the form keyboard; its scroll view retains action taps.
  Every destination and Sign out has callback/menu-dismissal coverage.
- Profile uses one identity card, optional photo controls and optional technical
  account details. Edits show progress, confirmed success or recovery feedback.
  The shared keyboard-aware FormScroll keeps editing controls usable.
- Location/policy review uses the normal signed-in screen and back control.
  Current declarations appear in separate cards. Full accepted notices are
  optional and Done precedes them; mandatory first-use policy acceptance and
  separate residence/care requirements remain unchanged. Editing can cancel
  back to the review without a save.
- A genuinely empty gallery prioritises Add. Search/filter/sort appear when
  useful; current-account previous results stay visible with an updating notice
  during query changes so controls do not unmount. The account/workspace keyed
  library remounts on scope changes; a regression proves private prior-account
  results are not retained for a new account.
- Support prioritises its working safety action and makes message-check detail
  optional. The nonfunctional future-progress card is removed. Its route is a
  thin feature entry; message-check rules and root safety behavior are unchanged.
- Family and message permissions, membership/consent and provider connection
  requirements are preserved. No invitation or new family authority is inferred.

## Verification

Red tests first reproduced expanded controls/IDs, mandatory inline policy reading,
empty-gallery clutter, and the missing optional support disclosure. Existing
menu destination tests passed before and after; keyboard dismissal failed first
and passed after the explicit interaction improvement. The native keyboard
scenario already worked in v43, so dismissal is not claimed as its proven cause.
The gallery sort regression introduced during cleanup was fixed before delivery.
Focused profile/gallery/menu checks pass, including photo-save progress and
confirmed name/photo feedback. No API/schema or new backend endpoint is changed.
Final shared-gate count, native APK, page/action results and delivery links follow
after execution. iOS runtime remains unverified; no simulator is recreated.

The shared `./scripts/check.sh` gate passed with 54 suites / 276 tests. After
the additional account-switch regression, the full mobile test command passed
**54 suites / 277 tests**, and the focused gallery suite passed 29 tests.
Typecheck/lint, contracts, Go checks, dependency checks and Expo Doctor passed
in the shared gate. The staged diff secret scan found zero findings.

## Parenting-document walkthrough correction

The page walkthrough found the signed-in library still displayed the hardcoded
“Testing as Alex · shared synthetic family” banner. This was a real labeling
defect, not the user's identity. The banner is removed and the title is now
Parenting documents. Its library has the shared header back icon, returning to
its origin or Family for a direct entry; editing/apply review retain their
existing explicit cancel/close paths. Two regressions failed first and passed
afterward. Final shared gate passes **55 suites / 279 tests** plus typecheck,
lint, API/contract/security checks and Expo Doctor.

The native account walkthrough on signed v44 passed profile disclosures, system
photo-picker cancellation, keyboard-active menu navigation, empty-gallery Add,
family create/cancel, and residence/care edit/cancel with Victoria preserved.
The first policy-reader harness searched for Privacy Notice, while the live
policy title is Development Privacy Notice; this is a selector failure and is
not reported as an application failure. Follow-up native results are recorded
in the release evidence after the final document-page bundle rebuild.

## Care-label correction in document review

The deeper care editor and applied-rule summary also had hardcoded Alex/Jordan
labels. A failing regression reproduced these names even when account labels
were supplied. DocumentsScreen now supplies the existing scoped care-parent
labels to its pure editor/review/summary components. Neutral Parent A/Parent B
labels are used if no labels are supplied. Underlying alex/jordan protocol slots,
rule values and apply/confirmation safeguards are unchanged. The focused tests
and final shared gate pass **55 suites / 280 tests**. No additional data-fetching
was added to the pure form components.

Installed v45 passed Parenting documents library naming, edit/discard and return
to its origin, plus profile/location/gallery navigation. A synthetic personal
text file `CommonGround-UI-test-20261215.txt` was selected using Android's real
document picker, uploaded through the development API, returned as ready, and
its Open action rendered the original text through an authorised private lease.
The source file contains no child/family data. No file was shared with a parent,
no real invitation was sent, and no parenting document/care rules were applied.
A final signed build includes the care-label correction; native confirmation
of that changed section and file-download readback follow in release evidence.

An attempted incremental reuse of the generated EAS project failed at signing
configuration because its original ephemeral signing environment was unavailable;
it produced no replacement APK. The successful v45/final builds use the normal
local EAS credential flow. No native generated source was manually maintained,
no secret values were printed or committed, and no new signing key was created.

## Single-parent selection and file roundtrip

Care-parent choices were presented as checkboxes even though exactly one parent
can be selected. This made the selected control appear to ignore attempts to
uncheck it. A failing test now exercises first-week and special-period parent
selection as mutually exclusive radios, and verifies the saved protocol values
remain the correct alex/jordan slots. Labels use neutral phrasing so You does
not produce “You has care”. The final shared gate passes **55 suites / 281
tests**, including unchanged apply/uncertain-save safeguards.

The real native Download action completed in Chrome. The downloaded bytes were
pulled from device Downloads and SHA-256 matched the original uploaded fixture.
Open showed the original private text; Chrome's explicit Close tab control
returned to file details. The initial harness assumed one Android Back event
would close the browser, which was not true for that browser state; no app-button
failure is claimed from that harness assumption. No real personal file was read
or shared. The synthetic uploaded record remains in the development account.

## Reproduced swallowed gallery tap

A real missed-tap case was reproduced on the signed development app: after
typing UI in gallery search with the software keyboard visible, one Photos tap
left Photos unchecked and All checked, while only dismissing the keyboard.
A second tap with the keyboard closed selected Photos and showed the expected
empty filtered result. The outer gallery already retained keyboard taps, but
its nested horizontal filter and sort ScrollViews used the default behavior.
Both now retain handled taps. This is the proven interaction cause for that
case, rather than a general assertion about all reported unresponsive buttons.

`scripts/verify-native-gallery-keyboard.py` reproduces the real interaction on
an explicitly selected owned emulator with an existing clearly named synthetic
fixture. It asserts a visible software keyboard, exactly one filter tap, the
selected radio/result, and filter clearing. It logs no account identifiers and
cleans up its temporary UI XML. It neither sends invitations nor edits/shares/
deletes records. Source syntax and the shared gate passed before packaging;
the unchanged native scenario must pass on the final signed build before merge.

The second-tap baseline correctly changed Photos to checked; its harness then
used a stale empty-state sentence. Native inspection confirmed the actual live
message “Nothing matches. Try a different search or filter.” The committed
regression uses that observed text. This selector correction does not change
application source or weaken the first-tap/keyboard assertions.

The same single-choice semantics now apply to document kind (plan/orders/
mediation), avoiding a checkbox that appeared to ignore unchecking its sole
required value. The radio regression verifies a change to mediation is carried
into the saved reference payload alongside selected care-parent slots. This
changes presentation/interaction, not the allowed document kinds or authority.
The final shared gate remains **55 suites / 281 tests**.

The first fixed-build regression correctly observed Photos selected on its
first tap, then used Android Back to hide the IME. On this API-36 image that
Back action navigated to Today, invalidating the subsequent result assertion.
The harness now submits the single-line search input with Enter instead; the
first-tap assertion remains before keyboard dismissal. This is a test-driver
correction, not a relaxation of the application interaction check.


## Final installed v49 acceptance

Signed **1.0.0 (49)**, ARM64, package `app.tesserix.coparenting`,
45,415,261 bytes, SHA-256 `54f1e69a5f9d076cee1d91bbf4673776294f38491eb1283a04fa22da8278d0c7`.
Built with normal local EAS from `76c1aff26d6a7b231a966622712db101c61b53e2`; certificate matches the
installed test app. `adb install -r` and package-manager readback passed with
existing login/data preserved. Hosted development API and absence of the old
synthetic preview URL were independently verified in the bundle; the private
feedback image is absent. An identical verified copy is in the owner's Downloads.

Final v49 native results:

- Document kind selected as a native radio; switching mediation/plan responds.
- First-week and special-period parent options show scoped account labels,
  render as native radios and keep exactly one selection while switching.
- Synthetic source draft cancelled explicitly; library remains empty, with no
  reference document saved or care arrangement applied.
- Profile Save name confirmed via the live API using the unchanged current name;
  no new personal name/photo was invented or changed.
- `python3 scripts/verify-native-gallery-keyboard.py --serial emulator-5554`
  passed: software keyboard visible, first Photos tap executes, expected live
  empty result appears, Clear restores the persisted fixture, and cold launch
  returns to signed-in Today. Temporary UI XML is cleaned up.
- The private synthetic file's upload/Open/Download/hash evidence from v45 is
  retained above; the final v49 regression reopens that same persisted record.

The remaining account destinations, picker cancellation, family create/cancel,
location/care edit/cancel, accepted policy reading/back, event draft/discard,
calendar month/Today/filter/settings/readback, and support/help/quick-exit paths
passed during the native walkthrough. Final shared checks: 55 suites / 281 tests.
Intermediate v44–v48 builds were iteration artifacts, not public APK releases.

Limits: Sign out callback is regression-tested; this final native run preserves
login. Actual profile-photo replacement, emergency calls, real family/invitation
acceptance, legal care-rule application, Google/Apple provider delivery and
physical-phone push are not claimed from these checks. iOS runtime remains
unverified and no iOS simulator was recreated. This is development acceptance,
not completion of every MVP1 issue or production/legal readiness. Exact main
merge/run links and the uploaded APK checksum are recorded in the release notes.
