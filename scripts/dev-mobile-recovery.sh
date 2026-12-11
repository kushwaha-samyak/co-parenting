#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p .local
python3 - "${CG_RECOVERY_METRO_PORT:-8084}" <<'PY'
import socket
import sys
with socket.socket() as probe:
    probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    probe.bind(("127.0.0.1", int(sys.argv[1])))
PY
recovery_mobile=$(mktemp -d "$PWD/.local/message-recovery-mobile.XXXXXX")
python3 - "$recovery_mobile" <<'PY'
import os
from pathlib import Path
import shutil
import sys

source = Path("apps/mobile")
target = Path(sys.argv[1])

def ignore(_directory, names):
    excluded = {"node_modules", "ios", "android", ".expo", "store", "dist", "coverage"}
    return [name for name in names if name in excluded or name.startswith(".env")]

shutil.copytree(source, target, ignore=ignore, dirs_exist_ok=True)
# Immutable dependency files can share disk blocks without sharing Metro's root/cache.
shutil.copytree(source / "node_modules", target / "node_modules", copy_function=os.link,
                symlinks=True, ignore=shutil.ignore_patterns(".cache"))
print(f"Recovery mobile source: {target}", flush=True)
print(f"Run acceptance with CG_RECOVERY_MOBILE_ROOT='{target}'", flush=True)
PY
cd "$recovery_mobile"
export EXPO_PUBLIC_API_URL="http://127.0.0.1:${CG_RECOVERY_PROXY_PORT:-8082}"
export EXPO_PUBLIC_AUTH_MODE=off
export EXPO_NO_DOTENV=1
exec npm start -- --localhost --port "${CG_RECOVERY_METRO_PORT:-8084}" --clear
