# PostgreSQL calendar and development delivery — 11 December 2026

Target: AWS account 737498657979, ap-south-1, dedicated co_parenting database on the existing shared development RDS. The API/migration functions use vpc-0bdd0f13b1cb22fdd and the existing product subnets. Operator identity was verified through tesserix-development SSO; the invalid default profile was not used. No production database or unrelated schema is targeted.

Migration 0004 adds calendar.events, calendar.swaps and calendar.commands with native enums, normalized dated fields, verified-subject/message/document foreign keys, indexes and restricted grants. The document-command actor constraint now accepts verified subjects. Applied SQL 0001–0003 is unchanged. This is additive and forward-only: hold the prior API on migration failure, then correct forward; do not drop event/decision history to roll back code.

TDD first failed on missing verified-actor support and schema verification. Real SQL tests exposed a local-only document-command actor check. A regression also proved SELECT could conceal a missing INSERT grant in a combined privilege expression; the verifier now requires both independently. PostgreSQL 17.7 tests use the actual restricted runtime role and cover exact reopen/replay, concurrent agreement, real subjects, self-approval, revoked/replacement members, spoofed workspace headers, cross-workspace reads, injected commit failures and retry recovery. Fixtures create/drop only their own random local databases.

Commands run: Go 1.27.5 race integration tests over all packages, plus ./scripts/check.sh: contracts, Go race/vet/build, govulncheck, mobile typecheck/lint, 62 tests/19 suites, Expo Doctor, delivery-order and Swagger tests. No vulnerabilities found. Evidence: .local/sql-integration-final.log and .local/sql-check.log. Test credentials were supplied privately, never printed or committed.

The migration executable checks current database and exact migrator role before hosted DDL. It then verifies the four canonical checksums, fourteen required tables across seven schemas, constraints and runtime grants before reporting success. API upload occurs only after that result. The read-only verify-database command uses the same verifier through TLS and scoped roles.

Run 48713441348 failed at AWS OIDC. GitHub reports immutable prefix repo:kushwaha-samyak@367607038/co-parenting@1491954692, while IAM expected the old mutable prefix. AWS CLI updated the existing co-parenting-development-deploy role to the exact immutable development subject, preserving its audience and scoped permissions. Desired trust is represented in aws-foundation. The previous trust is retained under ignored .local/aws-oidc-trust-before.json. Workflow retry and final live SQL acceptance are recorded after observation.

API AGENTS.md now references PostgreSQL, Go, distributed-systems, security, testing and cloud skills and requires migration/runtime-role tests, target verification, checked schema acceptance and successful automatic development delivery.

OIDC acceptance: retry 2 of workflow 48713441348 completed successfully, including role assumption and development deployment. A failing workflow regression also exposed path filters that skipped some main pushes. The release removes that filter: every main push automatically runs checks, integration tests, build, scoped OIDC authentication, migration and API update. Two workflow contract tests cover trigger completeness, step ordering, non-cancellation, main/development boundaries and absence of static AWS keys.

The isolated release passed full checks with 52 mobile tests/16 suites (excluding unrelated unfinished native-auth work), real PostgreSQL integration tests across all packages, two workflow-contract tests, actionlint and atlas regression/rendering. A failing SQL constraint regression accepted a timed Travel event before the native all-day Travel constraint was fixed; it then passed.

## Observed hosted acceptance

Release `882e995` completed [Verify](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48716324271) and [Deploy development](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48716324282) successfully after an automatic main push. The original failed OIDC run 48713441348 also passed on retry 2. No static AWS credentials or wildcard trust were added.

A read-only, certificate-verified SSM connection through the existing development NAT host checked the actual `co_parenting` database as both `co_parenting_app` and `co_parenting_migrator`. Canonical migrations 0001–0004, fourteen required tables, native calendar constraints, immutable record/DDL/ledger denials and expected grants all passed. Verified schemas: calendar, communication, family, identity, migration, parenting and storage. Existing records were not used as fixtures or replaced. The owned tunnel was closed after inspection.

API, migration and signup Lambda configurations report Successful, and all three CodeSha256 values exactly match the locally tested ARM64 ZIP artifacts. Anonymous HTTPS GET /api/v1/session returns 401. [Sanitized live schema evidence](sql-live-2026-12-11.json) retains only deployment/schema metadata and canonical checksums. No credential, session token or application payload is retained.
