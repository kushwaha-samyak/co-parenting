# Public repository — 14 December 2026

The owner explicitly approved commit/push/merge and keeping
[kushwaha-samyak/co-parenting](https://github.com/kushwaha-samyak/co-parenting)
public. This supersedes the earlier temporary-public restoration instruction.

Initial readback was private. Inspected published remote-branch/tag history with
redacted Gitleaks output retained only in ignored local files. All 21 findings
were artifact/source/migration SHA checksums, not credentials. Historical data
artifact inventory contained the public RDS certificate bundle and environment
example; no credential dumps or database exports were found. Inspected supplied
gallery screenshots: they retain the owner's supplied account email/profile
image and simulator example content. No real family record is represented as a
synthetic fixture. Public copies can persist beyond later visibility changes.

The connected GitHub tools expose no visibility-change action, so authenticated
GitHub CLI changed this repository to public. Both authenticated metadata and
anonymous GitHub REST requests confirmed `visibility=public`, `private=false`.
The published version-31 APK checksum asset was fetched anonymously and matched
the independently verified artifact. No app/backend permission, credential,
billing, spending or branch-protection setting was changed.

The gallery implementation was already pushed/merged via PR #145, with delivery
evidence in [the family-docket record](2026-12-13-family-docket.md). Re-ran Verify
for main commit 6c41481 using workflow_dispatch after publication:
[run 49154442431](https://github.com/kushwaha-samyak/co-parenting/actions/runs/49154442431).
A queued or running workflow is not reported as a passing check.

This instruction/documentation-only update uses structural checks and review of
the visibility scenarios; it changes no application behavior.
