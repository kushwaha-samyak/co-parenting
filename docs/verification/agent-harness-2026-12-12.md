# Agent harness setup — 12 December 2026

Scope: repository instructions, portable skills, product orientation, GitHub
templates and architecture direction. No application behavior, generated contract,
runtime, cloud resource or deployment workflow was changed by this task.
Pre-existing tracked/untracked implementation and evidence were preserved.

## Delivered guidance

- Root/nested `AGENTS.md` cover product knowledge, skill routing, reuse,
  development/test evidence, Git identity and publication/live-action authority.
- Thirteen repo-local skills include nine foundation snapshots and four
  product-specific skills: product context, GitHub story delivery, Expo and Go.
  Required on-demand principles/system-review references are included.
- [Product context](../product-context.md) links existing business rules, domain
  atlas, prototype/design sources and current versus planned behavior.
- [Harness guide](../agent-harness.md) records actual tool entry points and their
  evidence boundaries. GitHub forms capture story/bug criteria; the PR template
  separates implementation, native evidence and release acceptance.
- [Layout decision](../architecture/repository-layout.md) records the owner's
  modular `api/<service-name>` / one API image target and current Lambda runtime.
  Overview docs now distinguish local synthetic and hosted development paths.

## Checks actually run

- `graft ask "Agent setup product architecture mobile Expo API modular monolith documentation testing skills" --source`
  for initial source discovery; matched API boundaries were reconciled with actual
  files, product docs and scripts rather than treated as the whole repo inventory.
- `uv run --with pyyaml python -` loaded the bundled skill-creator
  `quick_validate.py` function and validated all 13 skills, matching folder/name
  and checking portable paths. Passed. PyYAML was supplied through uv's temporary
  environment; no app dependency or repository lockfile was added.
- The same Python check followed local Markdown links, parsed both GitHub form
  YAML files and checked unique field IDs/labels, and verified all 14 original
  screenshot SHA-256 values against the retained manifest. Passed. Final local
  link coverage includes the guide, nested instructions and this evidence file.
- `git diff --check` passed; untracked harness files also received whitespace and
  link checks. Reviewed changed-file scope and confirmed new guidance is visible
  to Git, with no case-insensitive path collision.
- Inspected existing iOS message-recovery screenshot evidence for the shared
  paper/forest controls, safety actions and five-tab navigation. This was design
  reference inspection, not a new native test or current runtime observation.

## Instruction scenario review

This was a direct review of guidance, not an independent agent execution or proof
of future agent behavior.

| Scenario | Guidance followed and expected evidence |
| --- | --- |
| Fix a failed mobile send | Product/message rules → Expo, UX, risk/testing skills → regression first → preserve approved key/body → real persisted replay → separate iOS/Android acceptance |
| Add an API operation | Go/system/security skills → actual domain owner and canonical OpenAPI → strict real-handler checks and generated contracts → domain persistence/reopened result |
| Change SQL for a family command | PostgreSQL/distributed/security skills → forward-only numbered migration → isolated real database, restricted role and transaction/replay tests → named approval before any live migration |
| Pick the next story | Resolve actual origin → read live story/epic/dependencies and current evidence → one ready complete story → no invented completion, GitHub status mutation or unattended pickup |
| Introduce a reusable editor | Inspect existing `src/ui` and feature owner → share the repeated responsibility → keep server policy authoritative → accessible native state/keyboard checks |
| Implement the container target later | Baseline current module → coordinated import/tooling/CI move → one composed API image → image/auth/SQL/replay/shutdown acceptance before authorised deployment |

## Acceptance limits

Application tests, native builds, live GitHub issue pickup, provider checks and
deployments were not run: this task changes documentation/instructions/templates.
No issue was selected/closed, project field changed, PR created, commit made or
branch pushed. No background automation was installed.

The API relocation, Docker image and container deployment remain future
implementation work. Existing production/privacy/policy and native acceptance
gaps remain tracked in their sources; this setup does not satisfy those gates.
