The [private-file sharing contract](private-file-sharing.md) defines owner-private uploads, explicit view-only workspace grants, invitation revocation and ten-minute signed download leases.

The [assistant and private voice architecture review](assistant/README.md) evaluates the supplied 12 December plan against current domain authority, provider residency, consent, command recovery and voice hosting. The [reviewed interactive map](assistant/connection-map.html) is a proposal; original sources are preserved and no AI endpoint or production approval is implied.


# Architecture reference

The [governance declaration API slice](../specs/governance-declarations-v1.md)
implements five protected setup operations under `internal/governance`, with
strict personal/current-membership scope and no legal capability grant. See
[the dated implementation/release evidence](../verification/2026-12-13-governance-api.md).

The [Australian governance reference](../governance/australia/README.md), researched
13 December 2026, is the development entry point for mandatory adult residence
and family care jurisdiction, federal/all-state legal scope, authority/access
review, privacy/records and proposed API contracts. It separates sourced findings,
confirmed requirements, proposed controls and unresolved legal/production gates;
it does not claim those new controls are deployed.

The [workspace/invitation and private-file access increment](workspace-file-access.md) records ownership, explicit grants, revocation, replay and development deployment evidence. See its dated evidence for the later native acceptance.

The [agentic roadmap](agentic-roadmap-2026-12-11.md) retains the 11 December planning proposal. The [messaging integration diagram](messaging-integration-design/README.md) distinguishes existing app foundations from proposed Email/Gmail, SMS, WhatsApp and AI approval boundaries. The [later assistant review](assistant/README.md) records the 12 December design review and unresolved decisions.


The [notification bell](notifications.md) connects the mobile header to the SNS-backed workspace activity feed.

The [calendar integration review](calendar-integrations.md), dated 13 December
2026, proposes one Google-backed export displayed by both Google Calendar and
Apple Calendar while Common Ground is closed, with separate timed app reminders.
The [implementation follow-up](calendar-delivery.md) records the locally implemented
creation, reviewed parent invitation and app-reminder path. Real provider/device
acceptance and deployment remain unverified; Android emulators are prohibited.

The [Today overview](today-overview.md) describes live reminders, attention items, care and first-use setup.

The [repository and modular API decision](repository-layout.md) records the
12 December owner-requested `api/<service-name>` modular monolith and one API
Docker image target. The current Go module remains in `services/api` with Lambda
development delivery until the coordinated move/container increment is verified.
Use [product context](../product-context.md) and the [agent harness](../agent-harness.md)
to select relevant domain references and implementation/testing skills.

Start here when implementing or reviewing a task. The architecture connects user journeys to domain ownership, API contracts, integrations, tools, business rules and recovery paths. The project [AGENTS.md](../../AGENTS.md) requires consulting the relevant references and completing the requested journey end to end.

The [complete fourteen-page atlas](../architecture-atlas/index.html) includes all domains. Its [editable content](../architecture-atlas/atlas.json), [SVG/PNG diagrams](../architecture-atlas/rendered/) and [native tldraw operations](../architecture-atlas/tldraw-ops.json) are retained for maintenance. The [live tldraw board](https://www.tldraw.com/f/w91WH_iNZfN8fC_qBXb5u) is the shared visual workspace; [publication status](../architecture-atlas/publication.json) records verified board coverage.

The current Google mobile sign-in, session, and profile-photo journey is described in [Google mobile identity](google-mobile-auth.md). Apple is deferred.

## Original supplied diagrams

These fourteen images are exact copies of the user's screenshots supplied on 11 December 2026. They preserve the original tldraw diagrams, independently of the generated atlas renderings. Their checksums are in [the snapshot manifest](snapshots/manifest.json).

| Page | Reference | Consult for |
| --- | --- | --- |
| 00 | [Domain map](snapshots/00-domain-map.png) | Product areas, boundaries and dependencies |
| 01 | [User journeys](snapshots/01-user-journeys.png) | Onboarding, everyday tasks and interrupted journeys |
| 02 | [End-to-end architecture](snapshots/02-end-to-end-architecture.png) | Local runtime, hosted blueprint, data and integrations |
| 03 | [Family, identity and safety](snapshots/03-family-identity-safety.png) | Accounts, family authority and protected contact |
| 04 | [Communication and message records](snapshots/04-communication-message-records.png) | Checks, confirmation, immutable send and retry |
| 05 | [Documents and parenting rules](snapshots/05-documents-parenting-rules.png) | Extraction, review, applied version and care generation |
| 06 | [Calendar, handovers and swaps](snapshots/06-calendar-handovers-swaps.png) | Care rules, events and other-parent agreement |
| 07 | [School inbox and reminders](snapshots/07-school-inbox-reminders.png) | Ingestion, candidates, acceptance, deduplication and undo |
| 08 | [Moments and sharing consent](snapshots/08-moments-sharing-consent.png) | Two-parent consent, private media and release controls |
| 09 | [Health and medication records](snapshots/09-health-medication-records.png) | Entitlements, shared doses, immutable history and corrections |
| 10 | [Assistant, voice and insights](snapshots/10-assistant-voice-insights.png) | Reviewable drafts, lawful imports, consent and explicit confirmation |
| 11 | [Support, progress and subscriptions](snapshots/11-support-progress-subscriptions.png) | Regional guidance, personal tiers, trials and verified billing |
| 12 | [API and integration contracts](snapshots/12-api-integration-contracts.png) | Canonical contracts, ownership, authorization and command recovery |
| 13 | [Tools, operations and delivery](snapshots/13-tools-operations-delivery.png) | Tooling, delivery sequence, operational requirements and acceptance |

## How to use the reference

1. Identify the domain and user outcome, then read its journey, rules, owner, API and integration handoffs.
2. Check current [business rules](../business-rules.md), [architecture](../architecture.md), [OpenAPI](../../api/openapi.yaml) and implementation. The diagrams are dated: **current** means observed source at the snapshot, **planned** means a requirement, and **proposed** means a candidate design.
3. Complete the requested screen-to-persisted-outcome slice and relevant failure/recovery paths. Verify actual outcomes with appropriate local checks and runtime evidence; do not infer delivery from diagrams, types or example data.
4. Update the affected editable atlas and contracts when behavior or boundaries change, and record acceptance evidence in [the verification log](../verification.md). Preserve these original snapshots; keep future evidence clearly dated.

This documentation describes the product and design. It does not itself certify production readiness, legal or clinical suitability, deployed integrations or native acceptance.

The [durable delivery reference](durable-workflows.md) records the AWS outbox, queue, workflow and activity boundary introduced on 11 December 2026. Deployment evidence is recorded separately.

Android build and store delivery are tracked in [Google Play delivery](google-play-delivery.md).

[Parent discovery and invitation email](parent-directory-email.md) describes the database directory, explicit invitation acceptance and global SES/Resend delivery adapter.

[Privacy and security boundaries](privacy-security.md) records diagnostic minimization, identity/disclosure controls, mobile storage and unresolved real-data release gates from the 13 December review.
