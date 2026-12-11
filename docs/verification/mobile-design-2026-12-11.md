# Shared mobile navigation and login design — 11 December 2026

The user selected a rounded highlighted bottom-navigation design with a gentle expansion on tap and pointer hover. iOS and Android use the same Expo Router tab button, five visible labels, pale green selection background and a small active indicator. Accessibility state identifies the selected screen. Keyboard focus adds an outline; hover/focus never changes selection by itself. The spring animation uses the system reduced-motion preference. Safe-area bottom padding and additional height for enlarged text keep the navigation above system controls.

The shared login screen uses the same paper/forest palette and rounded controls, consistent horizontal padding, a centered content column capped at 480 points, a 280-point illustration that fits narrow phones, and a white rounded sign-in card. The icon-only Google control is preserved, with pointer/focus feedback, loading state, error feedback and duplicate-request prevention. Google-hosted account/verification screens remain provider-owned.

## Verification

TDD: the initial tab-button test failed with a missing component before implementation. The component tests exercise selected/unselected semantics, press and long-press navigation callbacks, and hover/keyboard focus without navigation. iOS and Android roles are covered. Animation is isolated in component tests; these tests do not claim physical animation quality. Existing Google-only login, pending and error tests pass with the new layout.

- Final full mobile `npm test`: 26 suites and 98 tests passed. `npm run typecheck` and `npm run lint` passed.
- `npm exec -- expo-doctor`: 21/21 passed.
- Android: `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer ANDROID_HOME=/Users/samyakrout/Library/Android/sdk JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home npm exec -- expo run:android --device coparenting_story34 --no-bundler` succeeded, installed the Debug APK and opened the app. Gradle reported existing deprecation notices. The first CLI attempts used an unsupported device serial and incompatible port/no-bundler options; the corrected named-device command above passed.
- iOS: the installed Debug app rendered the current JS with the rounded Today and Family selected-tab highlights. Direct computer-use navigation reached Family and Messages; the latter showed New message without Testing as / Switch to Jordan. The local synthetic warning remained honest. Simulator accessibility snapshots were intermittent during navigation transitions; screenshots established the rendered result.
- Android was already in Google account verification during the final read-only screenshot. No phone number, code or other account input was entered by this task, and the provider flow was left untouched. Android navigation/login visual interaction acceptance remains pending beyond the successful native build and shared component checks.
- No real messages, invitations or account changes were performed. The current simulator input and concurrent recovery tests were preserved. The user deferred two-account connection acceptance; see [the checklist](co-parent-connection-2026-12-11.md).

Physical-device hover/animation, large-font runtime, reduced-motion runtime and assistive-technology acceptance remain open. The live tldraw board was not republished.

Final `git diff --check`, atlas/manifest/snapshot JSON parsing and updated domain 01/04 SVG/XML parsing passed. No commits, pushes, pull requests or deployments were created.

## Branded icon and reinstall follow-up

The owner requested the Android branding on the iOS home-screen icon and a restart for sign-in. The iOS-specific icon override pointed to the blue Expo placeholder. Changed only `expo.ios.icon` in `apps/mobile/app.json` to the existing `./assets/brand/icon.png`, matching the root branding and Android leaf mark. No new image was generated or edited. Expo SDK 57 prebuild regenerated the native icon as an opaque 1024×1024 PNG. This true one-line configuration change used existing checks and native-build inspection rather than a new behavioral test.

Passed: `python3 -m unittest scripts.test_mobile_store_config` (4 tests), `npm run typecheck`, `npm run lint`, `npm test` (26 suites, 98 tests), `git diff --check`, and direct PNG size/opacity/config checks.

Android native build/install with the named `coparenting_story34` device passed again. The app was force-stopped and its MainActivity reopened without clearing application data or entering account credentials. Port 8081 is reversed to the authenticated development Metro server. iOS prebuild and build/install/restart evidence follows after completion.

Android follow-up: after the user chose to return to the app and use an existing Google account, the native app was restarted and the focused activity verified as its MainActivity. A read-only screenshot confirmed the aligned Common Ground login screen with the leaf wordmark, illustration, rounded Google sign-in card and privacy footer. No password was revealed, entered, removed or reset. The Google creation/verification flow was not completed by the agent.

iOS follow-up completed: `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer npm exec -- expo prebuild --platform ios --no-install` regenerated the ignored native project through Expo. `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer npm exec -- expo run:ios --device DBB452DC-726A-478E-9992-B9B80E774381 --no-bundler` built and installed successfully (zero errors, one duplicate `-lc++` linker warning). The simulator's RCT_jsLocation was returned to 127.0.0.1:8081 instead of the separate recovery-fixture Metro port.

Computer-use verification confirmed the installed Co-Parenting home-screen icon is the green leaf branding rather than the blue Expo placeholder. Opening it retained the existing account normally. As authorized by the request to log in again, the account menu's Sign out action was used; the settled screen showed the aligned login layout and accessible Continue with Google control. Both native apps were installed/restarted and left ready for the owner's existing Google account. No application data was erased and no Google password was changed. Remote revocation success was not independently asserted.

## Saved photo in the shared header

The generic header icon did not read the saved profile. A component regression test first failed because the saved account photo was absent; it passed after wiring the authenticated profile query into the header. The profile page and account-menu trigger now share account-scoped query options. Saving/removing a photo updates that cache immediately. A second regression test first failed when an image-load error left a broken image; it passes with icon fallback. Additional tests exercise profile removal through the real screen's save path and prevent reuse of the previous account's cached avatar. Four focused suites passed (11 tests). API schemas and stored profile data are unchanged.

The owner clarified that only app reinstallation and a fresh login were requested, with no password reset. Existing Google credentials and the secret file were not read or modified. Final full-suite, reinstall and rendered-photo evidence follow below.

The final avatar checks passed: `npm run typecheck`, `npm run lint`, and the full `npm test` suite (27 suites, 102 tests). Updated atlas JSON/SVG and `git diff --check` passed. Both native Debug artifacts were reinstalled without a native module change; this JS change loads through the authenticated development Metro server. Android was observed at the aligned login screen. A separate active recovery test was controlling the iOS simulator during this follow-up, so the newly rendered avatar was not claimed as verified from that local fixture.

The owner then explicitly requested a complete Android emulator restart and APK startup from scratch for login. The prior Android device was already stopped, so `emulator -avd coparenting_story34 -no-snapshot-load -no-snapshot-save` performed a cold boot without wiping the virtual device. A bounded `sys.boot_completed` check confirmed readiness. The named app is reinstalled and its local app data cleared as requested, then the development Metro port is restored and MainActivity reopened. This clears that emulator app's cached sessions/settings/local drafts while preserving Google browser credentials, the rest of the virtual device, and server-side records. No password reset or secret-file read occurred. Final login-screen observation follows below.

Cold-start acceptance completed: APK install and local app-data reset both returned Success. MainActivity was the focused Android window, and a read-only screenshot confirmed the fresh Common Ground login screen with the Google sign-in button. The emulator is left running on that screen for the owner. No Google password was changed.
