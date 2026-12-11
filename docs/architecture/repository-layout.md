# Repository and modular API direction — 12 December 2026

Status: owner-requested target recorded during agent-harness setup. This task
does not relocate runtime code or change the current deployment.

## Decision

Build one shared iOS/Android app and a modular Go backend. Small business modules
are compiled into one HTTP API executable and one API Docker image, with a
single composition root and versioned router. A module is an ownership boundary,
not an independently deployed microservice. Internal calls stay in process.

The requested eventual source shape is `api/<service-name>/`, illustrated below.
Use one Go module rooted at `api/`, with service/domain packages under that root;
do not add a `go.mod`, HTTP server, container or port for each domain.

```text
apps/mobile/
  src/app/                  # Thin Expo Router entry points
  src/features/<journey>/   # Screen composition, hooks and feature UI
  src/ui/                   # Reused accessible controls and layout
  src/api/                  # Shared transport and generated wire contracts
api/                        # TARGET Go module root (not migrated)
  go.mod
  openapi.yaml              # Canonical public HTTP contract
  cmd/api/                  # Config, dependency wiring, server lifecycle
  httpapi/                  # Composition of versioned domain route groups
  identity/                 # Example domain/service package
  message/
  care/
  family/                   # Existing aggregate/transaction owner
  internal/                 # Private adapters, generated contracts, SQL
  Dockerfile                # One API build/runtime image
```

Names above are illustrative, not empty directories to scaffold. Existing
`internal/` visibility must be reviewed when moving packages: Go siblings cannot
import a nested service's private packages. Keep implementation details private
where practical; a public package API exposes operations, not mutable storage.

## Dependency and reuse rules

- Composition constructs adapters and registers route groups once. Authentication,
  schema validation, body limits, request context and safe error mapping are
  shared transport concerns. Handlers call domain operations; they do not own
  family consent, schedule or message policy.
- Domain packages own invariants and expose narrow operations. Consumers define
  small interfaces when a real seam needs one; avoid cycles and HTTP calls to
  another module in the same process.
- Preserve the existing atomic family transaction for message history, reviewed
  plans, swaps and command replay. Do not split one required invariant across
  repositories/transactions merely to make packages smaller. Extract incrementally
  only when tests preserve atomicity and reopened results.
- Database tables, migrations and file release have named owners. Cross-domain
  consumers use operations/projections, never write a sibling's tables directly.
- `api/openapi.yaml` remains the wire-contract source. Generated Go/TypeScript
  types are transport models, not a second owner of business rules.
- Reuse mobile controls and feature editors by shared responsibility. Domain
  decisions stay server-owned; identical wire interfaces should be generated,
  not copied. Avoid `common`/`utils` dumping grounds or a universal CRUD framework.

## Current runtime and staged transition

Today the Go module and API composition live in `services/api`, domain packages
under `internal/`, and canonical OpenAPI already lives in `api/`. Local startup
binds to loopback with JSON state. Hosted delivery uses AWS Lambda ZIP artifacts,
Cognito, PostgreSQL and separate durable-delivery entry points. It does not use
a Docker API image. Existing workers retain their deployment boundaries; one
API image does not mean running unrelated worker loops inside the HTTP process.

An explicit implementation increment must perform the move and container work
together with its affected tooling, rather than leaving two backend trees:

1. Baseline behavioral and contract tests. Inventory module import paths,
   `internal` visibility, Go version selection, embeds/certificates, generators,
   scripts, CI caching/builds, mobile clients and owning infrastructure references.
2. Move the module/domains to `api/` atomically with those references. Preserve
   the pinned toolchain, canonical contract location, migration checksums and
   worker entry points. Run affected tests before and after the move.
3. Add a multi-stage, pinned, non-root API image and `.dockerignore`; keep
   secrets/state out of layers. Preserve loopback-only synthetic mode. Any
   container-facing listener requires an explicit authenticated mode, bounded
   server timeouts, shutdown and separate health/readiness semantics.
4. Verify image startup, authenticated routing, real isolated SQL transactions,
   restart/replay, SIGTERM and mobile connectivity. Update repository-owned CI
   and infrastructure for the specifically authorised development target.

Switching a live deployment, migrating a live database, replacing resources or
rolling back still follows the named approval rules. This document does not
authorise those operations. Keep Lambda and `services/api` paths operational
until their replacements are implemented and verified.

## Acceptance for this setup

Agent instructions now describe the target, current path and migration gate.
No endpoint, journey or persistence rule changes in this documentation task.
Container builds, module relocation and container deployment remain unimplemented;
do not mark them complete from this design reference.
