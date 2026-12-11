# Common Ground

Mobile-first co-parenting application, implemented locally with Expo and a Go API.

See [docs](docs/README.md) for the source analysis, business contracts, architecture and full delivery plan. Implementation and native acceptance are in progress. Source prototype behavior is not proof of working AI or persistence.

The project targets Go **1.27.5**. Start the local API with `./scripts/dev-api.sh` (loopback port 8080), and run `./scripts/check.sh` for contract, API and mobile verification. Repository Go scripts select the exact toolchain from `services/api/go.mod`; `.go-version` supports version managers. For manual Go commands, use `GOTOOLCHAIN=go1.27.5 go ...` so a newer Homebrew compiler is not selected. Health is `GET /healthz`.

The canonical [OpenAPI specification](api/openapi.yaml) covers checks and immutable local messaging. Regenerate Go/TypeScript contracts with `./scripts/generate-contracts.sh`. `POST /api/v1/messages` takes `subject`, `body`, `confirmed`, plus `X-Local-Parent: alex` (or `jordan`) and a stable `Idempotency-Key`. `GET /api/v1/messages` lists the shared synthetic-family record. There is no authentication in this local build. Do not expose it or use real personal data.

The native app is in [apps/mobile](apps/mobile/README.md). Run all current checks with `./scripts/check.sh`. The [test strategy](docs/testing-strategy.md) tracks unit, integration, contract and E2E acceptance. Native messaging has been exercised against the Go API on iPhone 17 Pro Max; the rest of the prototype remains in progress.

Start native local testing without sign-in with `./scripts/dev-mobile.sh` after `./scripts/dev-api.sh`. The launcher exports `EXPO_PUBLIC_AUTH_MODE=off` and the loopback API explicitly. The shared connection configuration rejects auth off for remote URLs; `auto` identifies local versus remote targets and `on` marks authentication required. Keep `.env.local` consistent with these local settings when running other Expo commands, then fully reload the app after a mode change. Hosted sign-in is a separate development increment; this published prototype remains local and synthetic. Native suites use the existing iPhone 17 Pro Max sequentially.
