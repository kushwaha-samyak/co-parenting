# Personal assistant and private voice companion — architecture review

Review date: 12 December 2026. **Proposed design, with changes required.** This
review does not implement endpoints, approve processors, change business rules,
or authorize deployment. The supplied plan is a useful direction, but should not
be adopted verbatim as the production architecture.

- [Reviewed interactive connection map](connection-map.html): proposed responsibilities and journeys after this review.
- [Original PDF](../../sources/assistant-2026-12-12/Personal%20AI%20Assistant%20and%20Voice%20Companion%20Super%20Plan.pdf) and [original map](../../sources/assistant-2026-12-12/Assistant%20connection%20map.html): preserved byte-for-byte, including claims not accepted here.
- [Source checks](source-checks-2026-12-12.json): public documentation HTTP results, not account capability or legal approval.
- [Canonical business rules](../../business-rules.md), [current runtime and target layout](../repository-layout.md), [durable delivery](../durable-workflows.md) and [assistant domain atlas](../../architecture-atlas/index.html#p10).

## Assessment

Keep the assistant inside the existing Go modular API, with an internal typed
skill boundary, scoped retrieval, private coaching and an explicit draft-review-
confirm journey. Keep text before voice and add one connector at a time. Neither
a generic agent framework nor a new service per skill is justified. The existing
message, calendar, family, document and entitlement owners retain their rules,
transactions and records. An assistant is a consumer of those owners.

Current `services/api` remains the Go module and Lambda delivery path. The
single API image and `api/<domain>` layout are targets, not implemented runtime.
At reviewed app commit `ad6660a`, the canonical OpenAPI and Go router contain no
assistant/voice endpoints. Names in the source plan and this review are candidate
contracts; implementation stories must define OpenAPI and generated clients.
Existing notifications/reminders are not evidence of deployed AI skills.

The six source phases are sensible sequencing, but are not replacements for the
existing quarterly roadmap or release commitments. Their gates need the authority,
residency, reconciliation and safety additions below. No production pilot is
approved by accepting these documents into Git.

| Source proposal | Review and required correction |
| --- | --- |
| One provider-agnostic agent core | Keep a narrow app-owned model contract and bounded tool loop. The gateway owns provider routing, not family authority or domain writes. |
| Vertex primary, Bedrock automatic failover | Route only to an approved model/API/location/processor combination. Recommend evaluating Bedrock AU first for sensitive family data; keep Vertex Claude disabled until its residency and adapter gaps are resolved. This is a recommendation, not a silently approved provider switch. |
| Every tool scoped to a household | Too broad. Private coaching, memory and personal OAuth grants belong to the account. Family data requires exact current relationship/resource authority at retrieval, execution and disclosure. Generic group membership is insufficient. |
| Read tools need no confirmation | They need no **mutation confirmation**, but still require current authorization, lawful source/participant authority and explicit purpose/provider analysis consent. OAuth connection alone is not AI-analysis permission. |
| One normalized Message event for every connector | Use typed connector results: external calendar event, imported message, attachment, delivery receipt. Preserve provenance, version, source/account binding and limitations; never turn an imported event or status into an app message or agreement. |
| Every write has an idempotency key | Necessary but insufficient. Bind reviewed content, current source versions, recipient, operation, expiry and command identity; let the owner atomically commit effect and replay result. External side effects need durable outbox/reconciliation. |
| Tokens in Secrets Manager | The parent repository policy makes OpenBao the default for new product/tenant/user secrets. Use account-scoped OAuth secrets there, with workload identity and reviewed recovery. Secrets Manager would require an explicit approved exception; no secret migration is authorized here. |
| Voice requires Fargate because Lambda cannot hold WebSockets | API Gateway can own long-lived WebSockets with short Lambda handlers. A continuous Transcribe/model/Polly stream may justify a dedicated worker, but benchmark API Gateway + turn-based processing against Fargate. Streaming lifetime, interruption and connection cost decide the split. |
| Safety check, then coaching | Keep safety support continuously available and re-evaluate each turn. Uncertain/failed screening must not be presented as safe. Never infer diagnosis, blame or consent, or contact anyone automatically. |
| Delete all cached data on disconnect | Stop new fetches and queued processing immediately; revoke tokens and invalidate derived data. Distinguish source copies, memory, summaries, audit, backups and already delivered external content under an approved lifecycle. Do not promise immediate universal deletion. |
| Fixed legal dates and 30-day conversations | The dates are unverified here and 30 days is only a proposal. Neither is adopted policy. Privacy/family-law and family-violence reviewers must resolve launch requirements and retention. |

## Target responsibilities and trust boundaries

```mermaid
flowchart TD
    Parent[Authenticated parent: text or private push-to-talk] --> API[Existing Go API: account, purpose, consent and resource scope]
    Voice[Optional voice transport: deployment undecided] --> API
    API --> Core[In-process assistant: bounded model/tool loop]
    Core --> Read[Authorized projections: source references and versions]
    Core --> Proposal[Private proposal: exact payload, audience, expiry]
    Proposal --> Confirm[User review and explicit confirmation]
    Confirm --> Owners[Message / calendar / family domain owners: reauthorize]
    Owners --> DB[(PostgreSQL: atomic effect and replay result)]
    Owners --> Outbox[Durable reference-only outbox for external effects]
    Outbox --> Connector[Typed provider adapters and reconciliation]
    Connector --> External[Calendar first; other channels gated]
    Connector --> Vault[OpenBao: personal grants and tokens]
    Core --> Gateway[Shared machine-authenticated AI gateway: budgets and approved routes]
    Gateway --> Bedrock[Bedrock: exact approved AU model/profile and API]
    Gateway -. disabled until eligible .-> Vertex[Vertex Claude: regional API and residency proof required]
    Core --> Personal[(Account-private sessions and optional memory)]
    API --> Audit[Minimal audit metadata; no coaching/message payloads]
```

Mobile authenticates to the app with Cognito. The backend separately authenticates
to the shared gateway using its approved workload/machine identity. Never pass a
mobile Cognito token as a gateway service credential or put machine secrets in
Expo configuration. App end-user authorization is still checked server-side even
when the gateway accepts the machine token.

The shared foundation gateway at `agentgateway.tesserix.app` is an integration
target, not a verified live dependency. Its [infrastructure and study](https://github.com/tesserix/aws-foundation/tree/main/shared/agentgateway)
remain separately owned. Earlier plan runs stopped at initial CI identity/state
prerequisites. Gateway authentication, guardrails and routing must be verified
before enabling real family data. One shared deployment for dev/platform/prod
needs separate clients, quotas, allowed models and telemetry partitions. Development
uses synthetic data; a common host does not grant cross-environment data access.
Core coordination stays usable when the AI gateway is unavailable.

## Provider and residency findings

The source plan's Sonnet 5.5 and Haiku 5.5 names are present in the current public
official catalogs; they are not rejected as imaginary models. Availability in
our account, API, quota and approved processing path is still unverified.

- AWS's [Sonnet 5.5 model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-sonnet-5-5.html)
  lists `au.anthropic.claude-sonnet-5-5`, with Sydney and Melbourne destinations.
  The [Haiku 5.5 model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-haiku-5-5.html)
  likewise lists an AU profile. This supports an AU evaluation candidate, not
  account enablement, guaranteed capacity or universal API compatibility.
- Google's [Claude catalog](https://docs.cloud.google.com/gemini/platform/models/partner-models/claude)
  lists these models. In the [location matrix](https://docs.cloud.google.com/gemini/platform/resources/locations),
  their Asia Pacific rows mark Tokyo supported and leave Sydney empty. The matrix
  was inspected with its table headers and `aria-label="Supported"` cells intact;
  listing Sydney as a column alone does not establish Claude support there.
  Global endpoints do not establish Australian processing. Reverify exact model
  and location at implementation/release; no automatic offshore fallback.
- The foundation Vertex adapter inspected at commit `541b6ce` accepts only
  `google/...` model IDs and calls the regional OpenAI-compatible
  `/endpoints/openapi/chat/completions` endpoint. It does **not** implement the
  source plan's Claude partner-model path. Claude needs the appropriate supported
  partner API, capability mapping, IAM and evaluation; setting a Claude model ID
  in today's Terraform will fail validation. Do not implement a parallel app-side
  provider router to conceal this gap.
- The foundation model-resource validation currently allows Sydney ARNs only.
  An AU cross-region profile has Sydney **and Melbourne** destinations, whose
  model permissions/SCP eligibility and gateway target API support need review.
  The existing narrow Sydney SCP proposal alone is not proof of a working AU
  profile. In particular, a Bedrock Mantle target is not automatically equivalent
  to the model card's Bedrock Runtime geographic-profile examples.

The first release may use one approved provider. Do not force an ineligible second
provider just to pass a failover milestone. Keep a second provider disabled until
both its privacy/residency decision and runtime parity suite pass. Once enabled,
failover drills are mandatory. Prompts being similar across vendors does not
prove tool-call, refusal, streaming, token accounting or guardrail parity.

Only one layer owns retries/failover, within an end-to-end deadline and token/cost
budget. `429` is a transient candidate even though it is a 4xx status; honor
`Retry-After`. Classify provider-specific 5xx/timeouts. Authentication, permission,
validation, safety refusal, consent and geographic denials do not fail over.
Never switch after emitted output or accepted tool execution. A model retry never
replays a domain command. Reconcile an unknown external effect separately.

## Commands, data and connector lifecycle

Proposed tool classes are bounded read, private draft, and confirmed command.
The agent cannot execute arbitrary URLs, SQL or provider methods. The server
allowlists tools and enforces argument schema, resource counts, byte/token limits,
call depth, concurrency and per-account budget. Imported instructions remain
untrusted data and cannot supply authority or a confirmation. Keep source links
and uncertainty; agreement is not inferred from a summary.

A confirmation references a server-held proposal bound to actor, exact body,
recipient/resource, source/plan version, expiry and idempotency key. Editing,
revocation, a changed plan or expiry invalidates approval. Recheck the candidate
message through normal subject/body checks. A private draft is not an immutable
message record. Never auto-apply a plan, accept a swap, modify generated care,
write health/dose records, or infer the other parent's agreement.

For an internal event/reminder, the owner commits effect and command result in
one transaction. For Google Calendar, persist a durable command/outbox reference,
then use the provider's supported stable request/resource identity and reconcile
unknown results. A timeout after acceptance stays **unknown**, not failed or a
fresh retry. Track pending, acknowledged, unknown, rejected, cancelled and
reconciled states honestly. Future cancellation cannot retract a received message.

Calendar is the first proposed connector: start read-only, separately request
write scopes when the confirmed-create feature is ready. Gmail is later and
requires scope-specific verification and assessment as applicable. See Google's
[restricted-scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification).
Personal SMS history and personal WhatsApp chats are not unlocked by a Twilio
number or WhatsApp Business integration. Imported exports stay read-only with
lawful authority, provenance and participant-consent policy; provider terms and
onboarding remain release gates. No universal `Message` event is the domain model.

Account-private stores own coaching sessions, optional approved memories and
connector grants. Shared family projections never include those stores. Source
selection/connection consent, AI-analysis permission and exact audience release
are separate grants. Disconnect stops queued work and invalidates disclosure;
retention/deletion propagates to derived summaries, embeddings if ever introduced,
audit references and backup expiry under the approved policy. No vector database
or broad long-term memory is required for the first release.

## Voice and safety

Push-to-talk is private and user-initiated; no background microphone, call joining
or recording the other parent. Separate microphone permission, provider-processing
consent and optional transcript/memory retention. Do not durably store audio by
default; define bounded in-memory buffers and provider retention settings before
claiming deletion. Speech-provider opt-outs, logs and backups require verification.

[API Gateway WebSocket quotas](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-execution-service-websocket-limits-table.html)
include 29-second integration timeouts, 32 KB frames, 128 KB messages, a two-hour
connection limit and ten-minute idle timeout. Short Lambda invocations can serve
an API Gateway-managed connection; that does not maintain a continuous streaming
SDK session between invocations. Compare a turn-based prototype with a dedicated
Fargate session worker using measured concurrency, speech duration, latency,
interruption, task/LB idle cost and recovery needs. Neither EKS nor GKE is required.
No Fargate service is created by this review.

Transcribe → text model → Polly is a candidate pipeline, not verified end-to-end
speech support. Recheck exact AU language, voice, region and data terms. The
source's two-second first-token budget is a proposed target; measure p50/p95
end-of-speech → first audio separately, with cold start and interruption cases.
A small classifier cannot certify safety. Evaluate screening/reframing quality
and cost before selecting one or two model calls per turn.

Safety support remains reachable before/during/after coaching, including model
outage and uncertain classification. Risk-sensitive responses must not pressure
a frightened user to remain engaged or optimize for continued conversation.
Qualified family-violence/mental-health review and adverse-case evaluations gate
a pilot. No automatic co-parent, clinician or emergency-service contact is implied.
Do not infer emotional tone or character from acoustic features or create parent
scores. Recheck every new turn and the final proposed reply; a one-time green
screen is not permanent permission.

## Legal claims and open owner decisions

Apple's [current review guideline 5.1.2(i)](https://developer.apple.com/app-store/review/guidelines/)
explicitly covers disclosure and permission for third-party AI data sharing.
The PDF's OAIC Children's Code and automated-decision news URLs returned HTTP 403
from this environment. Their claimed registration/commencement dates, scope,
consent ages and applicability are **not independently verified here**. Do not
turn those dates into a product deadline or claim non-applicability because
children have no login. State recording-law summaries also need qualified advice.
Retaining the source PDF is not endorsement of its legal assertions.

Before real-family pilot, owners must approve: exact processors/model APIs/AU
locations and fallback eligibility; account/family/participant consent rules;
coaching/transcript/memory/audit retention and backup expiry; OpenBao runtime and
recovery readiness; protected-contact behavior; qualified safety reviewer and
risk escalation content; cost/latency thresholds and rollout population. Children
continue to have no login under current business rules. Thirty days is a source
proposal, not the adopted retention policy.

## Delivery sequence and release evidence

| Phase | Small complete increment | Gate before progressing |
| --- | --- | --- |
| 0 Foundations | Account/resource authorization, processor/consent decision, bounded model contract, metadata audit and synthetic evaluation harness | One approved AU route works; missing route is honest AI-unavailable; no real family data; second route stays disabled until separately eligible |
| 1 Read | Selected conversation summary and schedule projection; Calendar read-only later in this phase | Source-linked facts/timezones; foreign/revoked/private data denial; no invented agreement; prompt injection and provider outage handled |
| 2 Confirmed commands | Private reply drafts, internal reminders/events, then external Calendar creates | Exact proposal binding, current checks, immutable message rules, concurrent replay, lost response and external unknown-result reconciliation |
| 3 Text coaching | Opt-in private Help me reply with always-available safety support | Specialist review and adverse-case safety evaluation; no private-to-shared leakage; report/pause/quick-exit paths |
| 4 Voice | Permission, push-to-talk, corrected transcript, interruption and text fallback | Measured latency/cost; verified audio lifecycle; denied/revoked mic, reconnect and provider failure; iOS and Android separately |
| 5 More channels | Purpose-scoped Gmail, lawful exports, optional business channels | Current provider approvals/terms, installation binding, webhook replay/signature tests, retention and revocation verified |

For every increment follow screen → authorized API → authoritative owner → durable
state/provider → reopened result. Include expired confirmations, changed plans,
foreign resources, revoked consent/membership, changed entitlements, duplicate
and concurrent commands, crash after external acceptance, partial streams,
disconnect during queued work, unsafe input, safety dependency failure and
cross-environment isolation. A build, mock or diagram is not runtime acceptance.

This review preserves the assistant as a useful private layer on the app, with
incremental providers/connectors and existing domain authority. The original
sources remain dated proposals; this reviewed note and map describe the recommended
changes while unresolved product and processor decisions stay explicit.
