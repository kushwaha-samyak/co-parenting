---
name: engineering-standards
description: Use before any code change. Enforce TDD, scoped implementation, minimal comments, and real tests, typechecks, builds, and lints before completion.
---

# Engineering standards

Use for implementation and bugfixes. Stack skills own language mechanics;
maintainable-design owns module boundaries and abstraction decisions;
ux-workflow-quality owns user-facing journey quality. Apply the relevant parts
to the changed behavior, honoring explicit user constraints and repository gates.

For API, worker, mobile data-flow and delivery changes, load the repository
[security guardrails](../security-guardrails/SKILL.md) before editing.

## TDD — always

Red → green → refactor for new behavior and bugfixes. For a behavior-preserving
refactor, run the relevant existing tests before and after; add a missing
behavioral assertion when existing coverage cannot protect the contract.
Documentation and instruction-only changes need structural/link validation and
scenario review, not artificial application tests.

1. **Red.** Write the test first and run it. It must fail, and fail for the intended reason. A test that passes before the code exists is testing nothing — fix the test, don't proceed.
2. **Green.** Write the smallest implementation that passes. Resist building the general case before a second test demands it.
3. **Refactor.** Clean up with the tests green. Re-run after every change.

Rules that follow from this:

- One behaviour per cycle. Don't write six tests then six implementations.
- **Bugfix = reproduce first.** The regression test that fails on the current code is the proof the bug is real and the proof it's fixed. Never patch a bug without one.
- Never weaken an assertion to hide a regression. If requirements intentionally changed or a test is wrong, explain that evidence and update the expectation to the correct contract.
- Never delete, skip, or `t.Skip`/`.skip`/`xit` a failing test to get green. A skipped test is a lie in the report.
- Show the failing output, then the passing output. "Tests pass" without having run them is not a claim to make.

When the user says "just make this change quickly" or the task is a genuine one-liner (rename, config value, copy edit), TDD is skippable — say that you're skipping it and why, don't skip silently.

## Test quality

Load risk-based-testing when adding, changing or reviewing behavioral tests.
It owns test-level selection, contract/adverse-case coverage, fixture isolation
and representative-environment evidence; keep TDD and completion gates here.


- Test **behaviour through the public interface**, not private functions or internal state. Tests coupled to implementation break on every refactor and protect nothing.
- Assert on real values. `expect(result).toBeDefined()` and `assert.NoError(err)` alone are not assertions about behaviour.
- Cover the edge: empty, nil/null, zero, boundary, duplicate, unicode, concurrent, and the error path. Happy-path-only is half-tested.
- Prefer real implementations for the behavior being claimed. Use focused test
  doubles for external systems or isolation when appropriate, but do not use a
  mocked database to claim SQL constraints/transactions work or a mocked API to
  claim the deployed integration works. Inject clocks and randomness.
- Keep fast tests deterministic: inject time/randomness, avoid guessed sleeps
  and order dependence. Networked integration/E2E tests use explicit controlled
  dependencies, isolated fixtures and bounded condition-based waits; they are
  not substitutes for hermetic unit tests.
- Test names state the behaviour: `returns_404_when_order_missing`, not `TestGetOrder2`.

## YAGNI — build what is asked, nothing beside it

Owned here for every language. Stack skills must not restate it.

- Implement the case in front of you. No configuration option, hook, strategy interface, plugin point, or generic parameter for a second caller that does not exist. When it arrives, generalising then is cheap; guessing now is a wrong abstraction you cannot delete.
- No speculative layers: no repository over a repository, no service that only forwards, no wrapper "in case we swap the provider" until a second provider is being written.
- No dead scaffolding — unused fields, exports nobody imports, `v2` alongside `v1`, feature flags with one branch. Delete rather than comment out; git remembers.
- Scope discipline: the change fixes the reported problem. Adjacent improvements go in an issue, not in this diff.
- Ask "what breaks if I leave this out?" If the answer is nothing, leave it out.

## DRY — one source of truth, but duplication over the wrong abstraction

- A rule, a constant, a validation schema, a status vocabulary, or a type lives in **one** place, and every caller reads it from there. Two copies drift and the drift is discovered in production.
- Reuse before writing: search for an existing helper, type, table, or component first. A near-identical second implementation is the defect, not the shortcut.
- Cross the language boundary once — the zod schema, the OpenAPI type, or the shared package is the source; hand-copied types on the other side are a bug waiting for a schema change.
- But: **duplication is cheaper than the wrong abstraction.** Two call sites that merely look alike are not one concept. Extract when shared ownership and the same reason to change justify it, not at a fixed occurrence count.
- A one-use extraction can clarify a responsibility or invariant; it needs that concrete benefit, not a hypothetical future caller.

## Review the complete change

Before handoff, inspect the actual diff and affected callers for broken public
contracts, scope leaks, accidental duplicated policy, dependency cycles, unbounded
work, race conditions and failure paths. Check changed logs/errors for sensitive
payloads. Review lockfile changes and dependency necessity, not just imports.

For behavior-preserving refactors, baseline affected tests first and rerun them
afterward; preserve external semantics and recorded command identities. Measure
performance claims with representative workloads before and after. Never replace
a regression fix with an unrelated rewrite or make up benchmark results.

For ownership changes load `architecture-design`; for external boundaries load
`integration-engineering`. Use focused contract/integration/native evidence for
their distinct risks. Avoid coverage percentages, file-size limits and checklist
counts as substitutes for correctness. Keep review proportional to the task.

## Minimal comments

Write code that doesn't need explaining, then don't explain it.

- **No** comments restating the code (`// increment counter`), section banners, changelog or attribution comments, commented-out code, or `TODO` without an owner and a reason.
- **No** docstring on every function by reflex. Exported Go identifiers get one line because the language convention requires it; everything else earns its comment.
- **Yes** to the rare comment that carries information the code cannot: *why* a non-obvious approach was chosen, a workaround with a link to the upstream issue, a business rule with no code-level justification, a deliberate performance trade-off, a security constraint.
- If a comment is needed to explain *what* a block does, extract it into a named function instead.
- Match the surrounding file's existing density — a sparse file stays sparse.

## Verify before reporting done

Run the actual commands. Reading the diff is not verification.

1. Run the changed behavior's tests, then the affected package's applicable
   suite and required repository checks. Use unit tests for local logic,
   integration tests for real boundaries and a smaller set of critical E2E
   journeys. Choose scope from affected callers and risk, not fixed ratios.
2. Run the affected typecheck/build/vet and lint required by the stack/repository.
   Fix findings rather than suppressing them without a justified reason.
3. Verify the public response, persisted state or rendered behavior actually
   claimed. Include unauthorized scope, stale state, duplicates and dependency
   failure where relevant. Do not test only reconstructed results or mocks.
4. Exercise user-facing behavior through the authorized environment when
   available. Respect restrictions on local apps, services, containers and live
   mutations; do not start them solely to satisfy this checklist. If unavailable,
   report that acceptance as unverified, not complete.
5. Use CI for the exact commit and distinguish tested, merged, deployed and
   browser-verified states. Follow required local build gates with focused
   targets; remove only generated artifacts from that validation. Do not create
   commits, deploy or bypass checks without task authorization.

Then report honestly: what passed, what failed with its output, what you skipped and why. Never describe work as complete while any part of the above is unrun. If something is blocked, finish everything else and state plainly what's left.
