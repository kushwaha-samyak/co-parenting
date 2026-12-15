# iPhone launch and Android parity — 16 December 2026

Base commit: `3278c87`; changes were uncommitted when verified.

## Changes

- `expo-build-properties` with `ios.enableSceneSupport`. Built with Xcode 27, the
  app crashed at launch on iOS 27 because it had not adopted the UIScene life cycle.
  Expo SDK 58 includes this, so the setting can be removed after that upgrade.
- Add event and Care requests have the header back arrow. Event, care request and
  parenting document drafts share `useDiscardDraft`: the arrow and Android Back both
  ask before losing a draft, and neither leaves while a save is unresolved.
- `StatusText` announces status messages to VoiceOver. React Native live regions
  only work on Android.

## Checks run

- `npm run typecheck`: passed. `npm run lint`: 0 errors, 5 existing warnings.
- Full Jest suite with `jest-expo/ios`: 68 suites / 351 tests passed.
- With `jest-expo/android` (not a project gate): 62 of 68 suites passed. Four fail
  because the tests do not mock the Android notification module; the others are the
  unchanged `client.test.ts` and `TabButton.test.tsx`.

## iPhone simulator

iPhone 18 Pro, iOS 27.3, Xcode 27.3, debug build, synthetic auth-off mode and an
isolated loopback API. The app launched and stayed open. Opened and captured:
[Today](ios-android-parity-2026-12-16/ios-today.png),
[Add event](ios-android-parity-2026-12-16/ios-add-event.png),
[Care requests](ios-android-parity-2026-12-16/ios-care-requests.png), settings,
parent titles, parenting approach, messages, calendar, co-parenting and support.

## Later run: both platforms

iPhone 18 Pro simulator (iOS 27.3) and AVD `cg_pixel_api35` (Android 15, text size
1.5), synthetic auth-off mode, one shared isolated loopback API.

- 23 screens were opened by deep link on both. 22 showed the same features and data.
- `/gallery` crashed on both without an account. It now asks the adult to sign in.
  Signed-out `/setup` drew text under the status bar; it now has the page header and
  back arrow. Both were reopened on both platforms:
  [signed-out pages](ios-android-parity-2026-12-16/signed-out-records-setup.png).
- Android Back on an Add event draft asked before discarding, and Keep editing kept
  the text. The event saved on Android then appeared in the iOS calendar.
- The yellow iOS warning is development-only: "Cannot connect to Expo CLI", from the
  live-reload connection to Metro.
- `npm run typecheck` passed; `npm run lint`: 0 errors, 5 warnings; full Jest suite:
  69 suites / 353 tests passed.

## Not verified

- Signed-in mode on either platform, including photos, invitations and push.
- On iPhone: pressing the new arrow, the discard prompt, VoiceOver, the keyboard,
  camera, file upload, enlarged text, signed-in mode and push notifications.
- The Maestro flows and `./scripts/check.sh`.
