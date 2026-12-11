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
