# Google Play delivery

## Android build memory — 17 December 2026

The signed GitHub APK build exhausted the generated 512 MiB JVM metaspace limit
and then stalled until its 90-minute job timeout. The managed Expo plugin
`withAndroidBuildMemory` now owns generated Gradle memory properties: Gradle uses
a 4096 MiB heap / 1536 MiB metaspace, Kotlin uses a 2048 MiB heap / 1024 MiB
metaspace, and worker concurrency is two. Both JVMs exit on memory exhaustion
without enabling heap dumps. These are build settings, not runtime UI or font
changes. The combined Java ceiling is 8.5 GiB, leaving space on the standard
16 GiB runner for Node, native compilation and the OS.

The app remains generated through Expo; do not hand-edit ignored Android
projects. Managed signing, package/certificate verification and the separate
explicit Play publication workflow remain unchanged. See
[build recovery evidence](../verification/build-recovery-2026-12-17.md).

Current work, 11 December 2026. Co-Parenting uses Common Ground's Google-only native sign-in and private API journey. Apple login is removed at the owner's request. The owner wants a separate Apple organization eventually, but that work is paused; never configure the existing Apple team implicitly.

Google Play target: TESSERIX PTY LTD, developer account `8954783266163102142`. New app: Co-Parenting, Android package `app.tesserix.coparenting`. Expo project: `@tesserix-org/co-parenting`, ID `0f493aa9-2728-42a7-b17f-00a34e224765`. The iOS bundle ID and existing simulator are unchanged.

`apps/mobile/eas.json` prepares signed Android App Bundles with hosted authentication forced on. `play-testing` explicitly targets the existing development API and dedicated public Cognito mobile client; it is a test build profile, not proof of a production backend. The owner selected development-only distribution to invited testers. Production backend work is stopped. The sole submission profile, `internal`, publishes only to the internal testing track; no production submission profile is configured.

Broad image-library, storage, camera, and microphone permissions are blocked. Profile selection uses the system picker; group files use the system document picker. Android device acceptance, real Google callback, persisted photos, and a signed bundle inspection are required before claiming store readiness. The owner requested no additional emulators.

The owner initially requested public release, then explicitly narrowed delivery to development-only testing on 11 December 2026. Upload, Google review submission, and public availability are separate observed states. Record the Play app ID, bundle version and signed build ID, track, review outcome, and installation link as they become available. Do not claim an upload or public availability from a successful JS export or cloud build alone. Account deletion, app access, privacy/data-safety declarations and listing assets must reflect implemented behavior and actual data flows.

CivicLens removal is a separate explicitly requested task. Its package is `app.tesserix.civiclens`, Play app ID `4975894389147404320`. It was unpublished through Advanced settings on 11 December. The pre-change metadata is retained locally in `.local/store-backups/civiclens-2026-12-11/state.json`. The original developer-registration receipt was found in Google Payments, and deletion verification completed without retaining the transaction ID. Google Play confirmed the app is deleted with recovery available until 18 December 2026. Do not confuse CivicLens with other published apps. Keep registration/payment IDs out of source, documentation and chat. Play currently offers a seven-day recovery period after deletion; verify the actual deletion result before claiming completion.


## Automated upload and native build acceptance

For direct Android team testing, `team-testing` inherits the hosted development API and Google authentication configuration from `play-testing`, but uses internal distribution and produces a standalone signed APK. Build with `eas build --platform android --profile team-testing`; this does not submit to Google Play. Share the completed APK or EAS installation URL. Physical-device login and journey acceptance remain separate from build completion.

### GitHub builds for direct installation

`.github/workflows/android-build.yml` (**Build Android APK**) compiles the full native app on an Ubuntu GitHub runner using Java 17, Android SDK tools and pinned EAS CLI 28.2.0 with `--local`. It runs automatically for mobile/build changes on `main` and supports manual dispatch on `main`. Typecheck, lint, mobile tests, Expo Doctor and workflow safeguards precede signing. It uses the existing main-only `google-play` environment and exposes its Expo token only to the build step; the existing EAS-managed Android signing identity is preserved. Pull requests use **Verify**, without signing access.

Each successful run attaches `co-parenting-android-<commit>` for 30 days, containing `co-parenting-dev.apk`, its SHA-256 checksum, Android package/version details and the exact source commit/run URL. Signature verification, package identity and rejection of debuggable APKs precede upload. Download and unzip the artifact from the Actions run, then share the APK or install it on Android 7.0 or newer; Android may require allowing installation from the browser/file manager. GitHub artifact downloads require repository access. This build does not submit to a store. Use the separate **Publish Android internal test** workflow for AAB creation and Play internal submission. Physical iPhone distribution remains pending an explicit Apple Developer team choice. The Simulator workflow below needs no Apple signing account.

On 11 December 2026, the same local EAS build path completed on the development Mac: signed APK 1.0.0 (5), package `app.tesserix.coparenting`, all four Android CPU architectures, minimum SDK 24. `apksigner verify --print-certs` and `aapt dump badging` passed. The local file is `.local/Co-Parenting-team-testing.apk`. Typecheck, lint, 74 mobile tests, 21 Expo Doctor checks, 13 release/workflow tests, `actionlint .github/workflows/android-build.yml`, and `git diff --check` passed.

GitHub acceptance subsequently passed in [run 48735216498](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48735216498), building exact commit `2b4b8c04ff5c08d6e22167a900a83b223e228153`. The first attempt exposed the setup action's obsolete default `tools` package; the workflow now explicitly installs platform-tools, Android platform 36 and build-tools 36.0.0, covered by its regression test. The successful runner passed typecheck, lint, 22 test suites / 73 mobile tests, 21 Expo Doctor checks, workflow/config safeguards, native release compilation, signature/package checks and artifact upload. The matching **Verify** and **Deploy development** runs also passed. Native compilation took 27m47s on the first runner build.

The [downloadable artifact](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48735216498/artifacts/16497827935) contains signed APK 1.0.0 (6), approximately 100 MiB. Its downloaded SHA-256 and signing certificate were independently verified on the Mac; SHA-256 is `81b915f93127d13b8a89f1d27ad9f8d2c78fc102cffe9271eaf1671d58f466ca`. The local copy is `.local/Co-Parenting-GitHub-team-testing.apk`. Physical-device installation, sign-in and journey acceptance remain outstanding.

`.github/workflows/android-play.yml` is a dedicated manual workflow, **Publish Android internal test**, on main only. It never runs on push or completion of Verify. It serializes releases, runs the mobile checks, builds with pinned EAS CLI 28.2.0, and submits only to internal testing. `scripts/mobile_release.py` refuses builds for a different application, Expo project, commit, platform, distribution, ambiguous response or unfinished status; it submits the exact build ID, never `--latest`. A failed build or upload cannot produce a successful receipt. The former automatic run was cancelled; the updated manual workflow is enabled on main. The first release was uploaded by the account owner through Console. After explicit approval, its existing EAS submission identity was granted Co-Parenting-only read app information, inherited read quality information, and release-to-testing permission. No production, financial or admin access was added. Console confirmed the update and the app grant persisted after reopening. A successful automated upload after this grant remains to be observed.

The Console email list **Co-Parenting development testers** contains only `samyak.rout@gmail.com` and `ranjeetSinghKushwaha07@gmail.com`, and was selected and saved on the internal track. Other products' lists were not selected or changed. Internal release 1.0.0 (4) is published and the Console shows **Active** / **Available to internal testers**. The opt-in URL is enabled: `https://play.google.com/apps/internaltest/4700860646952238107`. Google Play propagation can take up to one hour or longer. Real Android installation remains pending.

The requested group `co-parenting@googlegroups.com` returned **Content unavailable** under the signed-in owner account. The owner authorized using just the two email testers for now. No group was created or claimed to be configured. Google Play's [testers API](https://developers.google.com/android-publisher/api-ref/rest/v3/edits.testers) manages Google Groups only; it does not support individual Console email lists. Add future individual testers through the Console list; automatic group management remains deferred until an accessible group and appropriate API credentials are verified.

The main-only `google-play` GitHub environment contains an encrypted EXPO_TOKEN limited to the Tesserix account with VIEW, RUN and PUBLISH permissions; it has no OWN/ADMIN scope. The existing Play submission credential is assigned in EAS, not copied into GitHub or source. No existing credentials were rotated. GitHub's token remains contents-read-only; the Expo secret is available only to the upload step.

First native build `d76761ba-f62f-4e5e-961e-badfd7a2f2c7`, version 1.0.0 (2), failed Android resource linking because splashscreen_logo was referenced without an image in expo-splash-screen configuration. An explicit packaged splash image fixes generation; local Android prebuild now produces five splashscreen_logo density resources. A regression check validates the PNG configuration; the next cloud native build remains the acceptance check for successful resource linking. JavaScript export success alone was not treated as native build success.

Play draft created: app ID `4975190706728269342`, free application, English (Australia), package app.tesserix.coparenting. The owner explicitly approved the Developer Program Policies and US export-compliance declarations at creation. Ads declaration is saved as no ads, reflecting the current implementation. Other store forms and public availability remain incomplete.


## Install and publish another internal test

Use the invited Google account at https://play.google.com/apps/internaltest/4700860646952238107 to opt in, then follow Google Play's installation link. Internal test version 1.0.0 (4) uses the development service. The first unreviewed release can show the package-based temporary name. Direct APK installation is also available from `.local/android-release/co-parenting-dev.apk`; the store upload bundle is `.local/android-release/co-parenting-dev.aab`. Build IDs, checksums and acceptance are recorded in [the dated verification record](../verification/android-internal-2026-12-11.md).

For the next release, open GitHub Actions → **Publish Android internal test** → **Run workflow** → **main**, or run `gh workflow run android-play.yml --ref main`. It builds a new version code and publishes only to internal testing against the dev backend. It does not provision or deploy a production backend. To add individual testers, edit **Co-Parenting development testers** under Play Console → Internal testing → Testers; add the email and save the list. API automation of individual email lists is unavailable; Google Group automation is deferred at the owner's request.

## Store presentation draft — 11 December 2026

The owner requested a cleaner presentation after seeing the temporary package name and default Android artwork. English (Australia) listing copy now uses **Co-Parenting**, the short description **A calmer place to coordinate parenting across two homes.**, and a concise feature description that identifies the development test scope. The matching 512×512 leaf icon and 1024×500 feature graphic were accepted and saved in the Console draft. Editable artwork, exports and copy are retained in [the store asset directory](../../apps/mobile/store/google-play/README.md).

The live internal-test page still uses Google's unreviewed presentation. The Console explicitly states that the temporary name is automatically generated until app setup is complete and the app has been reviewed. At least two authentic app screenshots are still required for the branded listing; remaining setup/review requirements must be completed truthfully before claiming it appears on Google Play. No public track or production backend was enabled.


### Downloadable iOS Simulator build — 12 December 2026

`.github/workflows/ios-build.yml` builds a standalone Release app on `macos-26` for Apple Silicon iOS Simulators. It runs on relevant main pushes or manual dispatch, uses the public development settings from `eas.json`, and uses ad-hoc Simulator signing without Apple account secrets or publication permission. Mobile checks precede Expo prebuild, CocoaPods and Xcode compilation. Bundle ID, Simulator platform, arm64 architecture and the embedded JavaScript bundle are checked before uploading `co-parenting-ios-simulator-<commit>` for 30 days. The archive includes installation instructions, source commit and SHA-256 checksum.

Extract `co-parenting-ios-simulator.tar.gz`, then run `xcrun simctl install booted CoParenting.app` and `xcrun simctl launch booted au.commonground.local` on an Apple Silicon Mac with a booted iOS Simulator. This package cannot install on a physical iPhone. Public physical-device iPhone testing requires an Apple-approved distribution path such as TestFlight; a public IPA alone does not provide that authority. GitHub artifacts still require repository access; anonymous file publication is a separate step.

The gallery main build exposed `src/app/(tabs)/family.test.tsx` as an Expo Router route, pulling the Node-only testing-library logger into the native bundle. The test now lives under `src/features/family`; its UI assertions remain intact. Android export reproduced the failure before the move; all-platform export passed afterward. Local verification passed 36 mobile suites / 162 tests, typecheck, lint, 21 Expo Doctor checks, six workflow tests and actionlint. Native and hosted build results are recorded separately.

The initial Simulator workflow disabled code signing. Its downloaded app reached the welcome screen but could not restore the existing secure session or complete sign-in, while the locally Xcode-signed build immediately restored the same account and live API data. The workflow now retains Xcode ad-hoc signing (`CODE_SIGN_IDENTITY=-`) and verifies the final signature before packaging. This requires no Apple Developer team and grants no physical-device distribution authority.

## Setup/privacy disclosure increment — 13 December 2026

The development APK now requires manual country/state residence and a separate
care declaration plus versioned explicit notice acknowledgement. No native GPS
permission is added. Store Data safety/App Privacy declarations must still be
reviewed against actual user-provided location, account/identity metadata,
workspace content, acceptance receipts, provider flows, retention and current
directory exposure. This task does not submit console declarations or approve
real-family processing. A private signed development artifact and public
preview notices do not establish store/privacy/legal readiness. See
[the privacy architecture](privacy-security.md) and
[dated mobile evidence](../verification/mobile-onboarding-2026-12-13.md).
