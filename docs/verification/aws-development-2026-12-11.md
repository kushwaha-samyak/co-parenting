# AWS development verification — 11 December 2026

## Source and target

Application: `kushwaha-samyak/co-parenting`, main. Infrastructure:
`tesserix/aws-foundation`, commits `ac7ec14` and `5f7d761`, both on main with
successful focused hosted checks. Account `737498657979`, region `ap-south-1`;
shared VPC `vpc-0bdd0f13b1cb22fdd`; RDS `development-shared-postgres`, physical
resource `db-3JVMXNZ43HN2PRVLUOVJWQSAQU`. No RDS replacement, deletion,
production change, data copy or existing credential rotation occurred.

## Local checks observed

- `./scripts/check.sh`: contract generation comparison; Go 1.26.12 race tests,
  vet/build; pinned `govulncheck@v1.11.0`; mobile TypeScript, lint, 33 Jest tests
  in 11 suites; Expo doctor 21/21; three deployment safety tests all passed.
- `TEST_DATABASE_URL=... GOTOOLCHAIN=go1.26.12 go -C services/api test -race
  -tags=integration ./...`: passed against a disposable PostgreSQL 17.7 container.
  Each test owns a separate database. Tests exercised concurrent command replay,
  restart/persisted reads, family isolation, document revision/apply/calendar,
  actual app-role DDL/immutable/ledger denials, migration replay/checksums and
  rollback of a failed migration.
- `./scripts/build-lambda.sh`: both Linux ARM64 ZIPs built with the patched Go
  version pinned by go.mod; deterministic archive entries.
- Foundation `terraform fmt -check -recursive`, `terraform validate` and
  `terraform test`: four mocked cases passed, including wrong-account/public-RDS
  rejection, dedicated private subnets, exact user bindings/delegation/tags and
  disabling the execute-api bypass.

TDD evidence included the absent migration runner/SQL adapter/session endpoint,
then passing implementation tests. Session regressions reproduced late refresh
clearing a new account, stale-token invalidation and token-endpoint wait bounds.
Initial compiler/format/mock-fixture/CLI-option failures were fixed, not skipped.
The older govulncheck 1.1.4 crashed with the workstation's newer Go compiler;
1.11.0 with the pinned 1.26.12 toolchain completed. Published fixes were applied
to OpenAPI, pgx, JOSE, x/net/text and QUIC dependencies. Final scan: zero reachable
vulnerabilities and zero findings in imported packages; one non-imported module
finding remains, so this is not a claim of no advisory anywhere in dependencies.

## Live infrastructure and database observed

- The reviewed initial plan added 35 resources; HTTPS activation added nine.
  Both had zero updates/deletions/replacements of existing resources. Exact saved
  plans were applied from the committed foundation source.
- The API and migration Lambdas became Active/Successful in dedicated subnets
  `subnet-0d39358d86d5c179e` and `subnet-0198c91fed10d09a5`, product security group
  `sg-0f8619231cc63f01f`, on the existing shared VPC.
- Logical `co_parenting` and separate app/migrator roles were created; generated
  credentials went directly into AWS Secrets Manager. Existing-product connection
  denial and no app membership in the owner role were checked during provisioning.
- The migration Lambda returned `migrations applied`. The operator's
  `cmd/verify-database` then verified TLS, database/user identity, live immutable
  update/delete/DDL/migration-ledger denials and the canonical SQL checksum.
  Initial persisted counts were zero messages/documents/commands.
- Cloudflare delegated only the requested hostname. ACM became ISSUED and the
  API Gateway domain AVAILABLE. Public DNS-over-HTTPS returned real A records.
  Anonymous API access over verified TLS returned 401. The workstation/router
  retained a negative DNS cache; a DNS-verified explicit address was used for
  that initial local HTTPS check, with normal hostname certificate verification.
- The new development GitHub environment was created and restricted to main.
  Its OIDC deploy role is scoped to updating only these two functions and invoking
  only the migration function, with no credential-read access.

## Native evidence and acceptance boundaries

`DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer npx expo run:ios
--device DBB452DC-726A-478E-9992-B9B80E774381 --port 8093` built and launched
on iPhone 17 Pro Max / iOS 26.5: zero errors, one linker warning. The installed
application displayed the hosted sign-in gate with the generated public dev
configuration. Component tests separately establish that private screens remain
unmounted before server verification. Android SDK adb was present, but no Android
device/emulator was connected; Android native acceptance is unverified.

Live signed-in API acceptance, OAuth browser/native completion and final hosted
application CI/deploy results are recorded below when observed. Initial users
receive no deployment email/password. They establish their own password through
the provider's Forgot password flow. No real family data, restore exercise,
production rollout or full product acceptance is claimed.
