> Historical increment evidence. The later [family-docket verification](2026-12-13-family-docket.md)
> supersedes workspace-sharing copy, counts, native artifact and release status below.

# Gallery native sources — 13 December 2026

Implemented locally in the working tree; no commit, deployment or store release.
Unrelated Groups changes and atlas page 03 evidence were preserved.

Gallery now offers camera capture, system photo albums and the system file picker
on both platforms. Camera permission is requested at use, with Settings recovery
on denial. No broad photo/storage or microphone permission is enabled. Photos
convert to JPEG; PDF/PNG/JPEG/plain-text file imports retain source bytes. Existing
10 MiB validation, private uploads, explicit view-only-by-default workspace grants
and owner-managed permissions remain authoritative. This is not the planned
Moments two-parent consent and processed-media release journey.

## Local verification

- TDD: the camera preparation test initially failed because the source adapter
  did not exist; the Gallery source-button test then failed on missing buttons.
  Both passed after implementation.
- A delayed-picker regression initially uploaded into the previous workspace
  after switching. The new account/workspace lifecycle rejects that result and
  releases its cache copy. The regression passed after the fix.
- Native exception sanitization first exposed the synthetic path marker, then
  passed with fixed actionable picker errors.
- Focused Jest tests cover all source actions, camera denial/Settings, album HEIC
  conversion to JPEG, cancellation, document type selection, conversion failure,
  source-preserving cache cleanup, upload completion, same-command retry,
  navigation cleanup, workspace switching and competing source presses.
  Final focused run: 3 suites / 36 tests passed.
- `npm run typecheck` and `npm run lint` passed. The complete mobile suite passed
  39 suites / 194 tests after the final scope guard. Existing asynchronous React `act` warnings
  appeared in Gallery/FileActions test output; no assertions were skipped.
- `./scripts/check.sh` passed, including generated contracts, Go race tests/vet/
  build/vulnerability checks, dependency audit, mobile checks/Expo Doctor and
  delivery-script tests. Log: ignored `.local/gallery-check-final-2026-12-13.log`.
- Fresh isolated `CI=1 npx expo prebuild --no-install --platform all` succeeded in
  `.local/gallery-native-config-2026-12-13`. Parsed generated iOS Info.plist to
  verify camera/photo purpose strings and absence of microphone permission.
  Parsed Android app/library manifests to verify camera permission inheritance,
  no camera block and explicit blocks for microphone and broad media/storage.
- Initial `expo config --type introspect` against the old ignored Android project
  still found its previous `tools:node="remove"` camera marker. Fresh generation
  passed: existing generated Android projects must be regenerated before building
  this permission change. No tracked native project was edited.
- `npx expo export --platform android --output-dir ../../.local/gallery-android-export-2026-12-13 --max-workers 2` passed for the final source. This is a JS export, not Android native acceptance.
- Atlas page 08 alone was rendered; atlas/manifest JSON and page 08 SVG parsed.
  `git diff --check` passed.

## AWS development and native execution

The existing mobile `.env.local` and EAS profile target
`https://co-parenting-dev.tesserix.app` with hosted authentication enabled.
`GET /healthz` returned HTTP 200; unauthenticated `GET /api/v1/me` returned 401.
No AWS resources or credentials were changed and no backend deployment is needed
for the existing upload/sharing contract.

The Mac initially had Xcode 26.6 but no installed simulator runtimes/devices.
Started `xcodebuild -downloadPlatform iOS` to install the iOS 26.5 arm64 runtime.
Regenerated the ignored iOS project and ran `pod install` successfully. An initial
simulator build could not resolve its destination before runtime installation;
this is not a successful native build or runtime acceptance.

The iOS 26.5 runtime installation succeeded. A dedicated iPhone 17 Pro simulator
`Common Ground Dev` (`F224AF49-61C2-4744-8AA3-FEF450B15C20`) was created and booted.
The native Release build succeeded with Xcode ad-hoc Simulator signing:
`xcodebuild -workspace ios/CoParenting.xcworkspace -scheme CoParenting -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath ../../.local/gallery-ios-derived CODE_SIGN_IDENTITY=- ARCHS=arm64 ONLY_ACTIVE_ARCH=YES -jobs 6 build`.
The initial two-job build was interrupted and resumed incrementally with six jobs.
`codesign --verify --deep --strict` passed. Final Info.plist contains the camera
purpose string; bundled JavaScript contains the AWS dev API/auth URLs and all
three Gallery source actions. The build includes its own JavaScript; Metro is
not required. Artifact: ignored `.local/gallery-ios-derived/Build/Products/Release-iphonesimulator/CoParenting.app`.
`simctl install` succeeded. The runtime's first boot stalled at system-app startup;
shutting down and rebooting this owned simulator preserved the installation and
completed boot in 34 seconds. Launch requests made before the system was ready
failed; opening the visible app icon subsequently started the installed app.
After the first cold startup, `simctl launch` returned the app process and the
native UI visibly reached Google's sign-in page through the hosted authentication
flow. The app and simulator were left open for the owner's testing; no credentials
were entered by the agent. No personal sign-in screenshot is committed.

Verified iOS acceptance: native installation, signed bundled app startup and
Google authorization screen. Authenticated gallery upload/share, camera denial
and real-device camera capture remain unverified in this session. Android native
acceptance remains unverified; its final JS export and fresh permission generation
passed. The simulator cannot establish physical-camera acceptance.
Android has no attached emulator/device; Android runtime acceptance remains open.
A simulator cannot establish physical-camera acceptance. Use synthetic files and
photos for development; no real-family release or provider-login acceptance is
claimed from component tests or previous dated screenshots.
