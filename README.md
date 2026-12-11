# Common Ground

Mobile-first co-parenting application, implemented locally with Expo and a Go API.

Start with [product context](docs/product-context.md) and [docs](docs/README.md)
for business contracts, design sources, architecture and delivery evidence.
Implementation and native acceptance are in progress. Source prototype behavior
is not proof of working AI or persistence.

AI contributors: read [AGENTS.md](AGENTS.md) and the
[agent harness guide](docs/agent-harness.md). Portable skills under `.agents/skills/`
cover mobile, Go, design, testing, security, data and issue delivery. No personal
skill installation is required. The [modular API layout decision](docs/architecture/repository-layout.md)
records the requested `api/<service-name>` and single-image target separately
from the working `services/api` module and Lambda development delivery.

The project targets Go **1.27.5**. Start the local API with `./scripts/dev-api.sh` (loopback port 8080), and run `./scripts/check.sh` for contract, API and mobile verification. Repository Go scripts select the exact toolchain from `services/api/go.mod`; `.go-version` supports version managers. For manual Go commands, use `GOTOOLCHAIN=go1.27.5 go ...` so a newer Homebrew compiler is not selected. Health is `GET /healthz`.

The canonical [OpenAPI specification](api/openapi.yaml) owns implemented HTTP
contracts. Regenerate Go/TypeScript contracts with `./scripts/generate-contracts.sh`.
Local synthetic mode uses `X-Local-Parent: alex` (or `jordan`) and stable
`Idempotency-Key` command replay. It is loopback-only and unauthenticated; do not
expose it or use real personal data. The separate hosted development mode uses
verified identity/workspace authority and PostgreSQL; see
[AWS development architecture](docs/architecture/aws-development.md) and dated
verification for actual deployment/acceptance, rather than inferring it from code.

The native app is in [apps/mobile](apps/mobile/README.md). Run all current checks with `./scripts/check.sh`. The [test strategy](docs/testing-strategy.md) tracks unit, integration, contract and E2E acceptance. Native messaging has been exercised against the Go API on iPhone 17 Pro Max; the rest of the prototype remains in progress.

Start native local testing without sign-in with `./scripts/dev-mobile.sh` after
`./scripts/dev-api.sh`. The launcher selects `EXPO_PUBLIC_AUTH_MODE=off` and the
loopback API explicitly. The shared connection configuration rejects auth off
for remote URLs; `auto` identifies local versus remote targets and `on` marks
authentication required. Keep `.env.local` consistent when using other Expo
commands, then fully reload after a mode change. Hosted sign-in has a separate
[identity/session journey](docs/architecture/google-mobile-auth.md). Local suites
use the existing iPhone 17 Pro Max sequentially; Android needs separate acceptance.
