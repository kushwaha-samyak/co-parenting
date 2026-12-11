# API hardening and read-path optimisation — 12 December 2026

## Behaviour

- Hosted routes return `400 invalid_input` for malformed JSON and `413 body_too_large` for oversized bodies; `503` is reserved for dependency failures.
- The hosted router never honours `X-Local-Parent`. Without a verified identity it returns `401 session_required`. Only `cmd/api` enables local actors with `httpapi.WithLocalActors()`.
- Every response carries `X-Request-Id`. One structured log line is written per request. Unmapped errors log route, request ID, error type and SQLSTATE only, never error text or payloads.
- Postgres reads run in a read-only `REPEATABLE READ` transaction, take no household `FOR UPDATE` lock and load only the data they need. Current membership is still checked (`FOR SHARE` is skipped for read-only snapshots). Writes still lock the household row and serialise.
- Reads of an unwritten workspace return empty/404 without creating the household row.
- Cognito userInfo results are cached per token for at most one minute and never beyond token expiry; rejected tokens are not cached.
- `identity.Resolve` reads first and opens a write transaction only for a new user or a changed email.
- Idempotency lookups for messages, document commands and calendar commands share one ledger (`family/ledger.go`).
- A test fails if a migration number is reused; `0006` is allow-listed because both files already shipped.

## Evidence

TDD red/green: 503 on bad JSON, local header accepted by the hosted router, reads blocked behind a writer and household row created by a read all failed first, then passed.

Run on 12 December 2026 against a disposable PostgreSQL 17 instance: `gofmt`, `go build`, `go vet` (also `-tags=integration`) clean; `go test -race -tags=integration ./...` and `go test ./...` passed in every package. `golangci-lint` was not run (installed linter cannot analyse a Go 1.27 module). Not deployed.

## Not changed

Profile photo is still returned as a base64 data URL (changing it alters the API contract). Delivery dispatch fan-out and parallel S3 `Head` are untouched.
