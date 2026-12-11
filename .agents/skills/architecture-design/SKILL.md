---
name: architecture-design
description: Design or review Common Ground domain boundaries, modular API structure, mobile reuse and architecture evolution while preserving authoritative rules and transactional invariants.
---

# Architecture design

Use for meaningful ownership, dependency, module or cross-domain changes.
`maintainable-design` owns local abstractions; `system-design` owns runtime
quality tradeoffs; this skill maps product rules onto code and evolution steps.
Do not require a new architecture document for a routine component change.

## Ground the decision

Read [product context](../../../docs/product-context.md), the relevant
[domain atlas](../../../docs/architecture-atlas/README.md), actual code and
canonical [OpenAPI](../../../api/openapi.yaml). Trace the native journey through
verified authority, domain operation, persisted result and disclosure. Identify
the invariant before choosing package names or patterns.

Distinguish domain, transaction and deployment boundaries. They need not coincide.
A folder named `service` does not warrant its own process, database or protocol.

## Design around authoritative owners

- Name the owner of each rule, entity, transition, schema and derived view.
  Consumers request operations or authorised projections, not mutable internals.
- Separate policy from Gin, Expo, SDKs and storage where that improves the actual
  responsibility. Use narrow ports at real adapter/test boundaries; do not
  introduce an interface for every function or forwarding-only layers.
- Keep dependency direction explicit and acyclic. Correct ownership or use a
  consumer-owned contract to break cycles; avoid global service registries.
- Preserve account/family distinctions: private wellbeing, personal entitlement
  and exact other-parent authority are different scopes. A generic group model
  must not erase those differences.
- Preserve atomic effect, immutable history and command-result replay. Do not
  split the family aggregate solely to shrink files. A composed read model is
  not a second writer; async delivery does not replace the domain transaction.
- Put recurring mobile interaction in existing controls or feature components.
  Generate wire contracts once. Keep care, consent and entitlement server-owned;
  do not create a package merely because two cards look similar.

Follow the [modular API direction](../../../docs/architecture/repository-layout.md):
small domain modules, one composed HTTP API and one eventual API image. Current
`services/api`, Lambda artifacts and worker entry points remain working until a
coordinated implementation changes them. Avoid self-HTTP or a container per domain.

## Make tradeoffs reviewable

Compare the simplest viable alternatives, including improving the existing
module. Choose against invariants, change frequency, coupling, testability,
migration effort and operating cost. CQRS, event sourcing, layered architecture
and service extraction are choices needing evidence, not default requirements.

For consequential decisions use the compact
[decision record](references/decision-record.md) in existing architecture docs.
Label proposed/current state, observed evidence, assumptions and unresolved
policy. Add a small dependency/sequence diagram when it clarifies authority,
transaction or failure handoffs. Preserve the existing atlas format.

## Evolve and verify

Name old/new consumers, compatibility window, authoritative writer switch and
recovery. Keep one source of truth; avoid uncoordinated dual writes. Preserve
applied migration checksums and command identity. Live migration, replacement
and rollback follow named approval requirements.

Verify changed operations at their real boundaries: contract payloads, isolated
SQL, foreign/revoked authority, concurrent replay, reopened state and native
platforms when applicable. Use the testing skill to select meaningful evidence.
Update affected contract/domain docs/atlas and dated verification. Historical
screenshots remain unchanged; a diagram alone cannot prove runtime acceptance.
