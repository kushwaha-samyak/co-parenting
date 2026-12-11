# Compact architecture decision record

Use under `docs/architecture/` for a consequential choice. A section in an
existing domain document is enough when it keeps ownership clear. This is a
writing aid, not a requirement to fill every heading for small work.

## Decision and status

Date, scope, proposed/accepted/superseded status, concrete resulting behavior
and linked issue/domain sources. Design acceptance is not deployment acceptance
or authority for a live migration.

## Context and invariants

Actor, personal/family scope, user outcome, existing writer and what must remain
true. Separate measured requirements from assumptions and unresolved policy.
Name current code/contracts, not just diagram labels.

## Alternatives and consequences

Compare the current approach and viable alternatives. Explain the selected
option's coupling, testability, migration and operational costs, including why
another process/store is or is not needed. Do not invent load measurements.

## Boundaries and failure

Map principal/scope → operation → authoritative transaction → event/adapter →
disclosure. Identify atomic effects, command identity, consent/version checks,
timeouts, unknown outcomes and reconciliation. A small diagram can replace prose.

## Evolution and evidence

Consumer compatibility, rollout order, authoritative writer switch, recovery
and irreversible steps requiring approval. Link contract changes, isolated
tests and dated acceptance. Separate proposed tests from commands actually run;
list remaining native/provider/runtime evidence and operational ownership.
