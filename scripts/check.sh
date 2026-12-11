#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
./scripts/check-contracts.sh
(cd services/api && test -z "$(gofmt -l .)" && go test -race ./... && go vet ./... && go build ./...)
(cd apps/mobile && npm run typecheck && npm run lint && npm test && npx expo-doctor)
