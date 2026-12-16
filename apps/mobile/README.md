# Common Ground mobile

Expo SDK 57 / React Native 0.86.3, Expo Router, TypeScript, NativeWind v4 and TanStack Query. The current increment implements the native messaging foundation and safety shell. Calendar, Family and remaining prototype journeys are still in development; see the [full plan](../../docs/delivery-plan.md).

Start the Go API in another terminal: `cd services/api && go run ./cmd/api` from the repository root. In this directory run `npm ci`, then `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer npm run ios -- --device 'iPhone 17 Pro Max'`. Generated ios/android directories are ignored; configure native behavior through app.json.

The API defaults to loopback port 8080 (Android emulator uses 10.0.2.2). `EXPO_PUBLIC_API_URL` can select another local development URL; it contains no credentials. No authentication is used in this synthetic local build.

Checks: `npm run typecheck`, `npm run lint`, `npm test` (iOS modules), `npm run test:android` (Android modules), `npx expo-doctor`, and `npx expo export --platform ios --output-dir .expo/verification-export`.

Native E2E: with the API, Metro and installed app running on the booted iPhone simulator, run `./scripts/test-mobile-e2e.sh` from the repository root. It requires the mobile-dev-inc Maestro CLI and Java 17. Override CG_SIMULATOR_ID for another simulator. Tests create uniquely labelled synthetic records, verify native restart persistence, warning confirmation, abusive-text replacement and safety actions, then check the exact saved records through the API. Debug output stays ignored under .local. Tests never call emergency numbers or open external support sites.

No real family data, credentials, payments, hosted AI or cloud deployment are used.
