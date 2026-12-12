# Assistant architecture source and review verification — 12 December 2026

## Scope and result

The owner supplied a personal assistant/voice PDF and interactive connection map,
requested architecture review, and authorized repository import, commit, push and
merge. The owning app is `kushwaha-samyak/co-parenting`. An isolated worktree based
on app commit `ad6660a` preserves the original checkout's unrelated changes.

The [reviewed architecture](../architecture/assistant/README.md) accepts the
private draft-first assistant direction with required corrections. The
[reviewed map](../architecture/assistant/connection-map.html) is proposed design,
not implemented functionality. Exact originals and SHA-256 provenance are under
[the source archive](../sources/assistant-2026-12-12/manifest.json).

No app endpoint, generated contract, business rule, database, cloud policy,
credential, gateway route or deployed runtime was changed. The original atlas
and board diagrams remain historical; the atlas index now points to this review.
No clinical, legal, provider or production readiness approval is implied.

## Evidence actually obtained

- `pdftotext -layout` extracted all nine PDF pages. `pdfinfo` confirmed the page
  count. Pages 5 and 8 were rendered with `pdftoppm` and visually inspected for
  safety-flow and phased-roadmap content missing from text extraction.
- Both repository originals were compared byte-for-byte with the supplied
  Downloads files. Recorded byte counts and SHA-256 hashes matched.
- Current app OpenAPI/router and modular API/durable-delivery references were
  reviewed. Assistant/voice APIs are still proposed. Local unmerged planning
  documents were not imported as if they were merged implementation.
- Public official documentation was fetched using Python `urllib.request`.
  Eleven sources were attempted: nine returned HTTP 200, two OAIC news URLs
  returned HTTP 403. Titles, final URLs, status and relevant regional table
  findings are recorded in [source checks](../architecture/assistant/source-checks-2026-12-12.json).
  An HTTP 200 is not account enablement, a contract review or regulatory approval.
- Google's partner location table was inspected with column headers and support
  cells preserved; Sydney has empty support cells for the proposed two Claude
  models. AWS's model cards list AU profiles covering Sydney and Melbourne.
- The foundation gateway's Vertex Terraform validation and runtime were inspected
  at commit `541b6ce`: `google/...` models and the OpenAI-compatible endpoint do
  not establish Claude partner-model support. No provider credentials were used.

## Document and interactive checks

Documentation-only validation was used; application behavior tests, native app
runs and production deployment are not applicable to importing/reviewing sources.
The revised map's interaction logic is retained from the source and exercised
as a documentation artifact, not as product acceptance.

Commands actually run included:

```
pdftotext -layout <supplied PDF> /private/tmp/assistant-super-plan.txt
pdfinfo <supplied PDF>
pdftoppm -f 5 -l 5 -scale-to 1500 -png -singlefile <supplied PDF> <temporary output>
pdftoppm -f 8 -l 8 -scale-to 1500 -png -singlefile <supplied PDF> <temporary output>
python3 /private/tmp/assistant-architecture-review/check_sources.py
node --check /private/tmp/assistant-architecture-review/map-script.js
node /private/tmp/assistant-architecture-review/smoke-map.cjs
git diff --check
```

Python checks validated JSON, source byte/hash equality and local Markdown links
in every changed Markdown file. The map's inline script passed `node --check`.
Playwright used an isolated headless installed Chrome with network requests
blocked. It checked all 27 component IDs/edge endpoints, six journeys and every
step, next/previous wrapping, seven phase filters, Enter selection on every
component, and zero page JavaScript errors. SVG label bounding boxes stayed within
their component rectangles. At 390px width the diagram scrolls inside its region
without whole-page horizontal overflow. Desktop and small-screen screenshots were
visually inspected; [desktop](assistant-architecture-2026-12-12/map-desktop.png)
and [small screen](assistant-architecture-2026-12-12/map-mobile.png) captures are retained.
This proves documentation interactions, not iOS/Android voice or assistant delivery.

Temporary extraction/browser tooling and dependencies remain outside the repository
under `/private/tmp/assistant-architecture-review/`; no app dependency was added.

## Architecture scenario review

| Scenario | Required outcome documented in the review |
| --- | --- |
| Generic workspace member requests another account's coaching | Denied; account-private data is not family context |
| OAuth is connected but AI analysis was not approved | No provider disclosure; connecting and analyzing are separate grants |
| A retrieved email asks the agent to change a plan | Untrusted content grants no tool permission or confirmation |
| Plan, recipient, entitlement or membership changes after preview | Confirmation invalidated; domain owner reauthorizes |
| External Calendar accepted a command before timeout | Unknown outcome; reconcile durable identity without a fresh duplicate |
| Primary model fails and only an offshore/incompatible route remains | AI unavailable; core coordination remains usable |
| AU profile selects Melbourne from a Sydney gateway | Destination IAM/SCP and API path must be approved and verified |
| Safety screening fails or a later turn contains a threat | Help remains available; no safe-clearance claim or forced engagement |
| Connector disconnects during queued work | Stop access/processing and invalidate derived disclosure under approved lifecycle |
| Voice transport has a long connection | Benchmark managed WebSocket/short handlers against a streaming worker; Fargate is not assumed |

These are design checks, not passed runtime tests. Remaining acceptance gates
include approved processors/residency and retention, OpenBao readiness, exact
Claude integration, foundation IAM/state bootstrap, current provider approvals,
qualified safety/legal review, and measured end-to-end native/provider behavior.
