# Mobile dependency security — 11 December 2026

Scope: the five open Dependabot alerts in `apps/mobile/package-lock.json`.
No screen journey, domain ownership, native capability, or API contract changes.

| Alerts | Dependency | Resolution |
| --- | --- | --- |
| #29, #30 | decode-uri-component 0.2.2 | 0.5.1; query-string CommonJS/default interop patch |
| #31, #32 | minimatch 10.2.6 | Modern consumers use 11.0.12; unaffected version 3 consumers retain their API |
| #33 | glob 7.2.3 | 14.0.9; Jest default-export interop patches and test-exclude 7.0.2 |

The existing Expo 57 / React Native 0.86 / Jest 29 stack is retained. The pinned
compatibility patches and their removal conditions are documented in
[`apps/mobile/patches/README.md`](../../apps/mobile/patches/README.md).

## Reproduced before fixing

- `npm audit --json`: 30 reported vulnerable dependency nodes, cascading from
  the three affected packages and five advisories.
- `node --test scripts/dependency-security.test.cjs`: malformed query decoding
  exceeded the bounded child-process deadline; escaped `!secret.txt` matched an
  unrelated filename; Jest's glob returned an explicitly ignored file when its
  root directory contained braces.
- Plain dependency overrides exposed the expected CommonJS/ESM interop breaks
  in query-string and Jest. The full app suite also rejected the ESM decoder
  until its transformation was enabled through the inherited Expo Jest preset.

## Local acceptance

- `npm ci`: clean installation applies all three patches automatically.
- `npm audit`: **zero vulnerabilities**, including development dependencies.
- `npm run test:dependencies`: all five consumer/security regressions pass.
- `npm run typecheck` and `npm run lint`: pass.
- `npm test -- --coverage --collectCoverageFrom=src/features/calendar/labels.ts
  --coverageThreshold='{"./src/features/calendar/*.ts":{"lines":0}}'`: all
  22 suites / 73 app tests pass. The glob-shaped coverage threshold exercises the
  patched reporter; the selected file has 100% coverage.
- `npx expo-doctor`: all 21 checks pass.
- `npx expo export --platform all --max-workers 2
  --output-dir /tmp/co-parenting-dependabot-export`: Android and iOS Hermes
  bytecode plus web static routes export successfully.
- `python3 -m unittest scripts.test_android_build_workflow
  scripts.test_mobile_release scripts.test_mobile_workflow
  scripts.test_mobile_store_config`: all 13 release/workflow checks pass.
- `actionlint .github/workflows/android-build.yml
  .github/workflows/android-play.yml` and `git diff --check`: pass.

The Verify workflow and both Android delivery workflows now run `npm audit` and
the dependency regression suite. GitHub checks and the alert rescan are verified
separately during merge. Bundle exports are not physical-device installation or
real-provider sign-in acceptance.
