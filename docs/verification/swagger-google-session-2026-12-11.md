# Swagger Google session verification — 11 December 2026

The release preserves the calendar and local-auth changes already merged upstream.
The existing authorized AWS integration is included because its hosted boundary,
user/workspace session and schema migration were not yet recorded in the app repo.
No credentials or raw cloud state are retained here.

Observed locally:

- Regression before implementation: every untagged operation failed the feature
  grouping check; four initializer tests failed on the previous initializer.
- `./scripts/check.sh`: passed contract regeneration, Go race/build/vet and
  vulnerability checks, mobile typecheck/lint/Jest/Expo doctor, three deployment
  order tests and four Swagger session tests.
- `TEST_DATABASE_URL=<isolated local PostgreSQL> go test -race -tags=integration ./...`:
  passed actual SQL migrations, private users, group invitations/revocation,
  persisted actor identity and private-file metadata authorization tests.
- `actionlint`: passed both pinned workflows.
- `./scripts/build-lambda.sh`: built API/migration/signup ARM64 artifacts.

The API spec groups every operation into a described feature. Session tests cover
same-cookie reads/writes, rejected foreign-origin writes, expiry, docs subject and
email restrictions, UI session failure and no automatic operation replay. S3
boundary tests use fake object storage; they do not certify live uploads.

Deployment and browser acceptance are recorded after the verified release. Google
public audience publishing, broad native acceptance, Android and live S3 upload
acceptance remain outside this docs verification.

Live acceptance found a missing runtime role privilege for `SELECT FOR SHARE` on
membership rows. The earlier identity/storage tests used the admin connection;
they now use `SET ROLE co_parenting_app` through an isolated runtime pool. The
regression failed with SQLSTATE 42501 before migration 0003. The forward migration
grants UPDATE only on membership creation/group update timestamps to permit row
locks, and tests deny authority-key and audit rewrites. Applied migrations 0001
and 0002 are unchanged.

Observed in live Swagger after correction, signed in as `samyak.rout@gmail.com`:

- `GET /api/v1/session`: HTTP 200, actual user email and private workspace.
- `POST /api/v1/message-checks`: HTTP 200 for a synthetic, non-persisted preview.
- No manual token input or Authorization header was needed; the HttpOnly session
  was reused. The expired session produced HTTP 401 and a Google sign-in link;
  Google sign-in restored successful GET/POST testing.
- All seven feature groups and operation IDs were visible, with manual
  authorization controls removed. The second user's interactive Google login has
  not been exercised in this browser; its subject/email allowlist is unchanged.

The subsequent form editor adds five actual React component tests, including
Swagger state feedback/reset, typed scalar serialization, nested objects/arrays,
and disabled preview. Its updated assets use content-derived versions. Hosted
handler tests verify asset load order and serving. Live form acceptance is recorded
after deployment.
