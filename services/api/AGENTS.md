# Go toolchain

- Load the repository's `go-services` skill at `.agents/skills/go-services/SKILL.md` (paths here are relative to the repository root), plus root-routed skills relevant to the task. Follow the modular-monolith target in `docs/architecture/repository-layout.md`; the working module remains here until a coordinated move updates imports, scripts, contracts, CI and delivery. Do not add a server/container per domain or split an atomic family command across independent commits.

- Use Go 1.27.5 for development, tests, contract generation, CI and builds. Automation must derive the exact toolchain from this module's `go.mod`; do not downgrade it while tidying dependencies.

# Australian governance inputs

Before changing onboarding, country/state, family authority, contact restrictions,
regional guidance, child/health data, exports, retention or parent access removal,
read [Australian governance](../../docs/governance/australia/README.md) and the
relevant jurisdiction/journey/API sections. Adult residence and family care
jurisdiction are separate required inputs. Proposed routes there are not current
OpenAPI/runtime availability; implement and generate canonical contracts with
the owning slice. Unresolved legal applicability does not grant permission or
justify automatic parent removal on an overseas move.

# Scoped API implementation

For a new bounded API journey, use [the reusable slice structure](../../docs/specs/README.md)
and the owning `api/scopes` manifest. Keep payloads canonical in OpenAPI, define
actor/resource/current-membership scope and sensitive projections, specify atomic
replay/retention and adverse-case checks, and record actual release evidence.
`python3 scripts/check-api-scopes.py` binds manifests to protected generated
operations; it is ownership/contract validation, not proof of runtime permission.
The first implemented example is [governance declarations v1](../../docs/specs/governance-declarations-v1.md).

# SQL and hosted delivery

- Load `.agents/skills/postgres-data/SKILL.md` from the repository root for schemas, SQL, indexes, pgx transactions or migrations; also apply `go-services`, `distributed-systems`, `security-engineering` and `risk-based-testing`. Load `cloud-engineering` for hosted delivery. Consult the relevant domain atlas and canonical OpenAPI first.
- A local JSON implementation is not hosted persistence. Every released database-backed journey must load, authorize and commit its real PostgreSQL records, with scoped membership, stable replay and failure atomicity verified using the restricted application role.
- Add forward-only, numbered SQL to `internal/database/migrations`; never edit an applied migration. Keep tables in their owning domain schema in the dedicated `co_parenting` database. Use native constraints, family-scoped references, query indexes and least-privilege grants. Document the roll-forward/recovery path.
- TDD includes a scratch PostgreSQL database, migration replay/checksum/rollback tests, runtime-role grants/denials, cross-workspace isolation, concurrent commands and reopened persisted state. Never run integration fixtures against a live shared database.
- Verify active AWS identity, account, region, exact development functions and intended database before mutation. Deliver repository-owned migration code before the API; stop on migration/verification failure. User approval for the named development migration/deployment is required and may be supplied by the active task. No production authorization is implied.
- Verify the live migration ledger against canonical checksums, expected domain tables/constraints and runtime-role privileges. Report the actual database, schemas, migration versions and deployed artifact evidence; a successful code upload alone is insufficient. Never print database credentials, secret values or environment dumps.

# Workflow acceptance

- A local build, push or artifact upload is not a completed deployment. Verify the exact main-commit Verify and Deploy development runs, migration success, deployed artifact hashes, authenticated API boundary and live schema ledger before reporting delivery.
- Main API/SQL pushes must automatically run checks and build before development deployment. Keep migrations before API updates and stop on migration/verification failure. Never cancel or interleave an active migration/API release to save time.
- For GitHub OIDC failures, inspect the repository's immutable `sub_claim_prefix`, development environment and `sts.amazonaws.com` audience. Keep the exact trust binding in the owning infrastructure repository and scoped development role. Never use wildcard repository trust or long-lived AWS keys to bypass a failed boundary.

## Development privacy gate

Load `.agents/skills/security-guardrails/SKILL.md` from the repository root for
every API/mobile data change, alongside the stack skill. Keep personal data and
raw exception/provider/native diagnostics out of logs. No new paid development
services or app-owned cloud backups/snapshots. Shared infrastructure ownership and
named destructive-action approvals remain binding.
