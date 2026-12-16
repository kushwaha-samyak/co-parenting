# Build/deployment recovery — 17 December 2026

The owner requested investigation of the failed development and google-play
environment badges, then explicitly authorised temporary public visibility to
run the workflows and restoration to private when they finish. Billing and
spending settings were not changed. The source/history publication scan found
28 candidates, reviewed as synthetic test values, SHA-256 artifact hashes and
the documented restricted Firebase client API key; no unresolved finding was
published. Reports remain redacted and untracked in `/private/tmp`.

## Original failure and retry evidence

Main `ad9a8a1` had failed before its commands ran: GitHub reported account
payment/spending restrictions. macOS arm64 jobs additionally could not acquire
a hosted runner. After the authorised temporary visibility change:

- Verify run 49601288428 passed after a Docker Hub 429 retry.
- Deploy development run 49601288632 passed. Deployment targets AWS account
  737498657979, ap-south-1, the existing co-parenting-development Lambda functions.
  Independent API metadata reported Successful, health returned 200, and the
  unauthenticated session probe returned 401. No new API/schema change was part
  of the rerun; the prior successful main and ad9a8a1 have the same API sources.
- iOS Simulator build 49601288469 passed.
- Android APK run 49601288631 reached compilation, exhausted metaspace and was
  cancelled at its 90-minute limit. The log reported a 2 GiB heap / 512 MiB
  metaspace, a failed Kotlin compilation and repeated Metaspace errors in RMI
  threads. It did not produce a verified APK.

## Android correction

The Expo-managed withAndroidBuildMemory plugin applies deterministic,
idempotent Gradle properties, preserving unrelated properties/comments:

- Gradle heap 4096 MiB, metaspace 1536 MiB.
- Kotlin heap 2048 MiB, metaspace 1024 MiB.
- Two workers, with ExitOnOutOfMemoryError on both JVMs. Heap dumps remain off.

The bug was reproduced in the real failed job before the fix. A red/green plugin
test verifies memory beyond the exhausted limit, bounded combined JVM memory,
fail-fast behavior, preservation and idempotence. `npx expo config --type
introspect --json` confirmed all three effective generated properties. No ignored
native project was hand-edited and no ABI, signing, app UI or font was changed.

`npm test`: 70 suites / 363 tests passed. Typecheck, lint (existing warnings
only), Android workflow/store safeguards and `git diff --check` passed.
The corrected signed APK run remains to be verified after this change reaches
main; do not treat config/unit checks as a successful release build.

## Isolated iOS acceptance infrastructure

The event-picker acceptance job is read-only, has no cloud/store credentials and
uses a loopback synthetic API. macOS 26 arm64 capacity failed to acquire a runner.
A macOS 15 attempt failed Expo Doctor because Xcode 26.3 is below SDK 57's required
26.4. The corrected optional acceptance path uses the documented standard/free
public-repository macos-26-intel runner with Xcode 26.6 and its x86_64 simulator
architecture. Main simulator builds still use macos-26/arm64. Both package and
architecture are verified before artifact upload. Enlarged text is exercised
only on this isolated hosted simulator; the owner's active emulator stays at
its original 1.0 font scale.

The separate Google Play publication workflow was not dispatched. No production
release, new paid service, subscription, app-owned backup or credential change
was introduced. Final native/build results and private-visibility readback will
be appended after the remaining checks finish.
