# Common Ground engineering notebook

Use the [architecture reference and original domain diagrams](architecture/README.md) before each task, as required by the project [AGENTS.md](../AGENTS.md). Follow the relevant user journey through its API, owner, persistence and integration boundaries, and record actual end-to-end acceptance evidence.

The [domain architecture atlas](architecture-atlas/README.md) maps all user journeys, business areas, APIs, integrations and tools. Open its [visual index](architecture-atlas/index.html) for the complete fourteen-page set; board publication progress is tracked separately.

Start with [research](research/prototype-analysis.md), [business rules](business-rules.md), [architecture](architecture.md), and [delivery plan](delivery-plan.md). Source copies are retained under `sources/`, including the decoded prototype for inspection. This is source analysis, not user research or a legal/privacy review.

Status: repository started from an empty `main` on 11 December 2026. Full native prototype interface and local Go API are requested. Nothing is deployed to cloud. Simulator acceptance remains pending installation of Xcode.

[PostgreSQL schema ownership and migration workflow](database.md) describes the implemented database boundaries.
