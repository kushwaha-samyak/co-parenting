#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export DEVELOPER_DIR=${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
export CG_E2E_API_PORT=${CG_E2E_API_PORT:-8080}
export CG_E2E_METRO_ADDRESS=${CG_E2E_METRO_ADDRESS:-127.0.0.1:8081}
export EVENT_TITLE="calendar concert $(uuidgen | tr '[:upper:]' '[:lower:]')"
export REQUEST_REASON="Could I take care for the school concert?"
export CARE_DATE=$(python3 -c 'from datetime import datetime,timedelta; from zoneinfo import ZoneInfo; print((datetime.now(ZoneInfo("Australia/Melbourne"))+timedelta(days=7)).date())')
export CARE_DAY_LABEL=$(python3 -c 'from datetime import date; import os; value=date.fromisoformat(os.environ["CARE_DATE"]); print(str(value.day)+value.strftime(" %B %Y"))')
export CARE_MONTH_LABEL=$(python3 -c 'from datetime import date; import os; print(date.fromisoformat(os.environ["CARE_DATE"]).strftime("%B %Y"))')
export CARE_MONTH_NAME=$(python3 -c 'from datetime import date; import os; print(date.fromisoformat(os.environ["CARE_DATE"]).strftime("%B"))')
export CARE_YEAR=${CARE_DATE%%-*}
simulator_id=${CG_SIMULATOR_ID:-DBB452DC-726A-478E-9992-B9B80E774381}
evidence=$(mktemp -d "$PWD/.local/calendar-native.XXXXXX")
export CG_CALENDAR_EVIDENCE=$evidence
python3 scripts/verify-native-calendar.py baseline
for stage in event request agree read-event; do
  maestro test --udid "$simulator_id" --debug-output "$evidence/$stage" \
    -e "METRO_ADDRESS=$CG_E2E_METRO_ADDRESS" -e "CARE_DATE=$CARE_DATE" \
    -e "CARE_DAY_LABEL=$CARE_DAY_LABEL" -e "CARE_MONTH_LABEL=$CARE_MONTH_LABEL" \
    -e "CARE_MONTH_NAME=$CARE_MONTH_NAME" -e "CARE_YEAR=$CARE_YEAR" \
    -e "EVENT_TITLE=$EVENT_TITLE" -e "REQUEST_REASON=$REQUEST_REASON" \
    "apps/mobile/e2e/calendar/$stage.yaml"
  python3 scripts/verify-native-calendar.py "$stage"
done
printf 'Calendar native evidence: %s\n' "$evidence"
