#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export GOTOOLCHAIN="go$(awk '$1 == "go" { print $2 }' services/api/go.mod)"
if [ "$(cat .go-version)" != "${GOTOOLCHAIN#go}" ]; then
  printf '%s\n' 'Align .go-version with services/api/go.mod before running checks.' >&2
  exit 1
fi
go version
./scripts/check-contracts.sh
(cd services/api && test -z "$(gofmt -l .)" && go test -race ./... && go vet ./... && go build ./...)
(cd apps/mobile && npm run typecheck && npm run lint && npm test && npx expo-doctor)
