# Personal files and family docket sharing

Implementation dated 12 December 2026; runtime acceptance is recorded separately
in [verification](../verification/private-file-sharing-2026-12-12.md). Issues
[#113](https://github.com/kushwaha-samyak/co-parenting/issues/113) and
[#25](https://github.com/kushwaha-samyak/co-parenting/issues/25) own sharing and
invitation delivery; #26 and #27 retain their broader family-policy criteria.

## Family docket increment — 13 December 2026

The owner-approved [family docket contract](../specs/family-docket-files-v1.md)
supersedes the legacy workspace-only rules below for family destinations.
Personal uploads resolve the verified account's default private storage even
when a family is selected. An explicit `familyId` targets a current family setup;
ready verified source files automatically become viewable/downloadable by its
current parents. Pending bytes remain owner-only. Personal files may also be
explicitly shared to a family. Family grants follow current membership rather
than historical membership instances; the source owner keeps rename/removal.
No child-profile approval, legal authority or Moments release is conferred.
Existing schema suffices; no new migration is required.

Mobile My records uses `scope=personal`; Family docket uses `familyId`. Choosing
one family in Share issues the view-only command with a stable retry identity.
Direct family uploads cannot be falsely unshared; remove the source through its
explicit confirmation to end app access. Shared ModalFrame, ActionRow and quiet
buttons provide safe insets, keyboard handling and compact navigation.

## Event attachments — 16 December 2026

`GET` and `POST /api/v1/events/{eventId}/attachments` are owned by the storage
module. Attaching records the link in `calendar.event_attachments` and, in the
same transaction, grants the event's current members read access through the
existing `file_shares` rules. Listing and opening use the same access check as
every other file. Adding an event with files saves the event first, then attaches
each file; an unknown result retries the same event command and the same files.

## Word and Excel files — 17 December 2026

Every upload path also accepts `.doc`, `.docx`, `.xls` and `.xlsx`, up to 10 MiB.
Before such a file becomes ready, the API reads all its bytes and checks for the
declared Word or Excel structure. It refuses files with macros and password-locked
`.docx`/`.xlsx` files, and it never decompresses content. This is a type check, not
a virus scan.

Opening a `.docx` or `.xlsx` shows its text and tables inside the app on both
phones (`features/reader`). Each open reauthorises the file, reads it into memory,
and drops it when the reader closes; nothing is written to the phone or sent to a
viewer service. Unpacking is capped at 10 MiB, and document types and deep nesting
are refused. The reader says what it leaves out: pictures, charts, headers,
comments, hidden sheets, rows or columns, and list numbering. It is a simple view,
not the original layout.

"Open in another app", and the older `.doc` and `.xls`, leave the app. iOS opens the
signed link in the in-app browser, which offers "Open in…". Android downloads one
temporary copy to the private cache and gives the chosen app read access to that
copy only. The copy is deleted before the next open and when the parent leaves the
screen or changes account; process death can leave it until the next open. The
receiving app can keep its own copy, as with any download.

## Legacy record-area authority and storage

Every upload belongs to its verified uploader and is private by default, even
when created in a workspace with multiple members. The personal library follows
the owner across their workspaces. A shared workspace shows that parent's own
files plus explicitly shared ready files. Workspace creation never grants control
over another parent's files. Both parents follow identical file rules.

The storage module owns files, grants and command results. Objects remain in the
existing private S3 bucket at their immutable source key; sharing does not copy or
move bytes into a public or workspace-readable bucket. PostgreSQL records the
workspaces permitted to disclose each file and snapshots the current membership
instances. The server checks current membership and the matching instance for
both the owner and reader. Removal, rejoining or a newly invited member does not
inherit an old grant. A fresh owner confirmation is required.

The owner can share into a workspace they currently belong to, change grants and
stop sharing. View is implicit; rename and removal grants default to false.
Recipients cannot change grants, even if they created the workspace. Edit means
renaming metadata. File bytes remain immutable; a replacement is a separately
verified upload. Reviewed parenting plans, applied rules, sent messages and their
retained versions keep their separate domain rules; sharing a source file does
not apply parenting rules or fabricate another parent's agreement.

## Commands, disclosure and recovery

`GET /api/v1/files` returns effective rename/removal permissions and the current
revision. Owner-only `GET /api/v1/files/{fileId}/shares` returns grant destinations.
`POST /api/v1/files/{fileId}/manage` accepts share, revoke, rename or remove with
an expected revision and stable Idempotency-Key. Command identity binds the acting workspace as well
as the file and verified user. The file lock, effect, revision
and append-only command/result commit in one transaction. Same body/key replays
the original result; a changed body conflicts. Replaying a historical grant after
revocation never executes it again. Immutable upload-name metadata preserves reservation replay after renaming;
changing the upload body under the old key still conflicts. Lost responses retain the approved command in
memory for an explicit same-command retry; no new plaintext persistence is added.

Each open/download reauthorises the exact file and issues a fresh S3 signed GET
URL for 600 seconds. Open requests an inline preview; Download requests an
attachment. Both recheck the same authority. Object access uses HTTPS and the existing private bucket.
Revocation blocks new leases; an issued URL can remain usable for ten minutes.
Already downloaded copies cannot be recalled. URLs and private payloads must not
enter logs or telemetry.

Removal is an access tombstone: the file disappears from all app libraries and
new downloads are denied. Stored bytes, command history and backups are retained;
this action does not claim permanent erasure or define an unapproved retention
period. Retention/erasure policy remains tracked by #30. No live object deletion
or new autonomous cleanup is introduced.

## Invitations and family boundary

Accounts remain separate. Workspace owners create seven-day email-bound in-app
invitations; there is no delivery email. Only the intended signed-in recipient
can explicitly accept. Joining never shares another workspace's private files.
Owners can list outgoing pending invitations and revoke them. Revocation cannot
remove an already accepted membership or be undone by retrying the invitation
creation command. Membership removal remains a separate existing operation.

Generic workspace administration is not authority to make consequential parenting
decisions. Broader exactly-two-parent, protected-contact, child-profile and
separation policies in #26–#28 are not declared complete by these file controls.

## Schema and development delivery

Forward-only migrations `0007_file_sharing.sql` and
`0008_invitation_revocation.sql` add membership instances, grants, immutable command
results, file revisions/tombstones and invitation revocation. Existing rows are
retained. Existing ready files become owner-only until explicitly shared. The
runtime cannot rewrite ownership, membership instances or command audit history.
The schema verifier checks these tables and grants. Migration replay/checksum,
restricted-role, foreign-scope, revoked access and reopened results run against
an owned disposable PostgreSQL target.

Apply the additive migrations before the new API ZIP. Old API versions do not
enforce these grants, so publishing an older API would reopen workspace-wide
file access. Recovery is roll-forward; do not roll back to the old API. Production,
live migration, deletion and rollback remain subject to repository authority.

## Private previews — 13 December 2026

Gallery data and signed-image queries include the account as well as the workspace. Thumbnails use the shared `PrivateImage` no-cache policy instead of retaining private bytes across link leases. Previously cached bytes, picker copies and external downloads need their own lifecycle verification. See [privacy boundaries](privacy-security.md); source changes do not establish native/runtime acceptance.

## Native gallery sources — 13 December 2026

Gallery offers Take a photo, Choose from photos and Choose a file on iOS and
Android. Camera access is requested only when taking a photo; denial offers a
Settings shortcut and the other sources remain usable. Albums use the system
image picker without broad photo-library access. Files use the system document
picker. Microphone and broad Android media/storage permissions remain blocked.
The image picker configuration supplies camera and photo purpose strings.
Existing generated Android projects can retain the old camera-removal marker;
regenerate the ignored native project from current Expo configuration before
building. A JS update cannot change native permissions.

Camera and album selections are converted locally to JPEG, including HEIC source
photos. Gallery accepts one PDF, Word, Excel, PNG, JPEG or plain-text file at a time, bounded
to 10 MiB. Choosing a file preserves source bytes. Photos use the same private
reservation, checksum, upload, completion and explicit workspace-share commands
as documents; this is separate from the planned Moments consent/release domain.
The later family-docket increment adds the explicit destination contract.

Owned picker cache copies are released after successful verification, rejected
selection, replacement, leaving Gallery or account/workspace changes. Failed
uploads retain their copy only for same-command retry while the current Gallery
session remains active; no recovery payload is persisted. Cleanup is best effort
and never deletes source documents/provider URIs outside the app cache. Late
picker/hash/upload completions cannot continue into a replacement account or
workspace. Process death can lose the local retry copy; the existing saved-upload
check and exact-byte document resume remain available. Native lifecycle and
camera/photo acceptance are recorded separately in the
[verification evidence](../verification/2026-12-13-gallery-native-sources.md).

## Gallery sharing and removal shortcuts — 13 December 2026

Ready-file details show Share directly to the file owner, opening family
selection with view-only sharing. Long-pressing a Gallery tile opens
native Share/Delete/Cancel choices according to current ownership/removal grants.
Pending uploads and view-only recipients have no such shortcuts. Screen-reader
custom actions reach the same reviews. Share remains owner-only; a recipient
with removal permission can reach deletion confirmation but cannot re-share.

Shortcuts open a compact detail view without the large preview or download
controls. Removal still requires Confirm file removal, retaining the revision
reviewed when the confirmation opens. It removes access from all app libraries
under the existing retention contract, not certified erasure. Same-command retry,
view-only defaults and server authorization are unchanged. See the
[shortcut verification](../verification/2026-12-13-gallery-shortcuts.md).
