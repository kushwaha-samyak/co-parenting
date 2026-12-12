#!/bin/sh
set -eu
task_root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
if [ ! -f "$task_root/apps/mobile/android/gradlew" ]; then
  printf '%s\n' 'Generate the local Android project with Expo before running this local native test.' >&2
  exit 1
fi
cd "$task_root/apps/mobile/android"
./gradlew :expo-image:testDebugUnitTest \
  --tests expo.modules.image.events.GlideRequestListenerPrivacyTest \
  --init-script ../scripts/image-privacy-tests.gradle --console=plain "$@"
