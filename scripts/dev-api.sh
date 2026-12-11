#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export GOTOOLCHAIN="go$(awk '$1 == "go" { print $2 }' services/api/go.mod)"
cd services/api
exec go run ./cmd/api "$@"
