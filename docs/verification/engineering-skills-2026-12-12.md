# Engineering and integration skill expansion — 12 December 2026

Scope: documentation/instructions only. The catalog grows from the initial 13
skills to 15; earlier setup evidence remains a historical record of that setup.

## Guidance added

- `architecture-design`: domain, transaction and deployment distinctions;
  authoritative owners; acyclic dependencies; mobile reuse; modular-monolith
  evolution; compact decision records; compatibility and real-boundary evidence.
- `integration-engineering`: verified provider capabilities, scoped OAuth,
  separate connection/analysis/release grants, signed webhooks, outbox/inbox,
  durable deduplication, deadlines/retries, unknown effects, reconciliation,
  revocation, private files and approved AI routes.
- Existing engineering standards now include focused diff/caller review and
  evidence for refactors/performance claims. System design includes the native
  connectivity/foreground/account-change context. Root instructions and issue
  delivery route to the new skills when relevant.

Supporting references are loaded only when useful: an architecture decision
record and integration contract/failure worksheet. Exact product policy remains
in canonical business and domain docs. No architecture/runtime or canonical
HTTP contract was changed by adding these instructions.

## Validation

Commands run:

- `graft ask "repository agent engineering architecture system design integration skills" --source`
  for source discovery, followed by affected architecture, API, delivery/file
  adapter and existing skill inspection.
- `uv run --with pyyaml python -` with the official skill-creator validator across
  all 15 skills, folder/name checks, relative Markdown link resolution, duplicate
  heading and trailing-whitespace checks for the changed/new skills/references,
  and validation that every root-routed skill exists. Passed.
- `git diff --check` for tracked changes. Passed. New instruction/reference files
  were additionally checked directly because Git diff omits untracked content.

Scenario review was direct instruction review, not execution by another agent:

| Request | Expected routing and evidence |
| --- | --- |
| Extract calendar responsibilities | Architecture skill preserves the atomic family command and one writer; tests show replay/SQL invariants before/after |
| Add an external webhook | Integration/security skills require signature/raw-body checks, verified installation scope, durable acceptance and duplicate/reorder tests |
| Recover a notification timeout | Integration/distributed skills distinguish domain commit from provider acknowledgement; reconcile or document duplicate risk |
| Add a reusable editor | Existing controls and feature owners first; no speculative package or copied domain policy |
| Introduce AI failover | Approved region/capability/consent required; no safety-refusal bypass or repeated domain tool effect |

Application tests, external sandbox calls, native builds and live mutations were
not run because no application behavior changed. No new integration, image,
deployment, GitHub mutation, commit or push is implied by the skill expansion.
