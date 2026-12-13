# Verification log

## Required mobile setup — 13 December 2026

[Mobile onboarding and policy evidence](verification/mobile-onboarding-2026-12-13.md)
records the shared iOS/Android gate, mandatory country/state declarations,
versioned explicit policy acknowledgement, local checks and exact release/build
links. Emulator/device runtime acceptance is explicitly deferred by the owner.

## Governance declaration API — 13 December 2026

[Implementation and development release evidence](verification/2026-12-13-governance-api.md)
records five protected APIs, the reusable scope/specification structure, local and
main CI checks, approved migration 0011, 5/5 artifact matches, live ledger/grants
and authentication rejection probes. It preserves the development-concurrency
probe failure and distinguishes signed-in/native runtime acceptance still pending.

## Australian governance research — 13 December 2026

[Research and documentation evidence](verification/2026-12-13-australian-governance.md)
records the federal/all-six-state/two-territory reference, 55 source entries,
88 retrieval records, mandatory personal/family location requirements, proposed
API/authority journeys, structural checks and explicit legal/implementation gaps.
This is documentation acceptance, not legal approval or delivered API behaviour.

## MVP 1 AWS audit — 12 December 2026

[Delivery audit](verification/mvp1-aws-delivery-2026-12-12.md) records 31 deployed-contract operations, four additional local operations, 90 passing protected-operation auth checks and the corrected health redirect finding, live schema metadata, the verified AWS signup hardening release and remaining full-goal gaps. Real native sign-out/cold restart/Google relogin passed on iOS and Android; SQL integration and concurrent subject-isolation acceptance passed. This does not mark the full MVP complete.


## Increment 1: source and design

Local Markdown link validation passed. Both source prototype files hashed identically. Blueprint and decoded component behavior inspected. Commit `96fa9d3` pushed to main.

## Increment 2: deterministic message-check API

TDD red/green cycles observed for calm messages; abuse in subject/body; non-blocking harsh/provocative/legal warnings; exact reviewed notice with no invented plan; dropped negative sentences and safe/dangling-reference fallback; capitals with AU abbreviation exceptions; malformed, duplicate, unknown, blank and oversized JSON.

Commands passed: `go test -race ./...`, `go vet ./...`, `go build ./...` in services/api. Live `go run ./cmd/api` with GET /healthz returned ok; POST /api/v1/message-checks returned harsh/confirmation-required, preserved the school-hat request and reported the omitted insult.

This increment is a deterministic local preview, not a validated semantic safety classifier. No claim of exhaustive abuse detection, legal interpretation, production authentication or human appeals. Message sending/persistence and mobile acceptance are subsequent increments. API binds only 127.0.0.1:8080 and does not log message payloads. Public contract currently accepts subject/body only; clients cannot submit their own plan rules as authority.

## Increment 3: OpenAPI and durable local messaging

`api/openapi.yaml` is the canonical wire schema. Pinned oapi-codegen 2.5.1 generates Go contracts; openapi-typescript 7.13.0 generates mobile wire types. Regenerate with `scripts/generate-contracts.sh`. HTTP request/response tests load and validate the specification and exercise real handlers with a temporary real store.

TDD failures observed before implementation: missing store; missing confirmation/block errors; missing replay conflict; changed stored text accepted; returned check slices mutated history; missing HTTP persistence endpoints; process E2E returned 404 before isolated startup/data flags were implemented. Each was corrected and rerun successfully.

Coverage includes restart persistence, family scope, warning confirmation, blocked sends, actor-scoped command keys, payload conflicts, concurrent duplicate commands, canceled requests, storage failure without publishing memory state, detached result snapshots and hash-chain verification on reopen. API-process E2E builds and launches the binary on an isolated loopback port, sends, restarts, retries, verifies exactly one record and checks conflict/block responses.

Passed: `go test -race ./...`, `go vet ./...`, `go build ./...` before final increment commit; `go test ./e2e` independently passed. Local JSON is single-process, synthetic-data storage, not production encrypted storage or an immutable legal archive. Hashes lack an external trust anchor and do not prevent an attacker rewriting the entire file. Atomic replacement covers process restart, not a claimed guarantee against every power-loss/filesystem failure.

User explicitly disabled authentication for local testing. X-Local-Parent chooses Alex/Jordan and grants no verified identity. API enforces loopback binding; use synthetic data only. Production identity and tenancy remain pending.

Xcode 26.6 and iOS 26.5 runtime installed. Created iPhone 17 Pro Max simulator DBB452DC-726A-478E-9992-B9B80E774381. First-boot migration and native build are in progress; this is not native acceptance yet.

## Native messaging foundation (runtime acceptance in progress)

Passed component tests: failed-send input retention and stable command retry; warned original text requires confirmation; abuse disables send and suggested replacement is rechecked; check outage preserves input with retry. A separate TDD red/green cycle found and fixed missing read/check timeouts; all mobile requests now time out after ten seconds.

Passed commands: `npm run typecheck`, `npm run lint`, `npm test`, `npx expo-doctor` (21/21), and `npx expo export --platform ios --output-dir .expo/verification-export`. The full native `expo run:ios --device DBB452DC-726A-478E-9992-B9B80E774381 --no-bundler` build succeeded with zero errors and one duplicate-library linker warning. Template Icon Composer rendering stalled; app.json now uses a standard PNG icon and native code was regenerated through Expo.

Simulator execution is NOT accepted yet. First boot was waiting in CoreLocation migration; process sampling showed a synchronous XPC wait. A graceful simulator restart was attempted without erasing data. App installation completed, but opening its development URL timed out while the simulator remained on Apple's boot screen. The boot-status handle is still being observed. Maestro CLI 2.13.0 installed from mobile-dev-inc's Homebrew tap; native E2E source and script exist but have not passed yet.

Calendar/Family/Support overview screens clearly identify remaining workflows as in development. The app has a working messaging implementation and safety shell; this is not the full prototype yet. Android, full accessibility, keyboard and device runtime acceptance remain pending.

Dependency audit observed 30 findings (27 moderate, 3 high) in SDK/test transitive packages. Automatic suggestions include incompatible SDK downgrades/major upgrades; no forced version changes were applied. This remains unresolved and must be assessed before release, without claiming Expo Doctor is a vulnerability audit.

### Observed native runtime

After the graceful restart, the simulator completed migration and boot-status returned terminal success. The app launched with the localhost development URL and rendered all five navigation tabs. Through native UI controls, entered “Local simulator check” / “Could you pack the school hat please?”, observed “Calm and clear”, tapped Send, and observed cleared fields, “Message sent”, and the immutable Alex record with the exact saved subject/body. This verifies one real native UI → Go API → local persistence/readback journey; broader E2E is still running.

Visual review found the Today link rendered as plain text and tabs using default generic icons. Replaced the primary link with the shared native Button and supplied distinct Expo Symbols; lint/typecheck/component suites passed again. Shared `scripts/check.sh` validates contract drift, Go formatting/tests/vet/build, mobile typecheck/lint/tests and Expo Doctor. Formatting check found one HTTP test file and it was gofmt-corrected.

### Final native test acceptance for this increment

`./scripts/test-mobile-e2e.sh` passed all three flows on iPhone 17 Pro Max / iOS 26.5 in 2m 28s: send and native restart persistence; explicit warning choice plus blocked-abuse replacement/recheck; help and Quick exit. The subsequent real API readback, as Jordan, verified exactly three uniquely labelled Alex records, exact calm/original wording, the warning result, a clean replacement and no abusive send. Script exit status was 0. Report: `.local/maestro/results.xml`; detailed artifacts remain ignored under `.local/maestro/.maestro/tests/2026-12-11_113330/`.

Earlier UI-only passes were rejected when exact API readback found a blank-subject replacement. Input-value assertions, isolated native scenarios, keyboard/scroll stabilization and state-aware taps corrected the harness; the final three-record postcondition was preserved. Component coverage separately confirms that using a suggestion retains the subject. Tests deny optional device permissions, never call support services, and generate lowercase unique fixture labels to avoid incidental capitals warnings.

Another observed red/green component cycle corrected stale rejection text after draft revision. Current mobile suites: six passing tests across composer and transport. `./scripts/check.sh` passed contract drift, Go format/race/vet/build, mobile typecheck/lint/tests and Expo Doctor 21/21. Additional API-process coverage proves that the executable refuses a non-loopback listener; `go test -race ./e2e` passed after adding it. Markdown links, shell syntax and ignore-path checks passed.

This acceptance covers native messaging and the safety shell. It does not establish the remaining prototype workflows, Android acceptance, full screen-reader/large-text behavior, production identity or external release gates.

## Reviewed rules and care API — 11 December 2026

The family aggregate now atomically owns message records, reviewed document versions, the applied reference, revision and command replay. Existing message-array state remains readable; migration tests preserve original IDs/hashes. Reference-only saves do not change care. Applying a confirmed version is revision-checked and replayable across restart. Checks use applied terms; a new send checked against an old version returns `stale_plan`, preserving the mobile draft for fresh review.

Care projection covers week-about ownership, overnight totals, handovers, calls and reviewed override intervals in the family IANA timezone. DST gaps/repeated times and overlapping overrides are rejected. Document input is parent-reviewed structured text, not OCR or AI extraction. Native document/calendar forms, ordinary events and swaps remain pending.

TDD observed failing coverage for document persistence/apply, calendar boundaries and plan-aware suggestions. A suggestion that still violated notice rules was corrected. A mobile regression proves 48-hour to 72-hour stale-plan recheck and fresh confirmation. Canonical OpenAPI 0.2.0 validates incoming JSON, including nested unknown/duplicate keys, required fields, types and limits. Generated Go/TypeScript contracts and embedded schema are drift-checked.

`./scripts/check.sh` passed after the privacy-cover change: contract drift, Go formatting/race tests/vet/build, mobile typecheck/lint, eight tests across three suites, Expo Doctor 21/21. API-process tests cover document reference/apply, send/restart/calendar/replay against an isolated real store.

Before the visual cover change, `./scripts/test-native-isolated.sh` passed four native flows in 3m03s plus exact four-record API readback: send/restart, warning/abuse replacement, help/exit/return, and an applied 72-hour plan warning with its document ID. Evidence remains in ignored `.local/native-e2e.4R2spp/` and `.local/maestro/`. Working local data was preserved separately; the test plan was not applied to it.

The privacy cover now follows the source Notes/No notes yet/Return layout without app branding. Android and full assistive-technology acceptance remain unverified. The complete prototype remains in development.

After reload, the focused native safety flow passed in 22 seconds: `maestro test --udid DBB452DC-726A-478E-9992-B9B80E774381 --debug-output .local/maestro-cover --format junit --output .local/maestro-cover/results.xml apps/mobile/e2e/safety.yaml` with Xcode/Java17 environment variables. Manual simulator inspection confirmed the new Notes cover and Return to Today with 11 working-store messages. The app was left on Today. The additive [architecture snapshot](architecture-status-2026-12-11.md) reconciles affected atlas domains while preserving concurrent atlas work.

## Native reviewed documents, care calendar and Today — 11 December 2026

TDD observed missing-editor/apply/calendar/Today modules before implementation. Behavioral regression failures then exposed confirmations surviving a revision change, closing a stale review before reload completed, and an incomplete special-period timestamp crashing the form. All were corrected without weakening their assertions. Family-time tests cover date-specific Melbourne offsets, DST gaps/folds and invalid dates/times.

`./scripts/test-native-isolated.sh documents` passed source entry/reference and apply/restart flows against an owned real API/file store. Between stages, strict Jordan API readback proved exactly one document, exact source/rule values, revision 1 with no applied care, then revision 2 with the same applied ID and four December handovers. Evidence: `.local/native-e2e.4Q6eX8/`, `.local/maestro-documents-reference/`, `.local/maestro-documents-apply/`. No working plan was replaced by this fixture. Earlier harness failures (missing Metro, unreliable keyboard dismissal and a tab tap without navigation) were retained; the harness now uses explicit Done editing and state-aware tab taps.

A separate `maestro test ... apps/mobile/e2e/documents/read-care.yaml` run passed Today current-care display, Calendar navigation, next month and Go to today against that same owned persisted test state. This read-only follow-up used the verified API binary from the isolated run. The normal working store was restored afterward.

After the final mobile fixes, `npm run typecheck`, `npm run lint`, `npm test` (25 tests across 9 suites) and `npx expo-doctor` (21/21) passed. `./scripts/check-contracts.sh`, shell syntax, Python compilation and diff whitespace checks passed. Earlier in this increment `./scripts/check.sh` passed against the committed API implementation. A later full check stopped at formatting in concurrently edited backend/database files, which are outside this mobile increment and have been preserved. Native acceptance here uses the committed JSON API behavior, not the concurrent unfinished database adapter.

The focused dated architecture snapshot includes updated editable pages and five SVG/PNG diagrams; all SVGs parsed successfully. The complete prototype remains unfinished: file uploads/extraction, richer patterns, events/swaps, School, Moments, health, assistant/analysis and advanced Support remain open. Pending draft/command persistence after native process termination, Android and full accessibility acceptance also remain open.

Final native regression: `./scripts/test-mobile-e2e.sh` passed 3/3 flows in 2m34s, followed by exact three-record API readback and no abusive send. The working synthetic store now contains 14 messages. After sharing the family-clock helper between Today and Calendar, final mobile typecheck/lint/25 tests/Expo Doctor passed, and manual simulator checks verified December → January → Go to today with no applied plan. A year-boundary test proves Melbourne and Los Angeles resolve the same instant to their respective family dates. Original working documents remained empty.

The exact proposed mobile commit was exported from a separate Git index to ignored .local/verify-mobile-increment.7y2iw4qg, excluding concurrent authentication/database changes. Running ./scripts/check.sh in that export passed contract drift, Go format/race tests/vet/build, mobile typecheck/lint, 25 tests across nine suites and Expo Doctor 21/21. Dependency installation and generated route types were reused through symlinks; source and committed dependency manifests came from the isolated proposed tree. This validates the mobile increment against the committed API, without claiming acceptance of concurrent unfinished changes.

## Native shared events and recipient-agreed care — 11 December 2026

See [the dated acceptance record](verification/calendar-2026-12-11.md) for canonical contracts, local persistence, process restart/replay, storage failure and four passing native flows with strict other-parent API readback. Calendar source is integrated; hosted persistence and the remaining full-prototype journeys are open.

## PostgreSQL calendar and automatic development delivery

See [the dated SQL acceptance record](verification/sql-development-2026-12-11.md) for runtime-role tests, forward migration, schema verification and workflow evidence.

## API hardening and read paths — 12 December 2026

[Verification](verification/api-hardening-2026-12-12.md) records the 400/413 error mapping, fail-closed hosted router, request IDs, lock-free Postgres reads, userInfo caching and the migration-number guard.
## 2026-12-12 — deployed profile name and stable user ID

[Release evidence](verification/profile-name-aws-2026-12-12.md) binds the approved `b2b16f2` source to five exact Lambda artifacts, eleven live migration checksums/permissions and 111 probes across 37 operations. Both iOS and Android passed keyboard-open name save, cold persistence and real Google re-login with stable IDs; original names restored. The hosted Android APK also passed an in-place update and account/name/ID readback. Slack destination is identified but runtime delivery is blocked on a channel-installed credential. Native file-sharing results and remaining gaps are recorded in the dated release evidence; this does not complete every MVP1 story.
