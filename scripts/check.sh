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
python3 scripts/check-api-scopes.py
python3 -m unittest discover -s scripts -p test_api_scopes.py
(cd services/api && test -z "$(gofmt -l .)" && go test -race ./... && go vet ./... && go build ./... && go run golang.org/x/vuln/cmd/govulncheck@v1.11.0 ./...)
(cd apps/mobile && npm audit && npm run test:dependencies && npm run typecheck && npm run lint && npm test && npm run test:android && npx expo-doctor)

python3 -m unittest discover -s scripts -p 'test_deploy_development.py'
python3 -m unittest discover -s scripts -p 'test_workflow_contract.py'
python3 -m unittest scripts/test_picker_artifact_source.py

node --test services/api/internal/hosted/tests/*.test.cjs

python3 -m unittest scripts/test_mobile_store_config.py scripts/test_firebase_client.py

python3 -m unittest scripts/test_mobile_release.py scripts/test_mobile_workflow.py
python3 -m unittest scripts/test_android_build_workflow.py
python3 -m unittest scripts/test_mobile_message_recovery.py
