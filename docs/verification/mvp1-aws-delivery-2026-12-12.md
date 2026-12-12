# MVP 1 delivery audit — 12 December 2026

Status: **in progress, not a full MVP acceptance claim**. The full goal covers twenty stories (#24–#43), separate iOS/Android journeys, persistent PostgreSQL outcomes, AWS delivery and qualified release gates. A local UI fix, 401 boundary or deployed endpoint alone does not complete that goal.

## Verified target and existing release

Active AWS identity: the owner's AWS IAM Identity Center Admin role in account `737498657979`, profile `tesserix-development`, region `ap-south-1`. Target: `https://co-parenting-dev.tesserix.app`. The owning repository is `kushwaha-samyak/co-parenting`; infrastructure remains in `tesserix/aws-foundation`. No Kubernetes context/namespace applies to these Lambda artifacts. The latest main revision `dbb49f3c4a76c78eb3c535a377ad081b993c3797` has successful Verify and Deploy development runs. No deployment run was active before the scoped release.

The deployed contract contains **31 operations**. Current working source adds four: sent invitations, invitation revocation, file management and file-share listing. These four are not described as deployed. [Inventory](mvp1-aws-delivery-2026-12-12/api-inventory.json) retains the exact operations. The latest read-only migration verification report identifies `co_parenting`, the migrator role, seven canonical files through `0006`, and verified runtime permissions. File-sharing `0007` and invitation-revocation `0008` remain local; they require their completed checks and named live migration approval.

**90 protected-operation anonymous/forged-header/malformed-bearer checks passed**. The initial health probe followed a sign-in redirect and falsely reported success; a direct check exposed HTTP 302 instead of the promised JSON liveness. The baseline report was corrected. Red tests reproduce both the redirect and inherited authentication in the derived health contract; the fix is being verified before release. [Report](mvp1-aws-delivery-2026-12-12/hosted-auth-boundary.json). This is authentication-boundary evidence, not successful authenticated business-operation acceptance.

## E01-01 signup hardening deployed

A clean detached release was prepared from the exact deployed main revision. Only the signup implementation/tests and deployment helper initially differed. All four unaffected Lambda bootstrap binaries rebuilt identically to live code. Existing code ZIPs and non-secret revision/hash metadata were captured privately under `.local/mvp1-aws-before`; no rollback was performed.

The helper now has an explicit `--component signup` mode. Its regression first failed because the option did not exist, then passed with proof that this mode neither invokes migrations nor updates API/workers. The default complete release preserves migration-before-workers-before-API ordering. Unknown components fail before cloud calls.

Commands actually run: focused Go race tests, Go vet/build; `python3 -m unittest discover -s scripts -p test_deploy_development.py`; workflow contract tests; `./scripts/check.sh` in the isolated release (117 baseline mobile tests, 30 suites, Expo Doctor 21/21, Go race/vet/build/vulnerability checks and contracts); `./scripts/build-lambda.sh`; and `AWS_PROFILE=tesserix-development python3 scripts/deploy-development.py --component signup`. All passed. Adding the already-tested scoped session/navigation changes afterward passed 122 mobile tests, typecheck and lint. Isolated PostgreSQL 17.7 integration checks passed with `go test -race -tags=integration ./...`; no shared AWS database was used for fixtures.

The deployed signup hash matches the tested artifact. Direct synthetic Lambda-trigger checks passed verified Google acceptance and rejection of unverified, wrong-provider and protected-email/different-subject events. They created no Cognito user or link. Both existing developer identities were checked read-only for pinned Google bindings before deployment. The API, migrator and two worker functions retained their exact previous code hashes and revisions. [Deployment report](mvp1-aws-delivery-2026-12-12/signup-deployment.json). This is not a claim of new-user Google OAuth acceptance from a synthetic trigger.

The user explicitly approved scoped auth/session/navigation/helper source publication. That commit/push is being prepared in the clean release checkout; unrelated pending schema/file-sharing work is excluded. Native sign-out, restart and same-account Google relogin passed on both platforms. The full SQL integration suite and additional concurrent subject/no-email-linking PostgreSQL acceptance passed.

## Remaining goal scope

Actual [story criteria](mvp1-aws-delivery-2026-12-12/story-criteria.json) were reread. The existing ledger's Backlog state does not establish missing code, and existing code does not establish acceptance. Required gaps include family/child authority, protected-contact enforcement, reviewed export/deletion rules, independent privacy/family-violence review, threads/search/unread, reviewed attachment/voice send, complete calendar history/edit behavior, personal push preferences/delivery, measured restore/SLO evidence and both-store release gates. Do not add later MVP payments/AI/professional domains under this request.

Qualified policy and release decisions cannot be manufactured by code or substituted with an API test. Public/store release remains blocked until those criteria are met. Work continues one complete story at a time; native sign-out/relogin acceptance for E01-01 is being completed before moving on.

## Liveness correction and source follow-up

A direct HTTP probe found `/healthz` returned 302 to sign-in. The original inventory probe had followed redirects and incorrectly treated the final login page's 200 as API health. That published baseline is explicitly corrected: 90 protected-operation checks passed and the health case failed. No authenticated business acceptance is inferred from these probes.

Red tests reproduced HTTP 302 instead of direct JSON and the derived health operation's inherited authentication. Only exact GET /healthz now bypasses authentication; sibling paths, other methods and private APIs remain protected. The canonical operation has security: [] and hosted generation respects it without adding a workspace selector. A deployment regression also first failed because HTML could satisfy the old smoke checker; the updated checker disables redirects and requires HTTP 200, application/json and exactly {status: ok}. Its seven deployment tests pass, including valid JSON and rejected login HTML. A real smoke call against the unfixed deployment correctly failed with Public liveness smoke check failed.

The new Go hosted tests, vet/build, regenerated contract checks and full shared gate passed. The full gate completed after the Go/contract fix; the subsequent Python smoke-check change was checked with its focused deployment and workflow suites. The earlier auth commit 4d58a17 has successful Verify and Deploy development runs. Liveness deployment and strict live readback are being verified next. No new SQL or API business-route authority is introduced by this fix.

## Completed live liveness acceptance

Commit `810533da2a2b3558b18a9ef557ea85529253f1b6` passed Verify and Deploy development. The independent strict probe passed **93 checks** across all 31 deployed operations and credential variants, with redirects disabled, JSON content type verified and response bodies checked against the public-health/session-required contract. [Strict live report](mvp1-aws-delivery-2026-12-12/strict-http-after-health.json). All five development Lambda functions are Active with successful last updates; their code hashes/revisions are retained in the [live metadata](mvp1-aws-delivery-2026-12-12/live-lambdas-after-health.json). This supersedes the explicitly corrected false-positive health baseline while preserving its history. It still does not claim every authenticated business journey or full MVP release acceptance.
