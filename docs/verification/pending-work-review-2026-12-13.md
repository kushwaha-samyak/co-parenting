# Pending work review — 13 December 2026

Reviewed the original `refactor/api-hardening` worktree against current
`origin/main` (`6837638`). PR #112 had already been squash-merged; subsequent
branches had published most of the work still present locally. This review
reconciles that work without reverting the later releases.

## Findings and disposition

The original snapshot changed 264 files relative to its branch HEAD, including
191 untracked files. Of those, 153 exactly matched main and another six were
already contained in its newer implementation. The other files required review:
39 changed only locally, 32 had independently added versions, 29 had overlapping
changes, four were diverged binaries and one was an obsolete local-only module.

- Retained main's newer file authorization, workspace-scoped replay, final
  authorization before disclosing signed URLs, reviewed file revisions,
  gallery/CDN, invitation identity/email, notification invitations and preferred
  profile names. Older local variants would remove these protections/features.
- Retained main's generated API contracts and applied migrations, including
  0009/0010. No migration or application runtime change is introduced here.
- Carried forward unpublished roadmap/integration proposals, historical AWS,
  auth/Swagger evidence, and Android/iOS message-recovery artifacts. Kept the
  original iOS capture separately from the later isolated-device capture.
  Existing original supplied screenshots and prototype sources are unchanged.
- Kept the newer current atlas and historical snapshots already on main, rather
  than replacing them with older local renderings. Added unpublished snapshot
  directories as dated evidence.
- Retained the runner's Android developer-host setup and port mappings. A new
  regression test exposed that a valid preference containing “No such file”
  caused unrelated preferences to be discarded. Successful reads now parse
  before inspecting failed-command diagnostics. Five focused tests protect
  preference preservation, missing files and safe refusal on invalid state.
- Strengthened changed-plan message coverage to assert protected recovery saves
  the old/new command identities and clears each definitive result. Preserved
  main's asynchronous test rendering and other newer assertions.
- Clarified platform-specific protected storage behavior, cross-platform
  acceptance instructions, documentation links and stale deployment wording.
  Local Graft search configuration (`.ignore`) remains outside the publication.

The complete original tracked/untracked work is retained locally in stash commit
`c415e8d483a2e4730b2365885b537f4b36cce003`, named
`recovery: original uncommitted work before review 2026-12-13`. It is a recovery
snapshot, not a patch to apply over current main; doing so would restore stale
implementations.

## Verification actually run

- Initial `./scripts/check.sh` passed Go checks but stopped on missing local
  JavaScript dependencies. `npm ci` completed with zero audit vulnerabilities.
- `./scripts/check.sh` then passed: generated contract drift, Go formatting/race
  tests/vet/build/vulnerability scan, dependency audit/security tests, TypeScript,
  lint, **162 tests in 36 mobile suites**, Expo Doctor **21/21**, hosted JavaScript
  tests, and delivery/build/store workflow tests. Log:
  `/tmp/co-parenting-review-check-final.log`.
- `npm test -- --runTestsByPath src/features/messages/Composer.test.tsx` passed
  **14 tests**, including the strengthened protected recovery assertion.
- `python3 -m unittest scripts/test_mobile_message_recovery.py`: four tests first
  failed against main's missing host setup. After carrying the implementation,
  they passed. A fifth test then reproduced preference loss before the fix;
  all **five** passed afterward. Added this suite to `scripts/check.sh`.
- `TEST_DATABASE_URL=<owned disposable loopback PostgreSQL> GOTOOLCHAIN=<go.mod>
  go -C services/api test -race -tags=integration ./...` passed all packages
  against PostgreSQL **17.12**. The dedicated temporary instance was stopped
  afterward; no shared development database was used. Log:
  `/tmp/co-parenting-review-integration.log`.
- `./scripts/build-lambda.sh` passed. Artifacts were built, not deployed.
- `python3 -m unittest discover -s docs/architecture-atlas -p 'test_*.py'`
  passed; Python compilation and `git diff --check` passed.
- `python3 docs/architecture/messaging-integration-design/render.py` passed with
  **58 unique operations** and all card text fitting. JSON/XML/SVG parsing,
  AWS snapshot checksums, archived native JUnit/report consistency, local
  Markdown links and credential-pattern checks passed.

No native app journey, OAuth flow, cloud mutation, production action or new
provider integration was executed by this review. Historical runtime reports
retain their original dates and environments. The review's component/adapter
checks do not establish fresh native acceptance. PR CI and merge are verified
separately after publishing these commits.
