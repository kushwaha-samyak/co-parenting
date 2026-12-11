# Home header and account menu — 11 December 2026

The requested UI simplifies Today and replaces the always-visible signed-in account controls with a top-right profile icon inside the shared safe area. The dropdown shows the verified session email and active workspace, links to profile and workspaces/files, and the existing sign-out operation. A backdrop, close control and native back request dismiss it. Help and Quick exit remain visible. The local unauthenticated prototype has no account menu. Today replaces the promotional card with a short introduction.

The session API, profile API, persistence and authorization contracts are unchanged. Sign out still clears the query cache and uses the existing SecureStore/session revocation implementation. No live sign-out was performed during layout verification.

## Component and static checks

TDD: `npm test -- --runTestsByPath src/features/auth/HostedGate.test.tsx` first failed because Sign out was visible before opening the menu. The updated component passed after the implementation. Disclosure, verified identity/workspace display, profile and workspace navigation, backdrop/close dismissal and sign out are exercised through rendered controls.

- `npm test -- --runTestsByPath src/features/auth/HostedGate.test.tsx src/features/auth/HostedGate.local.test.tsx src/features/profile/ProfileScreen.test.tsx`: 3 suites, 7 tests passed.
- `npm exec -- eslint src/features/profile/AccountMenu.tsx src/features/auth/HostedGate.tsx src/features/auth/HostedGate.test.tsx src/features/auth/HostedGate.local.test.tsx src/ui/Screen.tsx 'src/app/(tabs)/index.tsx'`: passed after import ordering correction.
- `npm run typecheck`: passed. An earlier attempt encountered a Buffer type error in a concurrently edited messaging recovery test; the subsequent current-workspace check passed.
- `npm exec -- expo-doctor`: 21/21 checks passed.
- `git diff --check`: passed.
- The affected atlas domain 03 was rendered with `docs/architecture-atlas/render.py`'s `render` function; atlas/manifest JSON and SVG/XML parse checks passed. The live tldraw board was not republished.

Final full `npm test`: 23 suites and 86 tests passed. Final `npm run lint`: passed without warnings.

An initial full `npm test` run had 22 suites passing and one failure in the concurrently edited `messages/Composer.test.tsx` recovery test (expected Response lost; recovery state was null). Initial `npm run lint` passed with a warning in the concurrently edited messaging recovery test. These findings did not require changes to the account-menu implementation.

## Native acceptance

`DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer npm exec -- expo run:ios --device DBB452DC-726A-478E-9992-B9B80E774381 --no-bundler` succeeded and installed/launched the updated Debug app. The build had zero errors and one duplicate `-lc++` linker warning. The existing Metro server initially reported a stale dependency-resolution error; restarting it with `npm start -- --localhost --clear` rebuilt the bundle successfully.

Computer-use verification on the signed-in iPhone 17 Pro Max / iOS 26.5 confirmed:

- Today clears the notch and displays the top-right profile icon, concise introduction, care card, message action, shared-record count and short development note.
- Tapping the profile icon opens a top-right dropdown with the actual verified email and workspace, Your profile, Workspaces and files, Sign out and a close control.
- Your profile opens the existing profile screen, which loads the signed-in name, email and saved photo. Back returns to Today.
- Reopening and closing the dropdown restores Today with Help and Quick exit visible.

No account data, photos or messages were modified and live sign-out was not performed. Component tests cover the sign-out callback and backdrop dismissal. Android, large text, screen reader and physical-device acceptance have not been performed.

`apps/mobile/e2e/auth/account-menu.yaml` retains the native flow. Maestro attempts against the old embedded binary and during the cold Metro rebuild did not complete successfully; they are not claimed as passing automated E2E. The completed native interaction evidence above is from direct computer use.
