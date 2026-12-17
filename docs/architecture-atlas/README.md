# Common Ground domain atlas

## Event picker update — 17 December 2026

Page 06's event journey uses date, time, duration and searchable IANA timezone
pickers. Calendar day and applied-plan timezone remain the defaults. Travel
return dates cannot precede departure; date/time wire formats, family scope,
review and command replay remain unchanged. This is navigation/input behaviour,
not new care or consent authority. Historical diagrams are retained. See
[implementation and native evidence](../verification/event-pickers-2026-12-17.md).

## Calendar navigation update — 17 December 2026

Page 06's month/day journey now includes a tappable month/year header. The
mobile picker offers month choices and paged year choices within the existing
1900–2200 date range. Confirming opens the first day of that month; Cancel or
native Back discards the choice. Previous/next month and Today remain available.
This changes navigation only; care rules and authorised event reads remain with
their existing owners. Historical diagrams are unchanged. See the
[navigation verification](../verification/calendar-month-picker-2026-12-17.md)
for platform evidence and limitations.

## Calendar integration review — 13 December 2026

For pages 06, 07, 12 and 13, the [calendar integration review](../architecture/calendar-integrations.md)
records the owner's requirement: one event visible in Google Calendar and Apple
Calendar without duplicates, including while Common Ground is closed. The
proposal uses server Google export and Apple's Google-account display, with
separate app reminders. The same-day [implementation follow-up](../architecture/calendar-delivery.md)
implements creation delivery locally and adds explicit reviewed group-parent
invitations. Provider/native acceptance is recorded separately; no live
Google/Apple or push delivery is claimed. Android emulators are prohibited for this task; native acceptance
gaps are explicit. Historical rendered pages and board content are unchanged.

## Declaration API implementation — 13 December 2026

For pages 03, 12 and 13, the [scoped API specification](../specs/governance-declarations-v1.md)
and [dated evidence](../verification/2026-12-13-governance-api.md) supersede the
planned-only status for private location declarations. The first slice exposes
only caller-private data/setup state; no shared alignment, parent authority or
legal guidance is delivered. Historical rendered diagrams/board state remain
dated and were not republished.

## Native setup increment — 13 December 2026

For pages 03, 12 and 13, the [mobile setup evidence](../verification/mobile-onboarding-2026-12-13.md)
records the shared iOS/Android consumer, policy acknowledgement, mandatory
residence/care declarations and build/deployment identities. Native device runtime
acceptance is deferred by explicit owner instruction; no rendered atlas or board
was republished. This does not establish parent authority or legal compliance.

## Australian governance update — 13 December 2026

For pages 03 (identity/safety), 11 (regional support), 12 (contracts) and 13
(delivery), use the [Australian governance reference](../governance/australia/README.md)
and updated [business contracts](../business-rules.md). Adult residence
country/state and separate family care jurisdiction are mandatory requirements;
jurisdiction is not inferred from one adult's residence or generic workspace
membership. The reference covers all six states/two territories, proposed API
journeys and legal/release gates. Historical diagrams, screenshots and published
board operations remain dated evidence; this documentation task did not redraw
or republish them and does not establish new runtime behaviour.

## Assistant review update — 12 December 2026

Page 10 remains a historical snapshot, including its Azure provider labels. Use the [reviewed assistant architecture](../architecture/assistant/README.md) and [interactive connection map](../architecture/assistant/connection-map.html) for the current proposal and explicit processor/residency gates. The source plan and review do not establish implementation or change domain authority. Original rendered pages and published board content are preserved; no board update was performed in this review.


Architecture snapshot dated 11 December 2026, grounded in the retained v31 blueprint, business rules, source analysis, current Go HTTP/router/store code and OpenAPI. Current means observed source, not tested product acceptance. Planned means a product requirement; proposed means a candidate design or API. Another agent is developing the application concurrently, so check current code before implementation.

The [tldraw board](https://www.tldraw.com/f/w91WH_iNZfN8fC_qBXb5u) contains all fourteen completed pages as editable native shapes. Pages 08–13 were inserted through the native canvas clipboard to avoid the connector’s selected-page limitation. The board metadata confirms content on every page; each of the six final pages contains 21 shapes. See `publication.json` for verified publication status. The original user-supplied screenshots and task workflow are indexed in [the architecture reference](../architecture/README.md).

Open [the local index](index.html) to view all fourteen pages. Each diagram has user journeys, record/API ownership, tools and integration handoffs, rules, recovery paths and development acceptance. The layout follows Helivantha's domain-page pattern with fewer cards.

| Page | Area |
| --- | --- |
| 00 | Start here: domain map |
| 01 | User journeys: first day and daily use |
| 02 | Current local architecture and future Azure blueprint |
| 03 | Family, identity and safety |
| 04 | Communication and immutable message records |
| 05 | Reviewed documents and applied parenting rules |
| 06 | Care calendar, handovers, travel and swaps |
| 07 | School ingestion, reminders and undo |
| 08 | Moments, two-parent consent and file privacy |
| 09 | Health records, prescribed medication and shared dose log |
| 10 | Assistant, voice, imports and conversation insights |
| 11 | Support, progress, personal subscriptions and trial |
| 12 | Current APIs and proposed integration contracts |
| 13 | Tools, operations, delivery order and unresolved decisions |

Edit [atlas.json](atlas.json), then run `python3 docs/architecture-atlas/render.py` from the repository root. It uses Python's standard library and the installed `rsvg-convert` command. `rendered/` contains editable SVGs and high-resolution PNGs. `tldraw-ops.json` retains corresponding native canvas operations and stable page IDs for connector publication; update those operations when content changes. No upload tokens or credentials are retained here.

Documentation-only validation: render every diagram, parse SVG/XML, check referenced source files and inspect representative images. Application tests are outside this change; application code and unrelated changes are untouched.

Native operations are retained as source material. Do not blindly replay creation batches on populated pages: clipboard insertion remaps shape IDs and replaying creates duplicates. Inspect the existing page before updating its shapes.

## Mobile clarity update — 14 December 2026

Pages 01 (daily journeys), 03 (family) and 06 (calendar) have a current local
presentation update described in the [Today/mobile reference](../architecture/today-overview.md#prototype-led-simplification--14-december-2026)
and [dated verification](../verification/mobile-simplification-2026-12-14.md).
The original prototype and rendered atlas pages remain dated design evidence.
This update changes navigation and clarity, not server authorisation or consent.


The authenticated setup journey now preserves navigation during background
verification and still blocks it on a failed check; see the
[14 December 2026 setup revalidation note](../architecture/google-mobile-auth.md#setup-navigation-revalidation--14-december-2026)
and [native Victoria evidence](../verification/mobile-simplification-2026-12-14.md#authenticated-victoria-testing-and-setup-recovery).

The owner moved signed-in Help/Quick exit actions into the persistent profile
menu on 15 December 2026; setup keeps direct controls. The editable atlas and
business rules reflect this decision. Older rendered diagrams remain dated
evidence. See [profile-menu delivery](../verification/profile-safety-menu-2026-12-15.md).

The [15 December account/page review](../verification/profile-pages-2026-12-15.md)
records compact account controls, optional profile/policy details, scoped gallery
refreshes and the feature-owned Support screen. This is a UI/interaction increment;
family authority, provider consent and server ownership remain unchanged.

The [15 December calendar connection evidence](../verification/calendar-connection-2026-12-15.md)
adds actual Google event visibility with the Android app stopped, compact connection
settings and automatic OAuth return. Google branding is verified/published;
sensitive calendar-access review still needs its demo video. This does not establish
Apple client display, physical push or the atlas's broader future sync capabilities.

For pages 06, 12 and 13, the [15 December in-app invitation increment](../architecture/calendar-delivery.md#in-app-acceptance-increment--15-december-2026-development-deployed)
adds recipient decisions before personal export/reminders. It preserves existing
family capability gates and legacy Google attendee behavior. See [dated local
verification](../verification/event-invitations-2026-12-15.md) for release gaps.
