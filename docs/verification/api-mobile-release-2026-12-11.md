# API and mobile development release — 11 December 2026

Requested scope: commit, push, merge and deploy the current API changes, then integrate the Android and iOS apps for owner testing. The release is isolated in `/tmp/co-parenting-api-mobile-20261211` on `release/api-mobile-20261211`, based on `14ef0786c3df2cf70828ff3b954dc0c784bd9f0f`. The original working directory, index and unrelated documentation changes are preserved.

## Behavior

The API consistently derives the actor/workspace from verified sessions, restricts synthetic actor fallback to explicit loopback fixtures, centralizes validation/error mapping and emits safe request metadata. Identity resolution and PostgreSQL reads avoid unnecessary writes and household locks. Commands retain their locked transaction, exact idempotent replay and ledger ownership. Verified Cognito userInfo is cached by a token digest for at most one minute and never past token expiry; membership remains checked on every request.

Mobile integration uses the existing authenticated development API, scoped approved-message recovery, co-parent invitation/acceptance, account-specific profile-photo caching and the shared iOS/Android navigation/login design. The iOS native icon uses the existing Android leaf branding. No real messages, invitations, passwords or production changes are part of release verification.

## Preflight and local checks

- Active AWS profile: `tesserix-development`; verified account `737498657979`, region `ap-south-1`. The invalid default profile is not used.
- Development API: `https://co-parenting-dev.tesserix.app`. Intended functions are `co-parenting-development-api`, `co-parenting-development-migrate`, `co-parenting-development-google-signup`, `co-parenting-development-delivery` and `co-parenting-development-workflow-start`. Infrastructure is unchanged.
- Dedicated database: `co_parenting` on shared development RDS, reached read-only through the existing SSM NAT host. Both restricted roles and TLS were verified. All seven existing migration files match the live ledger; no migration files changed and no new migration is introduced. Historical duplicate 0006 filenames are already applied and remain unchanged.
- Verified schemas: activity, reliability, calendar, communication, family, identity, migration, parenting and storage. Required tables/constraints, runtime permissions and immutable-record/DDL/ledger denials passed.
- `./scripts/check.sh`: passed contract regeneration, Go formatting/race/vet/build/vulnerability checks, zero npm vulnerabilities, dependency checks, TypeScript, lint, 102 mobile tests/27 suites, Expo Doctor 21/21, deployment/workflow, Swagger and mobile-release tests.
- `GOTOOLCHAIN=go1.27.5 TEST_DATABASE_URL=<isolated-local-postgres> go test -race -tags=integration ./...`: passed all packages on an owned PostgreSQL 17.12 instance at loopback port 55451. Fixtures use real restricted roles, isolated scratch databases, concurrency, revocation, replay and persistence failures. No integration fixture points to the live database.
- `AWS_PROFILE=tesserix-development GOTOOLCHAIN=go1.27.5 go run ./cmd/verify-database -tunnel-port 55440`: passed read-only live schema/role/checksum verification.
- The observed prior main deployment for `14ef078` is successful. The new release must pass its exact-head Verify and automatic Deploy development workflows after merge. No active deployment is cancelled or interleaved. Artifact hashes and the anonymous/authenticated boundaries are checked after deployment before claiming success.

Local logs and build artifacts remain under the isolated worktree's ignored `.local/`. Credentials, tokens and application payloads are not retained in this report. The merged PR description and exact-commit workflow runs retain final rollout evidence. Two distinct Google-account invitation/message acceptance remains deferred to the owner, as requested.

The first branch CI run (`48786556223`) exposed a cold-runner timing race in the recovery test: its synchronous initial render began the one-second field query before storage hydration and lazy input rendering completed. Recovery fixtures now use the testing library’s async render/unmount APIs, keeping the payload/replay assertions unchanged and adding no retries or sleeps. A cold-cache focused run, TypeScript/lint and the full repository gate passed locally after the correction. The exact-head CI is required again before merge.

Before merge, a workspace-only node_modules symlink was caught in the branch index and removed. Dependency ignore rules now also cover symlinks, and the release worktree uses its own clean npm ci installation. No dependency folder or machine-local dependency path is part of the final release tree.
