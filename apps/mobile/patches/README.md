# Expo 57 dependency compatibility

The dependency overrides in `package.json` resolve the December 2026 Dependabot
alerts without changing the Expo SDK or Jest major version. Run a full `npm ci`
with development dependencies; `postinstall` applies these patches through
`patch-package --error-on-fail`.

- `query-string` 7 expects the URI decoder itself from `require()`. Patched
  `decode-uri-component` 0.5.1 exports an ESM default. The one-line patch uses
  that default while retaining Expo Router's query parser API. Jest's config
  also transforms this ESM dependency, preserving Expo's preset exclusions.
- Jest 29's runtime and coverage reporter expect a default export from `glob`.
  Patched `glob` 14 provides named exports and marks its CommonJS entry as
  `__esModule`. The two one-line patches retain Jest's synchronous glob calls.
- `test-exclude` 7 replaces version 6's callback-only glob integration. It keeps
  Istanbul's constructor, `shouldInstrument`, `globSync`, and async `glob` API
  while supporting modern glob/minimatch exports.

The `minimatch@>=7` override preserves version 3 for ESLint consumers of its
older callable API; that version is outside these advisory ranges. Modern
consumers use 11.0.12, also avoiding the newer cache-key advisory affecting
11.0.6–11.0.9.

`npm run test:dependencies` exercises real query parsing, a bounded malicious
query, literal pattern escaping, absolute ignore rules under a brace-containing
directory, Istanbul's sync/async exclusion, and Jest's sibling-module reporting.
`scripts/check.sh` and both Android delivery workflows run it and `npm audit`
before building. The mobile coverage run exercises the patched reporter too.

Remove each patch and its override once the relevant Expo/Jest upstream supports
the fixed dependencies directly. Re-run clean installation, dependency tests,
the app suite with coverage, Expo Doctor, and native bundle exports when changing
these compatibility patches.

## Private image diagnostics — 13 December 2026

`expo-image+57.0.5.patch` keeps Android image failure events/logs static and removes
Glide root-cause logging that can contain private names and signed source URLs.
Cache-read diagnostics also exclude keys and exception text. Glide verbosity
cannot be enabled through `EXPO_ALLOW_GLIDE_LOGS` in this application.

Expo 57 can use a precompiled Android image artifact. The tracked
`expo.autolinking.android.buildFromSource` entry in `package.json` forces the
patched `expo-image` source into the actual binary. The dependency-security suite
checks the resolved autolinking configuration, rather than just the JSON setting.

With local Android tooling and an Expo-generated Android project, run
`./scripts/test-android-image-privacy.sh` from the repository root. Its Robolectric
unit test executes the real Kotlin failure callback and inspects Android Logcat
through ShadowLog using synthetic private markers. This is native unit evidence,
not a full iOS/Android app/device acceptance run. A new Android binary is required;
an OTA JavaScript update does not install this privacy patch. No hosted build,
paid service or cloud backup is needed for the test.

## Opening link recorded before mount — 17 December 2026

On Android, Expo Router looks up the opening link while its first screen is still
rendering. If the link arrives before that screen mounts, React drops the update
and shows "Can't perform a React state update on a component that hasn't mounted
yet". `expo-router+57.0.32.patch` holds the link and records it on mount. Links
that arrive later behave as before. `expo-router-initial-link.test.tsx` reproduces
the early link and fails without the patch. This is JavaScript only, so no new
native build is needed.
