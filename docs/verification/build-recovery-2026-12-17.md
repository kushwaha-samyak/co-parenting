# Build/deployment recovery — 17 December 2026

The owner requested investigation of the failed development and google-play
environment badges. The current owner instruction is to keep this repository
public; it supersedes the earlier temporary-public/private restoration request.
Billing and spending settings were not changed. The source/history publication
scan found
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
The corrected signed APK has since passed hosted compilation and independent
verification; final receipts are recorded below.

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
release, new paid service, subscription or app-owned backup was introduced.
The repository remains public. Native runtime acceptance is recorded separately
from successful build/deployment checks.

## Verified shipping-source builds

For main ff0116d1a43d70d982312b53d349c6d933d234f0:

- Verify 49950843185 and Deploy development 49950843165 passed.
- Android APK 49950843186 passed. Downloaded artifact checksum matched its
  receipt: `64fc5f1a8dd9b58b6c9e322aaed96b3c9e2b64bd39ac8b3facd071e61c9260ba`.
  Independent `apksigner verify` passed with the existing release signer;
  `aapt dump badging` confirmed app.tesserix.coparenting and no debuggable flag.
  Programmatic resource comparison confirmed the replacement Firebase key is
  present and the revoked key absent, without displaying either value.
- iOS Simulator 49950843103 passed. Downloaded archive checksum matched its
  receipt: `8537da8467c7e0a7b7281bde4d8a8d5533bc201ca0e0b8c4eb0363fc346e5286`.
  Independent plist, `lipo -archs` and `codesign --verify --deep --strict`
  checks confirmed au.commonground.local, iPhoneSimulator, arm64 and valid signing.

Protected machine-readable receipts remain outside the repository. Independent
AWS verification matched deterministic local ZIP hashes to all five existing
development functions (API, migrate, google-signup, delivery, workflow-start),
reported Active/Successful, health 200 and anonymous session 401. No new schema
migration or production/store publication was performed. Later merged E2E-only
changes do not change the shipped mobile runtime or backend source.


## Manual native builds — owner update

The owner clarified that feature development must not automatically build iOS
or Android and that native builds must not gate PRs. Both build workflows now
use workflow_dispatch only; pushes, PRs and merges do not trigger them. The
repository's actual required status-check rule is verify only and was not
changed. Shared verification remains automatic.

A manual iOS run can select a feature branch directly. A manual Android run
starts from main with source_ref selecting the feature branch/tag/commit.
This preserves the existing main-only google-play signing environment without
changing its policy or credential settings. APK receipts/artifact names record
the actual checked-out source commit, separately from the workflow commit.
See [the harness commands](../agent-harness.md#manual-native-builds).

The unnecessary automatic normal iOS build 49961980598 was cancelled after this
clarification. The previously verified successful native artifacts above remain
valid for their recorded source. Explicit picker acceptance 49961307646 remains
a separate manually requested runtime test, not a PR gate.

Regression tests first failed on the remaining push triggers; after removal,
eight workflow safeguards and three picker-source tests passed. YAML parsing,
relative documentation links and git diff --check passed.
