#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export DEVELOPER_DIR=${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
simulator_id=${CG_SIMULATOR_ID:-DBB452DC-726A-478E-9992-B9B80E774381}
export DOCUMENT_TITLE="Reviewed native plan $(uuidgen | tr '[:upper:]' '[:lower:]')"
maestro test --udid "$simulator_id" --debug-output .local/maestro-documents-reference \
  -e "DOCUMENT_TITLE=$DOCUMENT_TITLE" apps/mobile/e2e/documents/reference.yaml
python3 scripts/verify-native-documents.py reference
maestro test --udid "$simulator_id" --debug-output .local/maestro-documents-apply \
  -e "DOCUMENT_TITLE=$DOCUMENT_TITLE" apps/mobile/e2e/documents/apply.yaml
python3 scripts/verify-native-documents.py applied
maestro test --udid "$simulator_id" --debug-output .local/maestro-documents-care \
  -e "CURRENT_MONTH_LABEL=$(date '+%B %Y')" apps/mobile/e2e/documents/read-care.yaml
