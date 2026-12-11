#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export DEVELOPER_DIR=${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}
export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
if [ -d /opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home ]; then
  export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
fi
simulator_id=${CG_SIMULATOR_ID:-$(xcrun simctl list devices booted -j | python3 -c '
import json, sys
matches = [device for group in json.load(sys.stdin)["devices"].values() for device in group if device.get("state") == "Booted" and device.get("name") == "iPhone 17 Pro Max"]
if len(matches) != 1:
    raise SystemExit("Boot one iPhone 17 Pro Max, or set CG_SIMULATOR_ID explicitly.")
print(matches[0]["udid"])
')}
export CG_E2E_SUBJECT="Local e2e $(uuidgen | tr '[:upper:]' '[:lower:]')"
set -- apps/mobile/e2e/messages.yaml apps/mobile/e2e/moderation.yaml apps/mobile/e2e/safety.yaml
if [ -n "${CG_E2E_PLAN_ID:-}" ]; then
  set -- "$@" apps/mobile/e2e/plan-awareness.yaml
fi
maestro test --udid "$simulator_id" \
  --debug-output .local/maestro --format junit --output .local/maestro/results.xml \
  -e "E2E_SUBJECT=$CG_E2E_SUBJECT" "$@"
curl --fail --silent -H 'X-Local-Parent: jordan' "http://127.0.0.1:${CG_E2E_API_PORT:-8080}/api/v1/messages" | python3 scripts/verify-mobile-e2e.py
