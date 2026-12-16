# Scenario test coverage: 16 December 2026

Local verification of the mobile app and API, based on `main` at `ad9a8a1`.
This document was written after every check below had passed.

## Results

| Check | Result |
| --- | --- |
| `npm test` (iOS modules) | 77 suites, 504 tests passed |
| `npm run test:android` (Android modules, new) | 77 suites, 504 tests passed |
| `npm run typecheck` | Passed |
| `npm run lint` | 0 errors; 5 existing import-order warnings |
| `npx expo-doctor` | 21 of 21 checks passed |
| `npm audit`, `npm run test:dependencies` | 0 vulnerabilities; 6 tests passed |
| Go format, race tests, vet, build, `govulncheck` | Passed; no vulnerabilities found |
| `go test -count=1 -race -tags=integration ./...` | Passed against disposable PostgreSQL |
| Contract, deployment, workflow and release script tests | Passed |
| `./scripts/check.sh` (all of the above except SQL) | Exit 0 |

Mobile coverage from the iOS run, excluding generated files:

| Measure | Before | After |
| --- | --- | --- |
| Lines | 77.54% | 88.26% |
| Branches | 77.41% | 83.45% |
| Functions | 67.20% | 80.91% |

## Scenarios added

- **Sign-in:** success, cancel, provider error, missing verifier or refresh
  token, unreadable stored session, session retry and leaving a revoked family.
- **Events:** validation limits, save and return, rejected and uncertain saves,
  unavailable rules, day filters, and care and event outages.
- **Care requests:** no applied plan, request, agreement, blocked wording,
  rejected and uncertain results, and retry with the original command.
- **Google Calendar:** connect, mismatched or foreign return links, denied or
  cancelled permission, preferences, phone reminders and disconnect.
- **Documents:** load failure, applied and reference labels, and replacing the
  applied version.
- **Access review:** required checks and expiry, denial, independent decision,
  uncertain retry, withdrawn case and failed role check.
- **Families and files:** invitation revocation, load recovery, refused files,
  interrupted uploads, verified saved uploads and HTTPS-only file links.
- **API client:** every exported operation is checked against an OpenAPI path,
  its method, escaped identifiers and idempotency key.

## Test corrections

No application code changed. The first Android run failed six suites because
the tests assumed iOS: four loaded a native notification module, one expected
the iOS tab role, and one expected the iOS local API address. The deployment
tests also built a 401 response without a body, which Python 3.9 cannot close.
The assertions were kept in each case.

## Device check

Run with synthetic data against the local API, without authentication:

1. On the Android emulator (`cg_pixel_api35`), Alex reviewed and sent a care
   request for 22 December, then Jordan agreed to it.
2. The API returned the request as `agreed`, version 2, and the care calendar
   assigned that night to Jordan.
3. The iPhone 18 Pro simulator showed the same agreed request and calendar.

The iPhone check was read-only. The synthetic records were removed afterwards.

## Not verified

- Signed-in journeys on a device. Google sign-in, calendar connection, uploads,
  invitations and access review use mocked providers or API calls in the mobile
  tests.
- Physical devices, store builds, push delivery and the hosted environment.
