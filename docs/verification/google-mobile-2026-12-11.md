# Google mobile integration — 11 December 2026

Scope: Google only. Apple deliberately deferred. Architecture: [Google mobile identity](../architecture/google-mobile-auth.md).

## Observed configuration

- AWS SSO identity: `samyak.rout@gmail.com`, account `737498657979`, `tesserix-development`, `ap-south-1`.
- Cognito pool `ap-south-1_Sde6bD5PO` (`co-parenting-development`). Mobile public client `1j9v5gp3c2s1lurvgodf25quu9`, Google only, callback `commonground://auth`.
- CLI readback confirmed `openid email profile`, 3650-day refresh validity, rotation enabled, 60-second retry grace; no native explicit authentication flows.
- Google provider readback confirmed profile scope and name/picture mapping. Existing credentials were retained privately, without output or rotation.
- Chrome console project `co-parenting-517401`, signed in as the project owner. Branding saved with `/about`, `/privacy`, and `tesserix.app`; both public links returned HTTP 200. Audience visibly **In production** after explicit owner approval.
- Desired Cognito changes are represented in the owning `aws-foundation/products/co-parenting/development/main.tf` and `scripts/configure-co-parenting-google.py`. `terraform validate -no-color` passed; no broad Terraform apply was used.

## TDD and local acceptance

- Reproduced refresh network failure clearing the session, then passed after preserving retryable credentials.
- Reproduced 403 clearing sign-in and 401 missing refresh/retry; both regressions now pass.
- Reproduced a late 401 replaying an old request under another account; generation guard prevents replay.
- Photo validation tests initially failed on missing behavior; now prove JPEG normalization and Google origin restrictions.
- PostgreSQL schema regression tests first failed on missing photo ownership/grant verification; verifier now rejects excess ownership updates and missing insert grants.
- `./scripts/check.sh`: Go 1.27.5, generated contracts, race tests, vet/build/vulnerability scan, mobile typecheck/lint, 69 tests/21 suites (two additional picker cancellation/save-failure tests also passed afterward), Expo Doctor 21/21, workflow/deployment and Swagger tests passed.
- `python3 .local/run-calendar-sql-tests.py ./internal/httpapi ./internal/identity ./internal/database`: passed against isolated PostgreSQL scratch databases using the restricted runtime role. Verified reopened photo state, own-account isolation, fake owner rejection, missing identity, invalid image, Google selection/unavailability, remove/restore and SQL ownership/data constraints.
- Existing iPhone 17 Pro Max simulator reused: `DBB452DC-726A-478E-9992-B9B80E774381`; no additional simulator created.

## Pending acceptance

The full PostgreSQL integration suite and ARM64 Lambda build passed. The native build completed with zero errors on the original simulator; Continue with Google reached accounts.google.com through the system authorization sheet. Migration 0006 live acceptance, exact-commit workflows, and actual Google-to-native callback/photo upload acceptance are still being completed. Unit/mocked provider tests are not real Google E2E evidence. Android was not run because the owner requested one existing iOS simulator only.

Dependency limitation: `npm audit --omit=dev` reports 28 pre-existing transitive findings (25 moderate, 3 high), including the Expo Router → query-string → decode-uri-component chain. The suggested registry fix upgrades the Expo major; it was not applied blindly to the SDK 57 app. The Go vulnerability scan passed.

## Integrated release

Integrated main commit `f5c340a` without overwriting concurrent work. Its durable delivery migration occupies 0005, so the already-approved profile-table migration is numbered 0006 with unchanged SQL content. The combined database has nine domain schemas and six migrations. The isolated release passed the full Go/PostgreSQL integration suite, contract and application checks, mobile tests, and Expo Doctor. Google/Cognito source configuration was committed and pushed in aws-foundation as `eb4ce81`.

The welcome screen now uses the Common Ground palette, a shared-care illustration, serif headline, and accessible icon controls. Google handles login/signup; Apple is explicitly disabled and labeled coming soon. Native visual checks confirmed the redesign and the Google authorization launch. Real account authentication and profile upload still need the owner to complete Google sign-in in the existing simulator.
