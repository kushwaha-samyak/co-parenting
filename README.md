# Common Ground

Mobile-first co-parenting application, implemented locally with Expo and a Go API.

See [docs](docs/README.md) for the source analysis, business contracts, architecture and full delivery plan. Implementation and native acceptance are in progress. Source prototype behavior is not proof of working AI or persistence.

Run the local API with `cd services/api && go run ./cmd/api` (loopback port 8080). Check it with `go test -race ./...`, `go vet ./...`, and `go build ./...`. The current endpoint is `POST /api/v1/message-checks` with JSON `subject` and `body`; health is `GET /healthz`.

The canonical [OpenAPI specification](api/openapi.yaml) covers checks and immutable local messaging. Regenerate Go/TypeScript contracts with `./scripts/generate-contracts.sh`. `POST /api/v1/messages` takes `subject`, `body`, `confirmed`, plus `X-Local-Parent: alex` (or `jordan`) and a stable `Idempotency-Key`. `GET /api/v1/messages` lists the shared synthetic-family record. There is no authentication in this local build. Do not expose it or use real personal data.

The native app is in [apps/mobile](apps/mobile/README.md). Run all current checks with `./scripts/check.sh`. The [test strategy](docs/testing-strategy.md) tracks unit, integration, contract and E2E acceptance. Native messaging has been exercised against the Go API on iPhone 17 Pro Max; the rest of the prototype remains in progress.
