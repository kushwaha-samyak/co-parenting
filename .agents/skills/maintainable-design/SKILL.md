---
name: maintainable-design
description: Apply when developing or reviewing code to choose cohesive modules, dependency direction, invariants and abstractions. Resolve KISS, DRY, YAGNI and SOLID tradeoffs against actual change patterns; keep review proportional to the change.
---

# Maintainable design

Use alongside engineering-standards and the affected stack skill. For a small
change, apply these decisions directly; do not create a design document or
refactor unrelated code to demonstrate compliance. Repository contracts and
explicit task constraints remain authoritative.

## Find the responsibility and owner

Before editing, locate the current behavior, its callers, existing helpers and
the owner of each rule/schema. Name the invariant the change must preserve.
Group code that changes for the same business reason; separate policy from
transport, persistence and presentation when that boundary is useful.

Keep dependencies directed toward stable domain contracts. Resolve a cycle by
moving a shared concept to its actual owner or inverting the boundary; do not
hide the cycle behind a service locator, dynamic import or global registry.

## Choose the smallest correct design

- KISS/YAGNI: implement the requested cases completely, with required validation,
  isolation and recovery. Do not add a framework, service or configuration knob
  for hypothetical callers. A feature flag required for controlled release is
  a real requirement, not speculative complexity.
- DRY/WET: centralize shared business knowledge. Similar-looking algorithms with
  different owners or change reasons may remain separate. A duplicated money
  or authorization rule needs one owner even at two call sites; a third similar
  loop alone is not evidence for a common abstraction.
- Single responsibility/cohesion: split by reason to change, not arbitrary line
  count or one class per noun. Avoid forwarding-only layers.
- Encapsulation/information hiding: expose operations that preserve invariants;
  keep storage layout and internal mutable state private. Return only what the
  consumer needs. Avoid letting callers walk internal object graphs (Demeter).
- Dependency inversion/interface segregation: use small consumer-oriented
  contracts at meaningful boundaries. Do not invent an interface for every
  concrete function or add a flag-heavy universal service.
- Liskov substitution: implementations preserve preconditions, postconditions,
  error and side-effect semantics. An adapter that silently drops guarantees
  is not interchangeable just because its types compile.
- Open/closed/composition: extend through an existing seam when it fits. Prefer
  a direct edit to an unnecessary plugin system. Compose behavior rather than
  growing a deep inheritance hierarchy; share genuine invariants, not ancestry.
- Stable dependencies/abstractions: depend on contracts that change less often
  than their consumers. A stable leaf utility need not become abstract.
- Package boundaries: group changes and reuse deliberately. Do not create an
  independently released package unless real consumers and a versioning need
  justify that operational cost.
- Boy Scout rule: improve clarity in the touched responsibility. Keep unrelated
  cleanup out of the diff; preserve public behavior unless change is requested.

## Make correctness easy to express

Validate external data once at its boundary and retain validated types inside.
Use explicit states and legal transitions rather than combinations of booleans
that allow contradictory states. Revalidate mutable authority at each trust
boundary. Keep immutable values/snapshots where history matters; use bounded
mutation where it makes ownership clearer. Follow the canonical schema rather
than duplicating wire models.

Reject ambiguous inputs instead of silently guessing. Preserve documented
compatibility; permissive parsing is not a substitute for a migration plan.

## Review the actual diff

Check that the change has one clear owner, adds no unjustified dependency cycle,
preserves contracts and tests behavior rather than internal structure. Explain
a non-obvious tradeoff only when it helps the reviewer; do not recite acronyms.
Use engineering-standards for evidence and system-design for consequential
architecture. Use ux-workflow-quality when user-facing behavior changes.

For a principles audit or a conflict between guidelines, consult
[the decision guide](references/principles-decisions.md). Do not load the full
reference for every edit.
