---
name: integration-engineering
description: Design, implement and test Common Ground external APIs, OAuth connections, webhooks, events, file adapters and AI providers with scoped consent, durable delivery and explicit recovery semantics.
---

# Integration engineering

Use when crossing an external provider/channel or protocol boundary. Combine
with `system-design`, `distributed-systems`, `security-engineering` and
`risk-based-testing`; add stack/data/cloud skills only for affected work.
Those skills own general mechanics; this skill owns the integration contract
and its end-to-end proof. A proposed connector does not warrant installing it.

## Establish capability, authority and ownership

Read affected architecture, canonical API and the actual adapter. Verify the
provider's current official versioned API, supported regions, auth/scopes,
quotas, data terms and sandbox capability before relying on remembered behavior.
Record unknowns. A business API does not imply access to personal WhatsApp chats;
an interactive developer connector does not supply backend runtime credentials.

Identify the domain writer, adapter/operational owners and exact account,
family, provider-resource and audience binding. Keep connecting a source,
analysing selected data and releasing an exact result as separate grants.
Provider login, AI output and delivery receipts cannot grant family consent.
Use the [domain architecture](../../../docs/architecture/README.md) and
[product rules](../../../docs/business-rules.md), distinguishing proposals
from implemented contracts.

## Define the adapter contract

Describe validated input/output, schema/protocol version, stable domain errors,
bounds, deadlines, rate limits, identity and outcome states. Normalize provider
quirks in a narrow adapter; SDK types must not become domain policy. Avoid a
speculative universal connector framework. Public wire changes belong in
[OpenAPI](../../../api/openapi.yaml) with regenerated consumers; internal
provider details need not become public endpoints.

Separate accepted, committed, queued, provider-acknowledged and recipient-visible
states. Decide which state the UI can honestly show. Keep domain command/event
and provider request identities without logging personal payloads. For substantial
connectors use the [contract/failure worksheet](references/contract-and-failures.md).

## Preserve effects through failure

- Reuse [durable delivery](../../../docs/architecture/durable-workflows.md) when
  committed changes need external delivery. Effect and outbox reference commit
  atomically; network calls stay outside the database transaction.
- Deduplicate consumers durably with scoped event identity. Define redelivery,
  ordering, stale events, lease expiry and crash-after-effect behavior before
  adding retry loops. Transport deduplication is not business exactly-once proof.
- Give retries one owner and a finite total budget across SDK, worker and HTTP
  layers. Classify provider-specific failures; respect `Retry-After`, backoff,
  jitter and bounded concurrency. Do not fail over an auth, validation, consent
  or safety refusal to bypass policy.
- Timeout after possible provider acceptance is unknown. Reconcile through its
  status API or the same provider idempotency key where supported. If neither
  exists, document duplicate risk and operator recovery; do not invent success
  or blindly mint a new command. A channel webhook without lookup/idempotency is one such case; its
  duplicate-risk contract must remain explicit.
- Persist terminal/failed checkpoints and support bounded diagnosis/redrive.
  Recheck membership, recipients, consent and retention at execution/disclosure.
  Disconnect stops future access and queued disclosure according to approved
  lifecycle rules; it cannot undo a message already received externally.

## Secure both directions

OAuth uses established flows, exact redirect bindings and PKCE/state where
applicable. Use minimum scopes, protected token storage, bounded single-flight
refresh and safe revocation. Never put runtime credentials in Expo configuration.

Verify webhook signatures over bounded raw bytes before transforming or trusting
content, applying provider timestamp/replay rules. Bind verified installations
and resources to an authorised scope; payload family IDs do not grant authority.
Acknowledge after durable acceptance, or after inline processing commits when
the provider deadline permits. Duplicates must not repeat effects. Handle schema
drift, out-of-order callbacks and poison messages explicitly.

Imported content, files and model output are untrusted data. Bound downloads,
redirects and decompression; constrain destinations against SSRF. Keep files
private during quarantine/validation. Queue/workflow payloads carry references,
not family content, signed URLs or credentials. Redact SDK errors and traces;
correlation IDs/metrics must not expose sensitive identities.

AI routes need approved capability/region/retention, prompt-injection containment,
source/proposal provenance and exact execution approval through domain owners.
Model retries/failover must not repeat tool effects. No approved route means AI
unavailable while core coordination remains usable, not weaker privacy/safety.

## Prove interoperability and recovery

Use deterministic adapter tests with sanitised representative fixtures and a
controlled HTTP server for malformed responses, error mapping, cancellation,
timeouts and rate limits. Prove outbox/inbox, role and transaction guarantees
with isolated real PostgreSQL; SDK mocks do not establish these guarantees.
Test relevant duplicates/reordering, invalid signatures, scope spoofing,
revocation while queued, crash/restart and unknown external outcomes.

Authorised sandbox tests prove provider interoperability; separate native tests
prove iOS/Android handoffs. Neither follows from mocks or generated types. Do
not send real family data or messages to others merely to finish a checklist.
Record environment, protocol/schema version, commands/results and gaps. Define
actionable queue-age/error signals and operator recovery without payload logs.
