#!/bin/sh
set -eu
export DEVELOPER_DIR=${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}
cd "$(dirname "$0")/../apps/mobile"
# Export explicitly so a hosted .env cannot replace the chosen local target.
export EXPO_PUBLIC_API_URL=${EXPO_PUBLIC_API_URL:-http://127.0.0.1:8080}
export EXPO_PUBLIC_AUTH_MODE=${EXPO_PUBLIC_AUTH_MODE:-off}
# Metro listens on IPv4 only, but iOS tries "localhost" over IPv6. The app then loses
# live reload and shows "Cannot connect to Expo CLI" after a minute, so give booted
# simulators the IPv4 address. The setting stays with the installed local app.
port=8081
previous=
for argument in "$@"; do
  case $argument in --port=*) port=${argument#--port=} ;; esac
  case $previous in --port|-p) port=$argument ;; esac
  previous=$argument
done
if command -v xcrun >/dev/null 2>&1; then
  for simulator in $(xcrun simctl list devices booted 2>/dev/null | sed -n 's/.*(\([0-9A-F-]\{36\}\)) (Booted).*/\1/p'); do
    xcrun simctl spawn "$simulator" defaults write au.commonground.local RCT_jsLocation "127.0.0.1:$port" || true
  done
fi
exec npm start -- --localhost "$@"
