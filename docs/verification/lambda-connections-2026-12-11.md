# Lambda connection cleanup — 11 December 2026

Android Today/profile and Calendar loaded after release 93b80a8. Messages initially failed and recovered through its existing retry. Read-only live verification exposed PostgreSQL SQLSTATE 53300 for the application role; a successful schema verification separately confirmed all seven migration checksums, nine schemas, TLS and restricted role grants.

The API and delivery handlers now close idle connections synchronously before returning to Lambda. No live migration, credential change, role change, connection termination or production rollout is involved. Pooling remains available during the invocation; active concurrency remains bounded by existing database role limits.

Regression command (isolated PostgreSQL 17.12 on localhost:55451):

```sh
TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55451/postgres?sslmode=disable GOTOOLCHAIN=go1.27.5 go test -race -tags=integration ./internal/database -run TestInvocations -count=1
```

Before cleanup: failed with `success invocation retained 1 database slots`. After cleanup: passed, including two pools sharing a single permitted login connection and success/error/cancellation/panic outcomes. Broader checks and post-deployment native acceptance will be recorded in the release PR. Two-account invitations and message delivery remain owner acceptance work; no real invitations or messages were sent.

CI initially rejected the new fixture because its temporary LOGIN role had no password, while the runner requires SCRAM. Deployment stopped before changing live functions. The same failure was reproduced locally by requiring SCRAM for the isolated test roles. The fixture now uses a generated temporary password and server-side PostgreSQL identifier/literal quoting; passwords are neither committed nor printed. The complete real-PostgreSQL integration suite then passed with SCRAM enabled.
