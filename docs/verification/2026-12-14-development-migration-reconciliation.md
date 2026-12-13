# Development migration reconciliation — 14 December 2026

[Deploy development run 49154912786](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49154912786/job/151210075112)
passed tests/builds, then stopped before API release when migration verification
failed. Safe Lambda logging correctly withheld internal database error detail.

Read-only diagnosis used the existing SSO development identity in AWS account
737498657979 / ap-south-1 and a dedicated SSM forward on local port 15449 through
i-08f00ced94e55a24f to the dedicated co_parenting database. TLS and exact
co_parenting_migrator role were verified. Credentials stayed in memory.

Main contained 14 canonical migration files; the live ledger contained those 14
with unchanged checksums plus 0014_calendar_connections.sql. No canonical entry
was missing or modified. Read-only `cmd/verify-database` reproduced the exact
migration-ledger count mismatch. No live DDL or record mutation was used to diagnose
or repair this drift, and the verifier was not loosened.

Restored the already-applied migration from the separate calendar working copy,
only after its bytes matched the live checksum:
`5124746b3f51ba0a1789c89ac70665ced72b8ded01d10beca5d65abab23c789c`.
The original working copy, staged and untracked calendar changes were untouched.
Only the required SQL and schema verification are included; calendar routes,
providers, mobile changes and API scopes are not part of this fix.

TDD: a fresh isolated PostgreSQL test failed because canonical verification omitted
the already-applied calendar schema. After restoration it passed. A separate
adverse test then showed worker credential-table SELECT was accepted; adding
calendar projection/privilege/trigger verification made that test pass. Regression
coverage also keeps arbitrary extra ledger entries, direct app queue insertion,
disabled triggers, modified history and other existing privilege drift rejected.

All isolated `go test -race -tags=integration ./...` suites passed using owned
container cg-migration-tests-20261214 on loopback port 55489; no live development
data was used as a test fixture. Read-only live `cmd/verify-database` then passed
with all 15 checksums, 12 schemas, required tables and runtime permissions verified.
The shared `./scripts/check.sh` gate passed, including 243 mobile tests, contract
checks, Go race/vet/build/vulnerability checks, dependency checks, Expo Doctor and
delivery safeguards. The additional database adverse suite also passed. Exact
committed CI/deployment results are tracked by the delivery PR and its main run.
