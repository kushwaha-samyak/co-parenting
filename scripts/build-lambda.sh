#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export GOTOOLCHAIN="go$(awk '$1 == "go" { print $2 }' services/api/go.mod)"
repo_root=$(pwd)
mkdir -p .local/lambda
for command in api migrate signup delivery workflow-start; do
  if [ "$command" = api ]; then source_command=lambda; else source_command=$command; fi
  (cd services/api && CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -trimpath -buildvcs=false -ldflags='-s -w' -o "$repo_root/.local/lambda/bootstrap" "./cmd/$source_command")
  python3 - "$command" <<'PY'
import sys, zipfile
from pathlib import Path
root=Path('.local/lambda')
entry=zipfile.ZipInfo('bootstrap',date_time=(2026,1,1,0,0,0))
entry.external_attr=0o100755 << 16
entry.compress_type=zipfile.ZIP_DEFLATED
with zipfile.ZipFile(root / (sys.argv[1]+'.zip'),'w') as out:
    out.writestr(entry,(root/'bootstrap').read_bytes())
PY
done
rm .local/lambda/bootstrap
