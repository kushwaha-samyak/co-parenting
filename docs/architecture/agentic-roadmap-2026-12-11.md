# Agentic product roadmap — proposed architecture, 11 December 2026

Planning sources: [Common Ground delivery project](https://github.com/orgs/kushwaha-samyak/projects/1) and [quarterly roadmap issue #108](https://github.com/kushwaha-samyak/co-parenting/issues/108). The initial backlog contains 21 epics and 84 child stories. This additive reference preserves existing architecture and original snapshots. It records newly requested scope; it does not establish implemented endpoints, approved processors, deployment or acceptance.

## Quarterly outcomes

| Release | Provisional delivery window | Publishable outcome |
| --- | --- | --- |
| MVP 1 | 1 January–31 March 2027 | Safe identity/family authority, protected messaging, reviewed rules, care coordination and reliable native delivery |
| MVP 2 | 1 April–30 June 2027 | Private document/school intake, opted-in WhatsApp, grounded personal assistant, manual/daily conversation summaries |
| MVP 3 | 1 July–30 September 2027 | Private voice wellbeing support, lawful insights, Advanced health, consented Moments and personal billing |
| MVP 4 | 1 October–31 December 2027 | Explicitly delegated low-risk routines, integration hub, owned internal AI gateway and measured operational readiness |

December 2026 is preparation. Dates are three-calendar-month planning targets, not capacity-backed commitments or permission to bypass release gates. Each quarter reserves refinement, delivery, integration, acceptance and publication time. Team staffing, estimates and some product policies remain undecided. Existing code is reused after comparing current implementation with dated evidence; Backlog does not mean no code exists.

## Proposed journey and ownership

```mermaid
flowchart TD
    App[Authenticated mobile text / voice / manual summary] --> Access[Current account, family, contact policy and consent]
    WA[Official opted-in WhatsApp business channel] --> Ingress[Verified bounded ingestion and provenance]
    School[School email / approved document source] --> Ingress
    Ingress --> Files[Private quarantine and validated source versions]
    Files --> Review[Extraction candidates and user review]
    Review --> Owners[Existing document / message / calendar domain owners]
    Access --> Context[Authorised source retrieval with citations]
    Context --> Router[Internal provider adapter; future owned gateway]
    Router --> Vertex[Vertex primary: eligible model and region]
    Router --> Bedrock[Bedrock failover: eligible model and region]
    Router --> Draft[Editable proposal or source-linked summary]
    Draft --> Confirm[Exact payload and recipient confirmation]
    Confirm --> Owners
    Owners --> DB[Atomic durable effect and command result]
    DB --> Outbox[Existing reference-only outbox / durable delivery]
    Outbox --> Notify[Discreet authorised notification / activity]
    Private[Personal wellbeing voice consent] --> Voice[Private supportive session and optional memory]
    Voice --> Router
    Sched[Opted-in daily summary schedule] --> Access
    Delegation[MVP 4 versioned low-risk delegation] --> Access
```

Identity/family owns verified membership and contact authority. Existing message, document, care/calendar, file and entitlement owners retain their invariants and authoritative writes. AI output, imported content and gateway credentials never grant authority. A future gateway does not become a second writer of family records. Retrieval and final disclosure both recheck scope and current permissions.

The existing AWS development runtime and PostgreSQL/outbox work remain the starting point. Earlier Azure blueprint entries are historical proposals. Vertex is the requested primary model platform; Bedrock is the requested failover. Exact models, capabilities, approved AU regions, processor terms, retention and credentials require decisions and verification before real sensitive data processing. Neither service is assumed to support every chat, speech, extraction or embedding capability in the required region.

## Assistant and integration boundaries

MVP 2 retains the current draft-first rule: requests become reviewable message/event/document-task proposals. Confirmation binds exact payload, recipients, source versions and expiry. Execution rechecks current membership, contact restrictions, consent, entitlement and business state through the domain owner, with stable command identity. Changed context invalidates approval. Prompt injection in documents or messages cannot select recipients, gain permissions or authorise a tool.

Provider routing shares one end-to-end deadline with bounded retry and circuit breaking. Failover is permitted only for eligible transient failures and approved processing routes. A safety refusal, consent failure or geographic restriction never causes a policy bypass. Streaming failure is visibly restarted or fails honestly; tool effects are reconciled separately and never repeated because a model call was retried. No eligible provider means AI unavailable while core coordination remains usable.

WhatsApp means a verified official business-channel integration with explicit opt-in, number ownership and account/family binding. Feasibility work must verify current onboarding, messaging windows/templates, media support, callbacks, cost and processing constraints. The app cannot assume access to arbitrary personal conversations or groups. A lawful manual chat export is a separate import with provenance and consent. Provider status is not interpersonal read surveillance.

Documents submitted through mobile, WhatsApp or approved sources retain original provenance and version. Files remain private during validation/quarantine. Extracted rules, dates and obligations are candidates until reviewed. Submission packets preview exact versions and destination, require confirmation and expose receipt/unknown/failure states; this is not automatic legal filing or a promise of legal sufficiency.

## Conversation summaries and constructive guidance

The explicit additional user request is [dedicated MVP 2 epic #12](https://github.com/kushwaha-samyak/co-parenting/issues/12): manual **Summarise conversation**, opted-in end-of-day digest, constructive handling suggestions, and private history/correction/sharing controls. Summary sections cover key points, decisions, action items and unresolved questions with source-message links. Suggestions stay neutral, distinguish agreement from proposal and avoid diagnosis, inferred intent, blame or parent scoring. Suggested replies remain editable drafts subject to normal checks and confirmation.

Schedules have explicit timezone, cutoff, quiet hours, late-message/version policy and account/scope/date identity. No eligible content means no invented digest. Consent or membership revocation is checked at execution and disclosure. Summaries are personal by default; any supported share/export previews the exact content and recipient and requires deliberate consent. Notifications disclose no private summary text. Source lifecycle changes invalidate derived data according to an approved policy.

## Private voice wellbeing support

The requested psychological agent is planned as clearly identified, non-clinical AI support with calm, responsive voice conversation, interruption, mute/stop and a text alternative. Qualified mental-health and family-violence review must define boundaries, risk-sensitive responses, minors policy and any supported human escalation before pilot exposure. It must not claim diagnosis, treatment, legal advice or a staffed crisis service.

Wellbeing sessions and optional memory belong to the personal account. They are excluded from shared family records, co-parent access, family retrieval and conversation summaries by default. Microphone consent, processing, transcript/audio retention and optional memory are separate explicit decisions. No automatic co-parent or emergency-service contact is implied by a disclosure. Private session content must not leak through logs, analytics, exports to the wrong scope or lock-screen notifications.

## Bounded automation and future platform

MVP 4 proposes a versioned policy extension to the current draft-only rule, not an immediate change. Named low-risk routines require explicit delegation covering trigger, data/tool scope, limits, expiry and revocation. Consequential interpersonal, care/plan, health and legal actions keep their stricter confirmation and authority requirements. Workers reauthorise each step, persist stable execution identity, reconcile partial/unknown effects, and support a personal pause/kill switch. Cancellation distinguishes future work from already committed effects.

The owned gateway begins with internal product consumers after the adapter is proven. A deployment split requires a documented benefit based on measured consumers, isolation, residency, latency and operating cost. External commercial multi-tenant platform access requires a separate readiness/product decision. Gateway capability contracts, model/prompt versions, budget/quota controls and evaluation gates preserve existing domain authority.

## Contracts and acceptance

No candidate endpoint is added to canonical OpenAPI merely for this roadmap. Each implementation story must update the actual contract, domain architecture/atlas and dated acceptance evidence in the same delivery task. The GitHub issues hold detailed scenario criteria, source links, dependencies, quarterly milestone, priority and domain tags. All work starts in Backlog until implementation and evidence are assessed; qualified policy decisions gate affected readiness.

Release evidence must follow screen/channel → authorised API/tool → domain owner → real durable state → reopened result. It includes foreign/revoked access, stale versions, duplicate/concurrent commands, lost responses, provider failure and actual iOS/Android behaviour. Real isolated database/file tests, authorised provider sandbox exercises, measured accuracy/safety/latency/cost thresholds and recovery demonstrations support the claims. Source inspection, generated types, mock results or a successful build alone do not establish publication.

Required decisions include staffing/capacity; family versus generic-group authority; protected contact; plan replacement; data retention/deletion/export; AU-eligible models/processors; extraction/evaluation thresholds; school auto-add; WhatsApp feasibility; private wellbeing safety and escalation; personal trial expiry access; dose identity; Moments withdrawal; low-risk delegation; and external-platform scope.

## Planning publication evidence

Published and read back on 11 December 2026: 21 epics, 84 stories with 336 tailored checklist criteria, one roadmap index, 32 planning labels, four dated milestones and seven project views. All 106 issues are project items; all 84 stories have the correct native parent issue. Remote validation checked tags, milestones, release/type/date/status fields and evidence/source sections. The live browser showed the six status columns and all 84 matching stories; final field completion was checked through GraphQL after the browser inspection.

Commands actually run included `gh project create`, `gh project field-create`, `gh project link`, `gh project edit`, `gh api` REST/GraphQL publication and readback, `python3 /tmp/coparenting-roadmap/build.py`, `python3 /tmp/coparenting-roadmap/publish.py`, `python3 /tmp/coparenting-roadmap/configure_views.py`, `python3 /tmp/coparenting-roadmap/verify.py`, Python source-link/unique-ID/dependency-cycle checks, and `git diff --no-index --check /dev/null docs/architecture/agentic-roadmap-2026-12-11.md`. Planning validation passed. Temporary publishing scripts and machine-readable verification remain under `/tmp/coparenting-roadmap/`; the durable planning content is in GitHub and this note.

No application behaviour changed and application tests, deployment or store publication were not run by this planning task. Existing unrelated work was preserved. Staffing, estimates, policy approvals and product acceptance are future work represented in the backlog; no commit or push was created.
