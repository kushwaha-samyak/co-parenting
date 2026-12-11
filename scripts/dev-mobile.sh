#!/bin/sh
set -eu
export DEVELOPER_DIR=${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}
cd "$(dirname "$0")/../apps/mobile"
# Export explicitly so a hosted .env cannot replace the chosen local target.
export EXPO_PUBLIC_API_URL=${EXPO_PUBLIC_API_URL:-http://127.0.0.1:8080}
export EXPO_PUBLIC_AUTH_MODE=${EXPO_PUBLIC_AUTH_MODE:-off}
exec npm start -- --localhost "$@"
