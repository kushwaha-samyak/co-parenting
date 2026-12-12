# E03-03 (#34): recover an immutable message send

Implementation and acceptance: 11–12 December 2026. **The synthetic native journey passed on both iOS and Android**, against the same frozen runtime source. Hosted real-family rollout and the rest of MVP 1 remain separate acceptance work.

Archived on 13 December 2026 from the pending worktree. Commands, running services and local paths below describe the original session; they were not rerun or confirmed active during archival. The original iOS capture is retained under `ios-original-device/`; `ios/` contains the later capture from the isolated device.

| Requirement | Evidence |
| --- | --- |
| Persist the approved payload and command identity before HTTP, with explicit retention | `recovery.test.ts` covers origin/account/family separation, protected device-only storage options, maximum Unicode payloads, partial writes and damaged records. `Composer.test.tsx` proves persistence precedes HTTP and failure prevents transmission. [Architecture and retention policy](../architecture/message-send-recovery.md). |
| Replay the original identity/payload; reject changed content after restart | The native runner forwards a real send to its Go/file API, discards the committed response, restarts the API, verifies a changed-payload 409, then observes an identical native retry. Exactly one record remains. |
| Show unknown outcome and resolve the original command before replacement | Both native interruption/restart/retry flows pass. Component tests cover remount recovery, locked editing, no automatic launch send, 401/403/conflict/5xx, unavailable protected storage and acknowledgement cleanup failure. |
| Preserve sender, timestamp, hash and previous hash; reopen durable history | The runner compares the complete committed record before and after API restart and retry. Final native reopen proves recovery is cleared and the message remains visible. Existing file/ledger and concurrent replay checks run under Go's race detector. No court-admissibility claim is made. |
| Recheck account and family boundaries | `client.workspace.test.ts` reproduces workspace switching during token refresh and proves no POST occurs. Transport checks account generation and workspace around retry/response delivery. Stored keys scope API address, verified account and family. Native fixtures explicitly use a synthetic local family. |
| Contracts, architecture and both native platforms | OpenAPI and generated contracts updated; atlas page 04 and a [dated editable snapshot](../architecture/message-recovery-snapshots/2026-12-12/atlas.json) updated. Separate reports, JUnit files and screenshots are retained below. The shared drawing board was not republished. |

## Native evidence

- [iOS report](message-recovery-2026-12-11/ios/report.json), with `interrupt.xml`, `resolve.xml` and `reopen.xml` in the same folder.
- [Android report](message-recovery-2026-12-11/android/report.json), with the same three JUnit files.
- [Native artifact identities and hashes](message-recovery-2026-12-11/artifacts.json): iOS executable/debug library, Android debug APK and isolated API binaries. The installed Android APK was read back and matched the built artifact.
- iOS screenshots: [unknown](message-recovery-2026-12-11/ios/interrupted-send.png), [resolved](message-recovery-2026-12-11/ios/resolved-send.png), [reopened](message-recovery-2026-12-11/ios/reopened-record.png).
- Android screenshots: [unknown](message-recovery-2026-12-11/android/interrupted-send.png), [resolved](message-recovery-2026-12-11/android/resolved-send.png), [reopened](message-recovery-2026-12-11/android/reopened-record.png).

Both reports identify runtime source SHA-256 `e9d2773d2901098d810a345ee6dc55ebfa818d1afa26bebcd91317990b31030e`. The runner hashes sorted runtime TypeScript/TSX/CSS paths and contents, excludes unit-test files, and fails if its frozen source changes during acceptance. Unrelated profile work arriving in the shared worktree was preserved.

## Checks and reproduction

Actually run successfully: `./scripts/check.sh`; `python3 -m unittest discover -s docs/architecture-atlas -p 'test_*.py'`; `python3 -m py_compile scripts/test-mobile-message-recovery.py`; `sh -n scripts/dev-mobile-recovery.sh`; and the native commands below. The completion check passed **27 mobile suites, 102 mobile tests and all 21 Expo Doctor checks**, plus contract drift, Go vet/race tests and delivery-script checks. Its log is `.local/story34-completion-check.log`.

Start `./scripts/dev-mobile-recovery.sh`. It prints a temporary mobile source path, copies current code without dotenv/native build directories/shared generated caches, and starts Metro at `127.0.0.1:8084`. Use that path and explicit dedicated device IDs, sequentially:

```sh
CG_SIMULATOR_ID=<ios-udid> CG_RECOVERY_MOBILE_ROOT=<printed-path> \
  python3 scripts/test-mobile-message-recovery.py
CG_RECOVERY_PLATFORM=android CG_ANDROID_ID=emulator-5566 \
  CG_RECOVERY_MOBILE_ROOT=<printed-path> python3 scripts/test-mobile-message-recovery.py
```

Each runner owns an API at `127.0.0.1:8083`, a fault proxy at `127.0.0.1:8082` and a separate temporary file store. Occupied ports are refused. The proxy forwards the write and reads its committed result **before** closing the client connection. Existing development APIs and stores are preserved. Native storage/network are real, not mocked.

iOS uses explicit Metro launch arguments on every restart. Android uses a debuggable APK, serial-specific adb reverse mappings and the debug app's developer host preference `127.0.0.1:8084`; other developer preferences are preserved. The APK's compiled default port is 8081, checked rather than assumed from the build flag. The APK was built with `:app:assembleDebug -PreactNativeArchitectures=arm64-v8a -PreactNativeDevServerPort=8084`. The dedicated emulator has handwriting input disabled.

Earlier unsuccessful attempts remain in `.local/story34-*.log`. They exposed incorrect Metro selection, native input/startup handling and changes to the originally shared devices. Final evidence uses frozen source, explicit configuration, actual API-readiness checks and unchanged record assertions. Retained reports contain no credential values or private payloads.

## Development deployment and remaining gates

The accepted synthetic store is copied to `.local/story34-demo-family.json` and served by the tested API binary at `http://127.0.0.1:8082`; Metro stays at `http://127.0.0.1:8084`. API logs are `.local/story34-demo-api.log`. [Live readback](message-recovery-2026-12-11/live/report.json) records both native apps reopening against that backend without modifying the record.

PostgreSQL/cloud failure injection, signed-in hosted recovery, real-family retention/contact-policy approval, device loss/uninstall recovery and store distribution are outside this synthetic acceptance. Parent-epic policy/provider/region gates remain required before real-data rollout. No commit, push, production rollout or GitHub issue closure was performed.
