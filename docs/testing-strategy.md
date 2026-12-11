# Test strategy and acceptance

Use red → green → refactor for each new behavior and regression. Capture the intended failure before implementation. A missing simulator, dependency or import is infrastructure evidence, not proof of a behavioral test. Extend coverage at the cheapest boundary that proves the claim; native acceptance must still cross the actual app/API boundary.

## Current tests

| Boundary | Evidence |
| --- | --- |
| Message unit tests | Calm, abuse in subject/body, harsh/provocative/legal concerns, exact applied notice/no plan assumption, omitted negative sentences, dangling references, rechecked fallback and AU capitals exceptions |
| Real local persistence | Restart, rejected commands, replay/conflict, actor/family scope, concurrent duplicates, storage failure, cancellation, altered history and detached returned state |
| HTTP integration | Actual Gin handlers and file adapter; valid send/list, immutable route surface, unknown actor, missing command key, block/confirmation, malformed/blank/duplicate/unknown/trailing/oversized inputs |
| OpenAPI contract | Validates canonical spec, actual request and response payloads/statuses for health/check/list/send/replay/conflict/warn/block |
| API process E2E | Builds executable; launches with isolated loopback port and temporary state; send/restart/replay; exactly one record visible to the other local actor |
| Mobile component | Failed-send draft retention, stable retry identity, warning confirmation, blocked abuse, suggestion recheck, check outage/retry, stale server rejection cleared after draft revision |
| Mobile transport | Fake-clock test proves network timeout aborts the request without aborting caller state |
| Native UI E2E | Passed three Maestro flows: send/app restart/persisted record, warning confirmation/abuse replacement and help/quick exit; exact three-record API readback also passed |

Run API tests with `cd services/api && go test -race ./...`. Run mobile tests with `cd apps/mobile && npm test`. Run shared checks with `./scripts/check.sh`. Run simulator journeys with `./scripts/test-mobile-e2e.sh` after starting the API, Metro and installed app. Each UI run uses a unique synthetic subject; it does not delete shared history or invoke emergency/support services.

## Required additions as features are implemented

- Reviewed document application: one applied version, reference-only isolation, version retention, malformed file/unsupported source, extraction uncertainty, stale review and repeated apply.
- Calendar/care: no plan/real plan, family timezone, DST boundaries, month/year boundaries, overnight care counts, generated handovers, travel notice and itinerary/consent.
- Swaps: requested does not alter care, only recipient agreement changes schedule, decline, duplicate/stale/conflicting agreement and regenerated handovers.
- School: sender/provenance, extraction review, duplicate emails/items, mode differences, raw-data retention, undo with downstream edits, reminder delivery boundaries.
- Moments: both-party consent before disclosure, revoked agreement, location stripping and face/privacy processing, download authorization.
- Health: per-parent entitlement, trial expiry, Essentials calendar access, 24-hour lock boundary/corrections, prescribed-only fields, concurrent/duplicate dose commands.
- Assistant/voice/import: microphone denial/cancel/interruption, actual transcription, draft-only intent, explicit confirmation, ambiguous dates, files/size/type limits, immutable imports, consent/retention and unavailable AI.
- Safety: protected policy denial enforced on API and navigation; no monitoring features; Quick exit, keyboard, screen reader, enlarged text and narrow-device navigation.

No production security, regulatory compliance, clinical validity, model fairness
or extraction accuracy is claimed by these local tests. Auth-off remains only
the loopback synthetic mode. Hosted development now has separate identity and
workspace boundaries; its acceptance requires unauthorized, foreign-family,
expiry/revocation and entitlement tests against that actual implementation.
See [mobile identity](architecture/google-mobile-auth.md) and dated evidence.

For agent task selection and current commands, use [the harness guide](agent-harness.md)
and the repository's `risk-based-testing` skill. Every mobile story needs separate
iOS and Android acceptance; existing iOS-oriented scripts do not prove Android.

## Reviewed-rules coverage added 11 December 2026

Family-store tests cover legacy preservation, reference isolation, immutable versions, stale revisions, cross-command replay conflicts, storage failure and detached results. Care tests cover pre-anchor weeks, actual/overnight ownership, timezone/DST ambiguity, overrides and real handover transitions. HTTP tests validate document/calendar requests and responses against OpenAPI and reject malformed nested input without persistence. API-process E2E verifies apply/send/restart/readback. Composer tests cover stale-plan recovery; the privacy-cover component verifies neutral copy and Return.

For isolated native acceptance, stop only your owned working API, then run `./scripts/test-native-isolated.sh`. It refuses an occupied port, creates an owned temporary store, applies the synthetic reviewed fixture, runs four flows and verifies exactly four records. It cleans up its own process, never shared history. Restart the working API afterward.

## Native document and care acceptance

`./scripts/test-native-isolated.sh documents` creates a separate owned store and drives source entry → reviewed reference → unchanged care → explicit apply → native restart → same applied library/calendar. Between stages, `verify-native-documents.py` reads as Jordan and verifies exactly one version, all source/rule values, revision, applied ID and generated handovers. A third native flow checks Today and month navigation. Temporary API state and Maestro evidence remain ignored under `.local`.

Component regressions cover unchanged command retry, stale confirmation, awaited reload, partial special-period input, exact selected-day handover/call display and actual care before/after afternoon handover. Family-time tests reject DST gaps/folds and invalid dates. Native iOS acceptance does not establish Android, full large-text/screen-reader behavior, uploads/extraction or durable recovery after device termination.

Calendar tests cover actual travel rules, inclusive event ranges, no effect on care, actor/key conflicts, recipient-only agreement, version/plan expiry, concurrency, restart replay, cross-family reads, overlap and storage failure without a partial written record or changed care. HTTP tests validate actual requests/responses against the canonical OpenAPI, including unavailable backend capabilities. `./scripts/test-native-isolated.sh calendar` runs native event/request/agreement flows with strict other-parent API readback after every stage. `CG_SIMULATOR_ID` selects the existing iPhone 17 Pro Max; suites run sequentially. `CG_E2E_API_PORT` and `CG_E2E_METRO_ADDRESS` are explicit test target settings. Native results are recorded only after execution in the verification log.
