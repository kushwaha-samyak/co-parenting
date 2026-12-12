# Native gallery packages — 12 December 2026

Mobile source: `5456a2ec91779cc748e5dfb1304c5e124cd3b21c`. Main `df2863e761a1d8c0bcc6ff10911dd7e9e5da909a` contains identical mobile source, plus the concurrent optional CloudFront API increment and corrected Simulator signing workflow. The original dirty checkout was preserved; the existing clean `/private/tmp/co-parenting-agent-main` worktree was rebased onto remote main.

## Fix and local checks

The Android release bundle first reproduced the Node `console` resolution failure caused by a testing-library import from `src/app/(tabs)/family.test.tsx`. Moving the existing test outside Expo Router's route directory fixed the release export without changing the app journey.

Commands actually run from `apps/mobile`: `npm ci`, `npm test -- --runTestsByPath src/features/family/FamilyRoute.test.tsx`, `npx expo export --platform all --output-dir ../../.local/mobile-release-green --max-workers 2`, `npm run typecheck`, `npm run lint`, `npm test`, and `npx expo-doctor`. Results: all-platform export passed; 36 suites / 162 tests passed; typecheck/lint passed; Expo Doctor 21/21. `python3 -m unittest discover -s scripts -p 'test_*workflow.py'` passed six tests; `actionlint .github/workflows/ios-build.yml` and `git diff --check` passed. The signing safeguard first failed with `CODE_SIGNING_ALLOWED=NO`, then passed with `CODE_SIGN_IDENTITY=-`.

Native Release builds used the existing isolated `.local/mvp1-workspace-runtime` with current mobile source and identical dependency lockfiles. Android `./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --max-workers=2 --console=plain` passed after downloading missing Maven dependencies; the offline attempt correctly failed on uncached artifacts. Connection/read timeouts were bounded at 10 seconds during the successful retry. The generated local version code was set to 19 to update the emulator's version 18. The release APK was aligned, re-signed with the existing EAS-managed identity, and verified with `apksigner` and `aapt`; it is not debuggable. Temporary downloaded signing credentials were removed after signing.

`xcodebuild -workspace ios/CoParenting.xcworkspace -scheme CoParenting -configuration Release -sdk iphonesimulator -destination id=DBB452DC-726A-478E-9992-B9B80E774381 -derivedDataPath <owned-local-derived-data> CODE_SIGN_IDENTITY=- -jobs 2 build -quiet` passed. `codesign --verify --deep --strict` verified the copied local app. Both packages contain their JavaScript and use the authenticated development API, not Metro or a synthetic API.

## Native acceptance

- Android `emulator-5566`, package `app.tesserix.coparenting`: installed with `adb install -r`, preserving app data and the existing signer. Existing authenticated account loaded live Today data; a subsequent sign-out and fresh Google login passed on the local APK (29 seconds). Gallery navigation, name search, unmatched results, photo/all filters and both directions of name/size/type sorting passed. Detail name/type/size/date/owner and Open/Download controls passed; opening the existing synthetic Android text file displayed its expected contents from S3.
- iOS 26.5, iPhone 17 Pro Max Simulator `DBB452DC-726A-478E-9992-B9B80E774381`, bundle `au.commonground.local`: local signed Release restored the existing account and live Today data. The same gallery control assertions and file details passed; opening the existing synthetic iOS text file displayed its expected contents from S3.
- Initial file-opening automation failed; final flows wait for the native modal animation and match the complete browser text including surrounding whitespace. Final iOS and Android document flows passed. No file bytes, sharing grants, invitations or family records were changed in these gallery checks.
- The first downloaded iOS workflow artifact disabled signing and failed secure-session restoration/sign-in. The [supplied failure screenshot](../architecture/snapshots/2026-12-12-ios-simulator-signin-failure.png) is preserved unchanged. The workflow now retains Xcode ad-hoc Simulator signing and verifies its signature before packaging. [Corrected GitHub run](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48936328412) passed. Its downloaded archive checksum and signature were verified; it was installed unchanged and passed sign-out, fresh Google login and authenticated Today readback. The locally built app was then reinstalled with app data retained.

The first Android re-login check began while the external document browser was foregrounded and failed its account-menu precondition. Restarting the app before checking the menu fixed the harness; the complete sign-out/re-login flow then passed.

Raw account screenshots, native hierarchies, Maestro flows/JUnit reports, and package manifests/checksums remain in ignored `.local/mobile-gallery-release-2026-12-12` or `.local/mobile-builds/2026-12-12`. They are not committed.

## Handoff and limits

Local packages are in the original checkout's `.local/mobile-builds/2026-12-12`: `co-parenting-dev.apk`, `CoParenting.app`, `co-parenting-ios-simulator.tar.gz`, `common-ground-local-testing.zip`, checksums, manifest and installation instructions. ZIP integrity and the package hashes were checked. The APK targets arm64 Android. The iOS archive is a Simulator app and cannot install on physical iPhones. Physical iPhone testing requires an authorised Apple distribution route such as TestFlight. Source remains private; GitHub artifacts require repository access, and anonymous public publication awaits the downloads-repository/source-visibility choice.

Hosted Verify and Deploy development passed for `df2863e`; the corrected iOS build passed and its runtime sign-in was verified. Android GitHub run `48934826573` remained in native compilation at handoff; local Android native acceptance above is complete and is not presented as a completed hosted build.
