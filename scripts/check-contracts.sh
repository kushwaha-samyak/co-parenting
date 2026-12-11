#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export GOTOOLCHAIN="go$(awk '$1 == "go" { print $2 }' services/api/go.mod)"
contract_tmp=$(mktemp -d)
trap 'rm -rf "$contract_tmp"' EXIT HUP INT TERM
(cd services/api && go run github.com/oapi-codegen/oapi-codegen/v2/cmd/oapi-codegen@v2.5.1 -generate types -package contract ../../api/openapi.yaml) > "$contract_tmp/go.gen.go"
npx --yes openapi-typescript@7.13.0 api/openapi.yaml -o "$contract_tmp/types.gen.ts"
cmp "$contract_tmp/go.gen.go" services/api/internal/contract/types.gen.go
cmp "$contract_tmp/types.gen.ts" apps/mobile/src/api/openapi.gen.ts

(cd services/api && go run ./cmd/specgen ../../api/openapi.yaml) > "$contract_tmp/spec.gen.go"
cmp "$contract_tmp/spec.gen.go" services/api/internal/contract/spec.gen.go

(cd services/api && go run ./cmd/hostedspec) > "$contract_tmp/openapi.dev.json"
cmp "$contract_tmp/openapi.dev.json" api/openapi.dev.json
