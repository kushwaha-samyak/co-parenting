---
name: go-services
description: Develop Common Ground Go and Gin API modules, handlers, workers and pgx adapters with canonical contracts, scoped authority and durable command replay.
---

# Common Ground Go API delivery

Read [API instructions](../../../services/api/AGENTS.md), relevant product rules,
canonical [OpenAPI](../../../api/openapi.yaml) and current domain implementation.
Use the exact Go version from `services/api/go.mod`, not a generic skill default:

```sh
export GOTOOLCHAIN="go$(awk '$1 == "go" { print $2 }' services/api/go.mod)"
```

Run this from the repo root before manual Go commands. Scripts already derive
the toolchain. Preserve `.go-version` alignment. Use Gin, pgx/v5 and `log/slog`;
do not add an alternate web/ORM framework or a cache for hypothetical need.

For API, worker, mobile data-flow and delivery changes, load the repository
[security guardrails](../security-guardrails/SKILL.md) before editing.

## Small modules, one composed API

`cmd/*` owns wiring/config/lifecycle; `internal/httpapi` owns versioned route
registration, schema validation and error mapping; domain packages own business
operations. `internal/family` currently owns the atomic family aggregate and
SQL-backed commands; `internal/care` projects care; `internal/message` checks and
represents messages. Inspect ownership before extracting responsibilities.

Follow the [modular API direction](../../../docs/architecture/repository-layout.md).
Current development stays under `services/api`; eventual `api/<service-name>`
modules share one HTTP server and API image. Do not add self-HTTP, a container,
`go.mod` or deployment per domain. Preserve existing worker boundaries.

Pass `context.Context` into I/O and propagate deadlines/cancellation. Use
consumer-owned narrow interfaces where they make a real boundary useful; keep
concrete domain types clear and dependencies acyclic. Avoid generic CRUD layers,
`utils` packages and forwarding-only services. Wrap errors with safe context,
match using `errors.Is/As`, and map once to stable transport codes. Gin context
must not become a domain dependency. Avoid unbounded goroutines/retries.

## Contracts, authority and atomicity

Update canonical OpenAPI before changing the public contract, then run
`./scripts/generate-contracts.sh`. Never hand-edit `*.gen.*` or `openapi.dev.json`.
Preserve existing strict body parsing, input bounds and unavailable-capability
responses; a stub must not return invented success.

Derive principal and effective workspace from verified context; membership,
state transition, entitlement and protected-contact policy are server decisions.
Local actor headers are only for the explicitly loopback synthetic executable.
Scope SQL/object lookup and file release before disclosure; foreign objects
must not become enumerable. Recheck authority in asynchronous work.

Consequential commands persist effect, immutable written record where required,
and original command result atomically. Scope replay to the proper identity and
workspace: same body/key replays, changed body conflicts. No write/publish gap
may be hidden by an in-memory flag; use the existing outbox for actual external
delivery. Load data/distributed/security skills when these boundaries change.

## Evidence

Use httptest through the actual Gin router for HTTP claims, domain tests for
policy, and isolated real PostgreSQL for transactions/constraints/role grants.
Verify concurrent duplicates, changed-body conflicts, unknown outcomes and
reopened state for changed commands. Never use a shared live database as a
fixture or claim SQL correctness from mocks/local JSON.

Run affected tests with `go test -race`, then `gofmt`, `go vet`, `go build` and
applicable shared gates from [the harness guide](../../../docs/agent-harness.md).
Changed migration files must be forward-only and respect existing checksums;
named approval is required before applying a live migration. A container or
Lambda build is not deployment acceptance.
