---
name: expo-mobile
description: Build and test Common Ground Expo Router iOS and Android journeys, shared accessible components, scoped sessions and safe native failure recovery.
---

# Common Ground mobile delivery

Read [mobile instructions](../../../apps/mobile/AGENTS.md), the affected product
journey, and current `apps/mobile/package.json`. Use the installed Expo major's
versioned documentation before changing Expo/React Native APIs. The repo uses
Expo Router, TypeScript, NativeWind and TanStack Query; package versions in the
lockfile are authoritative. Use `npx expo install` for SDK-compatible additions.

For API, worker, mobile data-flow and delivery changes, load the repository
[security guardrails](../security-guardrails/SKILL.md) before editing.

## Owners and reuse

- `src/app/`: thin route entries and navigator/provider wiring only. Keep hooks,
  screens and components under `src/features/<journey>` or `src/ui`.
- Reuse `Screen`, `FormScroll`, `FormField`, `Button`, `Checkbox`, `Choice` and
  `TabButton` when applicable. Inspect `tailwind.config.js`, current UI and
  [design evidence](../../../docs/verification/mobile-design-2026-12-11.md)
  before adding tokens or alternate controls. Share real behavior, not a
  universal component with many mode flags.
- The existing API client owns credentials, workspace scope, cancellation and
  transport errors. Generate wire types from canonical OpenAPI. Server domain
  operations remain authoritative for checks, consent, care and entitlement.
- Query keys and asynchronous results must respect account/workspace scope.
  Hide prior-scope content while switching; old requests must not populate a
  replacement account's UI. Use the existing session lifecycle and query owners.

## Native interaction and recovery

Follow [the design system](../../../docs/design/design-system.md) (read its code map first), keep the five tabs and persistent safety actions. Use
accessible roles, labels and selected/disabled states, safe areas, keyboard-aware
forms, at least 44-point targets, enlarged text and reduced motion. Test the
keyboard open and actual platform back behavior. Use virtualized lists for
unbounded records and appropriately sized `expo-image` images.

Show loading, empty, denied, unavailable, stale, pending and retry states where
applicable. Preserve safe work on transient failure. Retrying an unknown write
must reuse the approved payload and stable command key; never create a second
effect because the first response was lost. Do not add blanket offline queues.

Tokens belong in SecureStore. Do not persist sensitive query caches/drafts in
AsyncStorage by default. Follow the existing
[message recovery contract](../../../docs/architecture/message-send-recovery.md)
for approved command storage, identity scoping and retention. New persistence
needs an explicit equivalent lifecycle decision. Local auth-off is synthetic
loopback/emulator mode only; hosted APIs still enforce authentication.

## Build and acceptance

Use npm, matching this repo's lockfile. Local native builds, simulators/emulators
and EAS are permitted development options; EAS publication is separate authority.
Generated `ios/`/`android/` projects are configured through Expo and plugins.
Native dependency/config changes require a rebuilt binary; JS-only refresh/OTA
cannot prove a new native module works. Request permissions at use and handle
denial/cancel without breaking the rest of the app.

From `apps/mobile`: `npm run typecheck`, `npm run lint`, `npm test`, and
`npx expo-doctor` as applicable. Use focused Jest/Testing Library assertions on
observable interaction, plus real native acceptance for the changed critical
journey. Read [test guidance](../../../docs/agent-harness.md) for isolated native runners.
Record API/state readback and separate iOS/Android results, device/runtime and
gaps. Do not erase shared device data or interrupt another test session.
