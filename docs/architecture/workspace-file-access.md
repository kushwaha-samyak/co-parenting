# Workspace invitations and private file access

Deployed to AWS development on 12 December 2026 under owner approval. [Release evidence](../verification/workspace-file-aws-2026-12-12.md) distinguishes verified API/schema and native workspace acceptance from the still-incomplete native file journey. The original [candidate](../verification/workspace-file-api-candidate-2026-12-12.md) retains its pre-release hashes and approval history.

The verified personal account creates a generic workspace and owns its invitation administration. An invitation targets a verified email, expires and grants no access before explicit acceptance. Revocation locks the pending invitation and preserves its first revocation time; acceptance and revocation serialize on that record. Accepted invitations cannot be used to remove a membership. These generic group operations do not establish legal parent authority or approved protected-contact policy.

File ownership is separate from workspace administration. A file is owner-private until explicitly shared with a workspace's current membership snapshot. Edit/removal permissions default off. The file owner controls sharing; being the workspace creator supplies no override over someone else's file. Membership removal/rejoin changes the generation and cannot revive an old grant. Management commands bind the verified actor, file, expected revision, original command key and approved body; replay preserves the result and changed-body/stale requests conflict.

```mermaid
flowchart LR
  Owner[Verified file owner] --> Review[Review workspace and permissions]
  Review --> Command[Revision and replay checks]
  Command --> SQL[(File and membership grants)]
  Member[Verified current member] --> Access[Recheck grant and membership generation]
  SQL --> Access
  Access --> Link[Short-lived private S3 download]
```

Downloads reauthorize before issuing a link. Existing signed URLs can remain valid for up to ten minutes. Removal hides the record; it does not claim S3 erasure, backup deletion or immediate invalidation of previously issued links. Sharing requires a new explicit action after relevant membership changes. Persistence and conditional conflicts remain authoritative if a client loses the response; the UI retries an unknown file action using its original key/body and refreshes actual state.

The wire owner is api/openapi.yaml, domain writers are internal/identity and internal/storage, and numbered migrations 0007/0008 were applied and verified in development under named owner approval. Additive schema is applied and verified before API updates. Native invitation workflows passed separately on iOS and Android, including two distinct accounts joining the shared workspace. Actual native S3 upload/share/revocation acceptance remains incomplete after observed throttling; local SQL/HTTP/component checks do not substitute for it. Public MVP release remains subject to its separate policy and qualified review gates.

## Workspace confirmation context — 13 December 2026 local increment

Workspace switching names the current and reviewed destination workspaces.
Member removal names the reviewed recipient's verified email and workspace,
explains the exactly-two-current-member decision requirement, and retains the
ten-minute issued-download-link limitation. Neither confirmation establishes
parental authority or changes existing care. Reviewed identifiers remain the
command targets; cancel performs no operation. Server authority remains mandatory.

The owner requested child preferred name and birth year with no child login.
Optionality, family authority/disclosure and retention still need an explicit
contract; no child route or schema is introduced here. See the
[epic review](../verification/2026-12-13-epic-3-review.md) for acceptance gaps.

## Later native acceptance — 12 December 2026

The [integrated release evidence](../verification/profile-name-aws-2026-12-12.md) supersedes earlier native acceptance gaps for the recorded profile/file journeys. Two distinct real accounts separately completed native picker upload, real S3 verification, private state, explicit view-only sharing, recipient opening of the actual contents, revocation and a fresh recipient session with a complete list scan on both iOS and Android. The final Android recipient used the hosted versionCode 18 signed APK. Issued links retain the documented maximum ten-minute lifetime; synthetic bytes were not permanently erased. A transient session-verification observation and harness failures are retained in the evidence. Full MVP1 and production/store acceptance remain separate.


## Creation recovery — 13 December 2026 increment

After a workspace creation is submitted, the reviewed name and stable command
identity stay fixed while its outcome is unknown. The form offers Retry workspace
creation and explains that the original workspace may already exist. A successful
replay clears the form and refreshes the real list. An initial definitive input/
authorisation rejection permits correction, but a later rejection cannot prove
that an earlier unknown request did not commit. No automatic second command is
issued. This is in-memory recovery within the mounted account/workspace screen;
no plaintext draft, offline queue or cross-restart command-retention claim is added.

The server already commits group, verified creator membership and stable create
identity atomically. Concurrent identical creation replays one group; a changed
name under that key conflicts. Concurrent acceptance replays one membership;
accepted invitations cannot revive a removed member. The
[story #25 evidence](../verification/2026-12-13-story-25-recovery.md) records the
new regression and real PostgreSQL acceptance. This remains development generic
workspace functionality; it does not establish reviewed parent authority.


## Restricted family setup — 13 December 2026

The [restricted setup contract](../specs/restricted-family-setup-v1.md) adds a separate
server-classified setup with exactly two declared parent accounts, one pending
invitation, no generic parent removal and no child/care capabilities until reviewed.
Existing generic workspaces are not promoted to families. Domain/file checks also
reject private-workspace attempts to target a restricted family. See the dated
evidence for migration approval, deployment and native acceptance status.
