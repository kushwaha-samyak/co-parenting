---
name: risk-based-testing
description: Design and review tests for behavior changes, regressions, API contracts and critical user journeys. Choose test boundaries and failure cases by impact, keep fixtures isolated and report evidence accurately; not an instruction to run live or heavyweight tests without authorization.
---

# Risk-based testing

Use with engineering-standards, which owns TDD and completion gates, and the
relevant stack/domain skill. This skill owns test selection and evidence, not
release authorization. For a small change, apply the relevant checks directly;
no separate test-plan document or fixed test-count target is required.

## Turn the claim into an observable assertion

Identify the user/system outcome, authoritative owner, public contract and what
would go wrong if it regressed. Prioritize high-impact, frequently used, complex
or historically fragile paths. Stock, money, identity, tenancy and clinical data
need tests of invariants and failure behavior, not just happy-path coverage.

Use focused Arrange/Act/Assert (or the framework equivalent). Give tests
behavioral names, explicit expected values and useful failure diagnostics that
do not disclose private data. Avoid assertions tied to private helpers, exact
DOM structure, incidental call counts or snapshots too large to review. Assert
side effects when they are part of the contract, such as one posted movement.

## Choose the boundary that proves the behavior

- Unit: deterministic calculations, validation and state transitions. Exercise
  meaningful boundaries, invalid combinations and precision/rounding rules.
- Integration: real owned adapters, database constraints/transactions, request
  middleware and event behavior in an authorized isolated test environment.
  Do not replace the very boundary being tested with a mock and claim it works.
- Contract: validate actual requests/responses/events against canonical schemas
  and consumer expectations, including errors, nullability, version behavior
  and authorization scope. A generated type or route registry alone is not
  wire/payload or consumer-compatibility proof.
- Component: rendered states, user input, validation and accessible interaction.
  Query observable roles/labels rather than private state where possible.
- E2E: a smaller set of consequential journeys across the real UI/API boundary.
  Check persisted outcomes and roles/context, not only success toasts or HTTP200.

A pyramid favors cheap feedback, not a numerical ratio. Put an assertion at the
lowest level that can establish it; add higher-level coverage for a distinct
integration risk rather than repeating every combination at every layer.

## Select relevant adverse cases

Choose cases from the changed contract, not every item for every tiny edit:

- Empty/missing, invalid, min/max and just-outside-boundary input, Unicode and
  normalization; include zero, negative and fractional units where meaningful.
- Unknown versus forbidden objects, unauthenticated users, missing permissions,
  foreign tenants and narrower facility/outlet scope. Check actual data access
  and side-effect refusal, not only whether a button is hidden.
- Expired/revoked sessions, changed membership and tenant switching for relevant
  auth work; an internal network or previously valid token is not permanent
  authority. Use security-engineering for the expected control semantics.
- Replayed command, changed payload under the same key, race/stale version,
  timeout after possible commit, partial failure and recovery. Use the real
  concurrency boundary when claiming race protection. Check the final effect
  and replay result; no double stock movement, charge or unintended disclosure.
- Dependency outage and delayed results: verify the intended pending/error or
  authorized degradation, with bounded retries and no fabricated zero/success.
- Keyboard operation, focus, labels, status announcements, zoom/reflow and
  contrast for changed UI. Automated accessibility checks are useful but not
  a substitute for relevant manual assistive-technology/usability checks.

## Keep execution independent and repeatable

Use synthetic realistic relationships and explicit fixture ownership. Each test
must create or reset its own state without depending on another test's order;
parallel tests use unique scopes. Keep setup minimal and readable, share stable
fixture builders where useful, and avoid hiding the scenario in giant helpers.

Control clocks, randomness, scheduling and external dependencies in fast tests.
Do not sleep for a guessed duration. For asynchronous integration/E2E checks,
wait on an observable condition with a hard timeout and useful diagnostics.
Networked tests need explicit dependency versions/configuration, bounded calls
and isolated state; do not claim they are hermetic or offline unit tests.

A flaky test is a defect to reproduce and fix, not proof the product passes on
one lucky rerun. Preserve the failure evidence. Do not skip assertions, weaken
contracts or add retries solely to turn CI green.

## Use representative environments safely

Run fast focused checks frequently, then affected-suite/repository gates in the
required sequence. Test the actual proposed commit and deployed artifact when
claiming release acceptance. Keep configuration representative without copying
production secrets or personal data. Permission to develop does not authorize
production writes, security scans, credential resets or test-user impersonation.

Honor restrictions on local apps, Docker/Colima and live actions. In a shared
QA/production environment, use explicitly authorized synthetic identities,
tenants/resources and effects; prevent real payments, messages or external
filings unless separately requested. Record and clean up only fixtures you own
through supported operations and required approval. Do not delete shared data
to make tests independent or print secrets in traces/screenshots/artifacts.

## Report evidence, not confidence

State commands actually run, their scope/results, exact release/commit when
relevant and unverified acceptance. Distinguish unit, integration, contract,
browser, accessibility and real-user usability evidence. Never claim exhaustive
coverage, regulatory readiness or production acceptance from a passing subset.
For instruction/documentation-only changes, use structural/link checks and a
proportional scenario review instead of starting application services.
