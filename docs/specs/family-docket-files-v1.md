# Personal files and family docket — 13 December 2026

Owner: sam123ben. Development scope approved in the active user conversation.
This supersedes the file-sharing exclusion in family-first-navigation-v1 for
this explicit file capability only. Child-profile and legal-authority reviews
remain unchanged.

Uploads have two deliberate destinations. Personal uploads resolve the verified
user's default personal records area on the server and remain owner-private.
A Family docket upload carries an explicit familyId, verified as a current
family_setup membership. Its source group is that family; verified ready bytes
are then readable by that family's current parents automatically, including an
accepted second parent who joins later. Pending or mismatched bytes never become
readable by the other parent. No additional approval or permission toggles apply.
Choosing Family docket is the sharing action; it does not publish files publicly
or grant child-profile, care, reviewer or legal authority.

The source owner retains rename/removal control. Family members can view and
download; group ownership is not ownership of another parent's source. Personal
files can also be explicitly shared into a selected family docket. Family file
access always rechecks current membership; legacy generic record-area grants
retain their membership-instance semantics. Private uploads are never disclosed
by membership alone. Outsiders and a different family cannot enumerate, upload,
retry, complete, manage or download foreign files. Ten-minute signed-link leases
and retention/copy limitations remain explicit.

FileInput gains optional familyId. FileRecord exposes read-only familyId for an
actual family source. GET /files gains personal/family filtering. Upload keys bind
the original destination and payload; changing destination with the same key
conflicts. Ready upload replay cannot re-grant access that an owner revoked.
Existing tables and transactions suffice; no schema migration or new service is
required. Files remain private S3 objects; completion verifies size, type,
checksum and encryption before disclosure.

My records remains the personal entry. Family docket is a distinct family entry
with clear destination text before camera, albums or file selection. Shared
ActionRow and quiet Button styles keep navigation and secondary actions compact
without shrinking touch targets. Native camera access is requested only at use;
system albums/files avoid broad media/storage permission requests.

Verification requires isolated real PostgreSQL tests using the application role,
private/family and outsider cases, late-parent access, stale membership, replay and
reopened reads. iOS uses synthetic fixtures where a second tester is unavailable;
final AWS smoke checks are reported separately. Android shares the same code and
receives build/contract/component verification; no emulator run is requested.
