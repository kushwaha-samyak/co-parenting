---
name: system-design
description: Use before new or non-obvious architecture, services, endpoints, integrations, API contracts, tenancy, scaling, SLO, blast-radius, RFC, or ADR decisions. Connect requirements to ownership, capacity, consistency, evolution and recovery tradeoffs.
---

# System design

Choose the simplest complete design that meets the actual requirements. Use
maintainable-design for local module decisions, distributed-systems for runtime
communication/data mechanics, cloud-engineering for delivery/operations,
security-engineering for trust/privacy, and risk-based-testing for evidence.
Repository contracts, task constraints and approval boundaries remain binding.
Do not introduce infrastructure or a long design process merely to use a skill.

For product-to-module ownership and evolution, load `architecture-design`; for
provider/OAuth/webhook/channel contracts, load `integration-engineering`. Use
their existing domain sources rather than creating overlapping specifications.

## Requirements before technology

Separate functional behavior (who performs which action and its outcome) from
non-functional constraints (latency, availability, integrity, privacy, scale,
cost and operability). Identify existing contracts, data owners, consumers and
verified tenant/resource scope. Record unknowns and distinguish observed facts,
explicit requirements and estimates; never invent traffic or claim an assumption
was measured. Ask only for missing information that changes a consequential
decision; continue independent work when possible.

For relevant operations, define measurable targets with their population,
time window and conditions: latency percentile, peak throughput, availability,
allowed staleness, and recovery objectives. Decide which invariants cannot be
traded away. A stale display may be acceptable while the corresponding financial
or stock command requires authoritative validation.

## Estimate only what informs the decision

Use measured peaks, burst duration, read/write mix, payload/record sizes,
concurrency, retention and growth where available. Include background jobs,
replays and fan-out. Label scenario multipliers as assumptions, not universal
peak factors. Estimate storage including indexes/replicas and operational cost
when they affect the choice. Small datasets can still have demanding write,
isolation or durability needs; row count alone is not a scaling diagnosis.

Allocate latency budgets across serial hops, but do not add per-hop p99s and
call the sum the end-to-end p99 or a floor. Correlation, fan-out and queueing
matter; verify end-to-end behavior with realistic traces/load tests when needed.

## Draw boundaries and data flow

For non-trivial cross-component work, sketch the components, authoritative
stores, synchronous calls, asynchronous events and external actors. Mark trust,
tenant and failure boundaries. A compact existing diagram or Mermaid flow is
usually enough; use the repository's chosen documentation format.

Keep one authoritative writer for each business entity/invariant and let
consumers use published contracts or authorized projections. Group related
responsibilities and avoid dependency cycles. Do not split services that need
to coordinate direct writes to each other's tables. A modular monolith is a
sound starting point; a new service needs a real ownership, scaling, failure or
operational reason sufficient to justify its deployment/consistency cost.

Use synchronous communication when the caller needs a definitive result now.
Use asynchronous work for actual burst absorption or decoupled completion,
with durable acceptance, pending/outcome visibility, bounded backlog and recovery.
A queue moves failure into delay/replay; it does not remove coupling or create
unlimited capacity. Keep replaceable app replicas stateless where practical;
place sessions, jobs and durable state in explicit owners, not untracked memory.

## Contracts and gradual evolution

Follow the canonical API/event/schema owner and existing version/error formats.
Define validation, legal transitions, identifiers, units/precision, nullability,
timestamps, scope, pagination bounds and command replay semantics. Clients must
branch on stable error codes, not message text. Preserve idempotent intended
effects for PUT/DELETE; repeated status codes need not be identical.

Prefer compatible additive changes, but verify consumers: new enum values,
required semantics or stricter validation can break them even when fields are
only added. Use an explicit migration/version path for breaking changes. Support
mixed versions during rollout; expand, backfill/reconcile, switch and contract
only after old consumers are retired. A schema validator or generated type does
not establish payload compatibility. Use distributed-systems for duplicates,
ordering and replay, and cloud-engineering for safe deployment mechanics.

## Data, locality and isolation

Choose consistency per operation and describe what users see during delay or a
partition. Prefer local transactions for local invariants; cross-owner workflows
need a defined partial-failure/recovery contract. Do not use stale caches to
authorize a consequential write or present missing data as a zero-valued fact.

Choose region/locality from actual residency, latency, recovery and cost needs.
A nearby cache or replica must preserve authorization, version and staleness
rules; locality is not permission to duplicate personal data across regions.
Plan collection, retention, archive and deletion for primary data, projections,
events, logs, exports and backups. Record audit/legal retention constraints with
the domain owner; do not invent compliance or assume immediate backup erasure.

Use the product's accepted tenancy model. Shared schemas commonly need verified
tenant predicates/RLS and narrower resource scope; per-tenant stores need their
own migration, pooling and recovery budget. Neither topology proves isolation.
Use scoped quotas/fair scheduling and bounded pools to prevent noisy neighbors.

## Failure and capacity decisions

For each material dependency, state what happens on timeout, unavailability,
partial success and recovery. Tier it as critical, safely degradable or optional.
Describe user-visible unavailable/pending/stale outcomes. Identity, authorization
and integrity checks fail securely; optional failure must not fabricate success.
Name the operational owner, limits and support/recovery path.

Design deadline propagation, retry budgets, backpressure and overload responses
before adding queues or replicas. Contain failures with bounded pools, tenant
fairness and appropriate bulkheads/circuit breakers. Add redundancy to meet the
impact/availability target, including shared storage, identity, DNS and control
plane dependencies; two app replicas alone do not remove every single point.

Measure the bottleneck before adding infrastructure. Compare query/index,
batching, cache, replicas and capacity options against evidence; this is not a
fixed scaling ladder. Partition/shard only when simpler options cannot meet the
need, with explicit hot-key, routing, rebalance and recovery costs.

## Operational acceptance and decisions

For Common Ground, budget native cold/warm reads, foreground refresh and
consequential command acknowledgement separately from asynchronous delivery.
Include intermittent mobile connectivity, slow dependencies and account changes.
Set proposed targets from actual user needs and measure them; do not invent
universal latency/cost thresholds. Preserve the current modular-monolith target
and private-account/family boundaries when evaluating scale or provider changes.

Specify meaningful logs/metrics/traces, actionable alerts and ownership without
leaking personal data or secrets. Relate signals to latency, saturation, backlog,
staleness and user outcomes. Plan safe rollout, compatibility and recovery;
rollback may be unsafe after an irreversible effect, requiring roll-forward or
compensation instead. Automation needs bounded triggers and authorized actions.

For material durability requirements, define RTO/RPO and prove restoration and
failover in an authorized environment. Include required identity, keys, artifact
versions, dependencies and data reconciliation in recovery, not just a database
backup checkbox. Use risk-based-testing to establish relevant normal/failure,
compatibility and load acceptance; list evidence still needed before release.

For consequential decisions, use the repository's ADR/spec conventions to record
context, options, why the chosen option fits, operational/security costs,
tradeoffs, excluded scope and unresolved blockers. Reversible local decisions
need less ceremony. Do not silently exchange correctness for reduced scope.

For a substantial design review, migration or resilience discussion, consult
[the review worksheet](references/design-review.md). Do not load it for every
small endpoint or local refactor. Do not execute a rollout, migration, failover
or destructive test simply because it appears in a design.
