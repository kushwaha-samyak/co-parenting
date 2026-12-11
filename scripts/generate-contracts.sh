#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export GOTOOLCHAIN="go$(awk '$1 == "go" { print $2 }' services/api/go.mod)"
(cd services/api && go run github.com/oapi-codegen/oapi-codegen/v2/cmd/oapi-codegen@v2.5.1 -generate types -package contract ../../api/openapi.yaml > internal/contract/types.gen.go)
npx --yes openapi-typescript@7.13.0 api/openapi.yaml -o apps/mobile/src/api/openapi.gen.ts

(cd services/api && go run ./cmd/specgen ../../api/openapi.yaml > internal/contract/spec.gen.go)

(cd services/api && go run ./cmd/hostedspec) > api/openapi.dev.json
