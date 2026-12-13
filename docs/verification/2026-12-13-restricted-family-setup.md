# Restricted family setup — 13 December 2026

Stories: #25, with the approved restricted-model policy foundations of #27.
The owner explicitly approved separate exactly-two-declared-parent setup, no
child/care capability until review and no creator removal of either parent.
Implementation is locally verified; the owner approved named migration 0012 and development deployment on 13 December 2026. Hosted delivery is pending.

## TDD observed

- Actual router POST families failed 404 before the endpoint; create/readback
  now preserves verified creator and restricted kind.
- Third-parent invitation succeeded before capacity policy; now denied.
- Creator removal succeeded before database protection; API and raw runtime SQL
  removal now fail without changing either membership.
- Restricted setup could read messages (200) before route guard; all selected-family
  legacy domains now return the explicit review-required error.
- A direct domain read and sharing into a family from a private workspace both
  bypassed the initial route-only guard. Their regressions failed, then passed
  after persisted-kind checks in domain/file owners. No assertion was weakened.
- The rendered UI lacked family choice/review/removal protection; both new tests
  failed before implementation and passed afterward, including original-command retry.

Owned UTF-8 PostgreSQL 17.12 on loopback 55593 uses disposable databases and the
restricted application role. Expanded SQL tests cover concurrent replay, namespace
separation, wrong/pending/revoked/expired access, two-account reopen, raw SQL third
membership denial, immutable classification and schema-protection tampering.
No shared development fixture or live migration has run for this increment.

Final commands/results and exact release/artifact evidence follow after completion.
Native runtime, qualified legal review and real-family processing are not claimed.
See [the implemented contract](../specs/restricted-family-setup-v1.md).


## Final local checkpoint

- `./scripts/check.sh` passed: contract regeneration/drift, two scoped manifests/
  eight protected scoped operations, Go format/race/vet/build/vulnerability, mobile
  audit/typecheck/lint, **38 suites/182 tests**, Expo Doctor **21/21**, and delivery
  fixtures. Initial lint rejected a captured mutable ref in the new chooser; creation
  identity now uses event-updated state with the same command-freezing semantics.
- `GOTOOLCHAIN=go1.27.5 TEST_DATABASE_URL=<owned UTF-8 loopback target>
  go test -race -tags=integration ./...` passed across all packages. The added
  competing raw-SQL slot race then passed independently.
- `./scripts/build-lambda.sh` passed for all five Linux arm64 ZIPs.
- JSON/SVG/changed local-link checks and `git diff --check` passed.
- Broader legacy-domain denial tests validate actual 403 bodies/statuses against
  canonical OpenAPI before any input/storage. They use nil adapters so a missed
  guard cannot be mistaken for successful storage protection.

The migration is concrete: `0012_restricted_family_setup.sql` adds a default-workspace
classification column and membership cap/removal triggers. All existing rows stay
generic workspaces. No deletion, role promotion, prior migration edit or automatic
authority approval occurs. Runtime cannot change kind or bypass either trigger.
The verifier detects disabled protections/excess grants. The owner explicitly approved migration 0012 and development deployment in this
task on 13 December 2026. The main workflow will apply and verify it before the API
update in account 737498657979/ap-south-1/database co_parenting; no production
rollout, deletion or rollback is approved.

Native error/retry and restricted-setup journeys remain unexercised on actual iOS
and Android. Built artifacts and historical Google/invitation evidence are not
claimed as that new runtime acceptance. Qualified real-data release gates remain.


## Approved development release

[PR #136](https://github.com/kushwaha-samyak/co-parenting/pull/136) merged as
`03a9342c6cd524513b490540ea1f4464555f26d7` after the owner explicitly approved
migration 0012 and development deployment. Exact-main
[Verify](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49078259614),
[Deploy development](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49078259603)
and [iOS build](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49078259619)
passed. The superseded pending Android run was cancelled by the workflow's pending
concurrency replacement; this task did not cancel an active build or migration.
The later name-display source has its own native build identities below.

Read-only independent checks matched all five locally built ZIP hashes, Active/
Successful functions, all 13 migration checksums and the migration verifier's
runtime/trigger protections in account 737498657979/ap-south-1/database co_parenting.
Six bounded probes passed public liveness and anonymous/spoofed-local-header
rejection, including the new POST families operation. No shared database fixture
was used. [Sanitised runtime record](epic3-delivery-2026-12-13/family-runtime.json).

The immutable migration history contains thirteen files because the historical
0006 prefix has two existing files; new 0012 adds one file, not a rewrite. No
production rollout, row deletion, credential change, capacity change or rollback ran.
