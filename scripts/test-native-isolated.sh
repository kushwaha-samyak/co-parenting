#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export GOTOOLCHAIN="go$(awk '$1 == "go" { print $2 }' services/api/go.mod)"
export CG_E2E_API_PORT=${CG_E2E_API_PORT:-8080}
mkdir -p .local
native_run=$(mktemp -d "$PWD/.local/native-e2e.XXXXXX")
(cd services/api && go build -o "$native_run/api" ./cmd/api)
"$native_run/api" -listen 127.0.0.1:$CG_E2E_API_PORT -data "$native_run/family.json" > "$native_run/api.log" 2>&1 &
api_pid=$!
trap 'kill "$api_pid" 2>/dev/null || true; wait "$api_pid" 2>/dev/null || true' EXIT HUP INT TERM
python3 - "$native_run/api.log" "$api_pid" "$CG_E2E_API_PORT" <<'PY'
import json
import os
from pathlib import Path
import sys
import time
import urllib.request

log, pid = Path(sys.argv[1]), int(sys.argv[2])
deadline = time.monotonic() + 20
while time.monotonic() < deadline:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        raise SystemExit("Isolated API stopped before readiness; stop the existing local API before running this test.")
    if log.exists():
        events = []
        for line in log.read_text().splitlines():
            try:
                events.append(json.loads(line))
            except json.JSONDecodeError:
                pass
        if any(event.get("msg") == "local API listening" for event in events):
            with urllib.request.urlopen("http://127.0.0.1:" + sys.argv[3] + "/healthz", timeout=2) as response:
                if json.load(response).get("status") == "ok":
                    break
        if any(event.get("level") == "ERROR" for event in events):
            raise SystemExit("Isolated API could not start; stop the existing local API first. No existing store was changed.")
    time.sleep(0.05)
else:
    raise SystemExit("Isolated API readiness timed out.")
PY
if [ "${1:-messages}" = calendar ]; then
  python3 scripts/prepare-native-plan.py > "$native_run/plan-id"
  ./scripts/test-mobile-calendar.sh
elif [ "${1:-messages}" = documents ]; then
  ./scripts/test-mobile-documents.sh
else
  CG_E2E_PLAN_ID=$(python3 scripts/prepare-native-plan.py)
  export CG_E2E_PLAN_ID
  ./scripts/test-mobile-e2e.sh
fi
printf 'Isolated native test evidence: %s\n' "$native_run"
