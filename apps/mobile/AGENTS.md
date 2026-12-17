This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Owner typography preference

Preserve the established compact, readable typography and calm visual design.
Do not change default font sizes or the owner's active emulator font/display
settings without explicit approval. Accessibility support must continue to
respect other users' system preferences; do not disable text scaling. Run
enlarged-text checks on hosted or already-isolated test devices, without
changing the owner's active emulator or creating another local emulator.

## Design system (mandatory, owner-controlled)

All mobile UI must follow [`docs/design/design-system.md`](../../docs/design/design-system.md).
Read it first, use only its tokens and `src/ui` components, and open your final
message by stating the work follows it. Do not add raw hex colours, font sizes,
radii, shadows, themes or fonts, and do not edit the design system, `tailwind.config.js`,
`src/global.css` or `src/ui/theme.tsx`; those are owner-only. If the task needs
something the system lacks, stop and ask. The typography preference below still applies.

## Repository skills and component ownership

Follow root `AGENTS.md` and load `.agents/skills/expo-mobile/SKILL.md` and
`.agents/skills/ux-workflow-quality/SKILL.md` from the repository root for mobile
work. Read `docs/product-context.md` and the relevant product/design references.
Reuse controls in `src/ui`, compose journey-specific components under
`src/features`, and keep `src/app` route entries thin. Shared API transport and
generated wire contracts belong in `src/api`; domain policy remains server-owned.
Do not persist sensitive caches/drafts in plaintext or add an offline write queue
without an approved scoped retention/replay contract.

## Cross-platform delivery

Implement every mobile story for both iOS and Android. Run the applicable native
journey on both platforms and record separate acceptance evidence; a pass on only
one platform does not complete the story.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Local `expo run:ios` / `expo run:android`, simulators/emulators, databases and
Docker/Colima are also authorised for requested development. EAS is an option,
not a hosted-only requirement; publication still needs task authorisation.

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Hosted Google identity

Consult `docs/architecture/google-mobile-auth.md` for the dedicated mobile OAuth client and current session/photo journey. Keep credentials in SecureStore, refresh single-flight, preserve sessions during temporary outages, and prevent old-account responses from replaying under a replacement account. Adding a photo picker requires a native rebuild. Do not report real-provider E2E acceptance from mocked OAuth tests.

## Development privacy gate

Load `.agents/skills/security-guardrails/SKILL.md` from the repository root for
every API/mobile data change, alongside the stack skill. Keep personal data and
raw exception/provider/native diagnostics out of logs. No new paid development
services or app-owned cloud backups/snapshots. Shared infrastructure ownership and
named destructive-action approvals remain binding.
