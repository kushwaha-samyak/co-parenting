# Verification log

## Increment 1: source and design

Local Markdown link validation passed. Both source prototype files hashed identically. Blueprint and decoded component behavior inspected. Commit `96fa9d3` pushed to main.

## Increment 2: deterministic message-check API

TDD red/green cycles observed for calm messages; abuse in subject/body; non-blocking harsh/provocative/legal warnings; exact reviewed notice with no invented plan; dropped negative sentences and safe/dangling-reference fallback; capitals with AU abbreviation exceptions; malformed, duplicate, unknown, blank and oversized JSON.

Commands passed: `go test -race ./...`, `go vet ./...`, `go build ./...` in services/api. Live `go run ./cmd/api` with GET /healthz returned ok; POST /api/v1/message-checks returned harsh/confirmation-required, preserved the school-hat request and reported the omitted insult.

This increment is a deterministic local preview, not a validated semantic safety classifier. No claim of exhaustive abuse detection, legal interpretation, production authentication or human appeals. Message sending/persistence and mobile acceptance are subsequent increments. API binds only 127.0.0.1:8080 and does not log message payloads. Public contract currently accepts subject/body only; clients cannot submit their own plan rules as authority.

## Increment 3: OpenAPI and durable local messaging

`api/openapi.yaml` is the canonical wire schema. Pinned oapi-codegen 2.5.1 generates Go contracts; openapi-typescript 7.13.0 generates mobile wire types. Regenerate with `scripts/generate-contracts.sh`. HTTP request/response tests load and validate the specification and exercise real handlers with a temporary real store.

TDD failures observed before implementation: missing store; missing confirmation/block errors; missing replay conflict; changed stored text accepted; returned check slices mutated history; missing HTTP persistence endpoints; process E2E returned 404 before isolated startup/data flags were implemented. Each was corrected and rerun successfully.

Coverage includes restart persistence, family scope, warning confirmation, blocked sends, actor-scoped command keys, payload conflicts, concurrent duplicate commands, canceled requests, storage failure without publishing memory state, detached result snapshots and hash-chain verification on reopen. API-process E2E builds and launches the binary on an isolated loopback port, sends, restarts, retries, verifies exactly one record and checks conflict/block responses.

Passed: `go test -race ./...`, `go vet ./...`, `go build ./...` before final increment commit; `go test ./e2e` independently passed. Local JSON is single-process, synthetic-data storage, not production encrypted storage or an immutable legal archive. Hashes lack an external trust anchor and do not prevent an attacker rewriting the entire file. Atomic replacement covers process restart, not a claimed guarantee against every power-loss/filesystem failure.

User explicitly disabled authentication for local testing. X-Local-Parent chooses Alex/Jordan and grants no verified identity. API enforces loopback binding; use synthetic data only. Production identity and tenancy remain pending.

Xcode 26.6 and iOS 26.5 runtime installed. Created iPhone 17 Pro Max simulator DBB452DC-726A-478E-9992-B9B80E774381. First-boot migration and native build are in progress; this is not native acceptance yet.
