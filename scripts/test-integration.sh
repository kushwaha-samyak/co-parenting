#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../services/api"

# Pull requests and Dependabot run the same suite without repository secrets.
if [[ ${GITHUB_EVENT_NAME:-} == pull_request || ${GITHUB_ACTOR:-} == 'dependabot[bot]' || -z ${GITHUB_ACTIONS:-} ]]; then
  POSTGRES_PASSWORD=$(openssl rand -hex 32)
fi
if [[ ! ${POSTGRES_PASSWORD:-} =~ ^[a-fA-F0-9]{64}$ ]]; then
  echo 'Configure TEST_POSTGRES_PASSWORD as 32 random bytes in hex.' >&2
  exit 1
fi
export POSTGRES_PASSWORD
container=$(docker run --detach --rm --env POSTGRES_PASSWORD --publish 127.0.0.1::5432 \
  postgres:17.7-alpine@sha256:bb377b7239d2774ac8cc76f481596ce96c5a6b5e9d141f6d0a0ee371a6e7c0f2)
trap 'docker rm -f "$container" >/dev/null' EXIT
port=$(docker port "$container" 5432/tcp)
export TEST_DATABASE_URL="postgres://postgres:$POSTGRES_PASSWORD@${port}/postgres?sslmode=disable"
unset POSTGRES_PASSWORD
for attempt in {1..50}; do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres -q; then
    go test -race -tags=integration ./...
    exit 0
  fi
  sleep 1
done
echo 'Test PostgreSQL did not become ready.' >&2
exit 1
