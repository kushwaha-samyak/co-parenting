# Common Ground engineering notebook

- [Assistant and private voice review](architecture/assistant/README.md) — reviewed proposal, [interactive map](architecture/assistant/connection-map.html), original source documents and unresolved provider/privacy gates.


- [Governance by country](governance/README.md) — India and New Zealand research baselines, onboarding and authority journeys, API and data design, privacy and safety, release gates and sources for separated-parent coordination.

- [Authenticated Today overview](architecture/today-overview.md) — live home data, first-use setup, and [verification](verification/today-overview-2026-12-12.md).

- [Mobile design system](design/design-system.md) — owner-controlled standard for all mobile UI (Direction C, calm premium); agents must follow it.
- [Product context](product-context.md) — users, domain map, design sources and current versus planned behavior.
- [Agent harness](agent-harness.md) — portable skills, issue workflow, commands and evidence boundaries; start with [AGENTS.md](../AGENTS.md).
- [Agent harness setup verification](verification/agent-harness-2026-12-12.md) — skill, link/template, original-snapshot and instruction-scenario checks.
- [Engineering skill expansion](verification/engineering-skills-2026-12-12.md) — architecture/integration guidance and validation of the expanded 15-skill catalog.
- [Modular API direction](architecture/repository-layout.md) — requested `api/<service-name>` layout and one API image, with the current runtime and staged transition made explicit.

Use the [architecture reference and original domain diagrams](architecture/README.md) before each task, as required by the project [AGENTS.md](../AGENTS.md). Follow the relevant user journey through its API, owner, persistence and integration boundaries, and record actual end-to-end acceptance evidence.

The [domain architecture atlas](architecture-atlas/README.md) maps all user journeys, business areas, APIs, integrations and tools. Open its [visual index](architecture-atlas/index.html) for the complete fourteen-page set; board publication progress is tracked separately.

Start with [research](research/prototype-analysis.md), [business rules](business-rules.md), [architecture](architecture.md), and [delivery plan](delivery-plan.md). Source copies are retained under `sources/`, including the decoded prototype for inspection. This is source analysis, not user research or a legal/privacy review.

Status orientation: see [product context](product-context.md), [AWS architecture](architecture/aws-development.md) and dated [verification](verification.md) for current implementation and acceptance. Local synthetic mode and hosted development are distinct; older prototype/hosting proposals do not establish release status.

[PostgreSQL schema ownership and migration workflow](database.md) describes the implemented database boundaries.

The earlier [agentic roadmap](architecture/agentic-roadmap-2026-12-11.md) and [messaging integration diagram](architecture/messaging-integration-design/README.md) retain dated planning evidence. Historical [AWS development](verification/aws-development-2026-12-11.md), [local auth](verification/local-auth-mode-2026-12-11.md), [Swagger persistence](verification/swagger-database-2026-12-11.md) and [native message recovery](verification/message-recovery-2026-12-11.md) reports describe their recorded environments rather than current release acceptance.

[Privacy and security boundaries](architecture/privacy-security.md) and the required [development guardrail skill](../.agents/skills/security-guardrails/SKILL.md) cover data minimization, safe diagnostics, API authority, native storage and development cost/backup limits.
