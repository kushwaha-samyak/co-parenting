# Workspace and private file API candidate — 12 December 2026

Status: **reviewable and locally verified; no new live migration or API release yet**. This reuses pending implementation from the shared working tree, frozen into `.local/mvp1-next-api` on main revision `810533da2a2b3558b18a9ef557ea85529253f1b6`. It does not claim another contributor's work was newly implemented here. No sharingfixture/admin-data command is included or run.

## Exact proposed release

AWS account `737498657979`, region `ap-south-1`, database `co_parenting`, existing migration/API/worker functions. The four additional operations are:

| Method | Path | Owner and outcome |
| --- | --- | --- |
| GET | /api/v1/groups/{groupId}/invitations | Workspace owner lists live pending invitations |
| DELETE | /api/v1/invitations/{invitationId} | Workspace owner revokes an unaccepted invitation; repeats are safe |
| POST | /api/v1/files/{fileId}/manage | Verified file owner controls explicit sharing; current revision/permissions protect rename and soft removal |
| GET | /api/v1/files/{fileId}/shares | Only the file owner can inspect grant destinations |

The canonical contract grows from 31 to 35 operations. Matching mobile controls expose pending invitation revocation and reviewed file actions. This is a generic workspace/sharing increment; it does not establish legal parent authority, child profiles or the entire attachment/voice story.

## Named migrations and access impact

`0007_file_sharing.sql` adds membership-generation IDs, file revisions/soft-removal metadata, explicit sharing/grant membership snapshots and immutable command replay records, with narrow runtime privileges. Files become owner-private until the owner explicitly shares them with current workspace members. Existing workspace members no longer receive automatic access through membership alone. A workspace creator does not gain control over another person's files. New members or removed/rejoined memberships require fresh explicit sharing. Existing issued signed download URLs can remain usable for up to ten minutes; revocation prevents new API-issued links and does not revoke those already issued. No S3 object is deleted by this migration or soft-removal command.

`0008_invitation_revocation.sql` adds a nullable revocation timestamp and column-scoped runtime update permission. Acceptance checks expiry, intended verified email, revocation and existing membership; a pending/revoked invitation grants no data access. Accepted invitations cannot be revoked to remove an existing membership through this action.

Both migrations are additive, forward-only and unapplied in the verified live ledger. Existing migration files/checksums remain unchanged. An unexpected release problem is handled by diagnosis and an approved forward fix, not an automatic down migration or rollback. [Candidate hashes and artifacts](workspace-file-api-candidate-2026-12-12/candidate.json) bind the proposed source and SQL.

## Commands and evidence actually obtained

`./scripts/check.sh` passed in the frozen candidate, including contract regeneration drift, Go format/race/vet/build/vulnerability checks, baseline mobile and delivery checks. The complete PostgreSQL 17.7 integration suite passed under `go test -race -tags=integration ./...` against the owned loopback-only disposable server, not the AWS shared database. The matching mobile source then passed `npm test`, `npm run typecheck` and `npm run lint`: **128 tests in 32 suites**. `./scripts/build-lambda.sh` completed successfully. Logs remain task-local under `.local/mvp1-next-*`.

Covered scenarios include wrong recipient, pending and expired/revoked invitation denial, replay without revived membership, owner-only sharing/inspection, read-only recipient denial even for workspace creators, stale revisions, command replay/body conflict, membership removal/rejoin without revived grants, and strict authenticated HTTP request contracts. File byte metadata is exercised at the owned adapter/test boundary; these checks are not new native or real S3 interoperability acceptance. Those acceptance steps follow an approved development deployment.

## Release gate

Named approval is required before applying the two live SQL migrations and publishing this scoped API/mobile increment. Once approved: re-verify active identity/target and no conflicting release; capture schema/hash metadata; publish the source; let the repository's ordered deployment apply/verify migrations before API; verify exact artifacts, live schema/permissions, strict auth/liveness and the new native journeys separately on iOS and Android. No public store publication or full MVP completion is included.

The workspace subpage also lacked a visible return control. Two rendered tests first failed for missing Go back, then passed after applying the shared compact back control in signed-in and signed-out states. The final mobile suite passed 128 tests in 32 suites, typecheck and lint. Native acceptance of this additional workspace navigation remains part of the approved deployment follow-up.

Owner approval received on 12 December 2026 for the named 0007/0008 migrations and scoped development publication. Main remains 810533da; newer Verify runs were on feat/113-private-file-sharing. Included its reviewed-revision fix (0d3fe07) after reproducing expectedRevision 2 instead of reviewed 1 in the new regression test. The implementation now binds confirmation to the reviewed revision.
