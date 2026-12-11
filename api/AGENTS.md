# Canonical API contracts

Root instructions apply. `openapi.yaml` is the canonical HTTP schema for the
mobile app and Go API. The running Go module is currently `services/api`;
[the layout target](../docs/architecture/repository-layout.md) is staged, not an
instruction to create a competing backend here.

Before changing a contract, read the affected domain rules, actual router/handler,
server authority checks and mobile consumer. Specify bounded input, legal state
transitions, errors, scope, versions and command replay where applicable. Do not
publish proposed roadmap endpoints as implemented routes.

Run `./scripts/generate-contracts.sh` from the repository root after editing
`openapi.yaml`, then `./scripts/check-contracts.sh` and affected API/mobile checks.
Generated Go/TypeScript files and `openapi.dev.json` must not be edited manually.
Verify actual request/response payloads through the real handler, including denials
and unavailable capabilities; generation alone is not integration acceptance.
