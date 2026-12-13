# Family-first navigation v1

Owner: sam123ben. Epic #3, story #143 (E01-05). Development scope approved
13 December 2026 after the owner requested removal of generic workspace concepts
from the parent experience and a signed development APK to test.

## User model

- **My family** manages the current declared family, invitations, authority-review
  entry and deliberate context changes. **Families** lists only server-owned
  `kind: family_setup` groups. Neither a name nor a member count creates this kind.
- **My records** contains private files and records already shared with the current
  account. Ownership/edit/remove/share indicators remain resource-authorised.
  The screen does not promise that every visible record is private.
- **Existing record areas** preserves older names, identifiers and access. No group
  is deleted, converted into a family, relabelled as private based on owner/member
  count, or assigned parent/legal authority. It is a secondary explicit view.

The authenticated Family tab now enters the real family flow. The unauthenticated
local prototype hub remains for its existing synthetic preview. Account menu,
Today, Messages and Notifications use the same parent-facing names. Existing
`/groups` and `/gallery` routes remain compatible; API `/groups` names and schemas
are unchanged internal/legacy contracts, not ordinary parent vocabulary.

## New connections and old access

The feature-owned `CreateFamilyForm` calls only `createFamilySetup`; it retains
exact name/key recovery after uncertainty. New generic creation/invitation actions
and generic staff links are absent from parent navigation. The dedicated reviewer
route retains its existing mandatory server role checks; no appointments occur.

Legacy member/invitation **revocation** is retained only in the separately labelled
Existing access view, with the exact original target and impact confirmation.
This preserves the ability to stop existing access rather than stranding sharing
permissions. It never removes a family parent. No new generic invitations are
composed there. Existing pending invitations remain recipient-scoped; acceptance
uses the server-returned kind and does not automatically turn a records invitation
into a family connection.

## Records scope and privacy

When a family is selected, My records first asks explicitly to leave that context
and open the existing default records area. It performs no file-list request until
the authorised account context has changed. The existing HostedGate clears queries
and verifies the selected context; this UI does not change its identity rules.

Files are private/shared according to current file permissions. An unavailable
sharing lookup cannot turn a cached empty list into a privacy claim. Family targets
are not offered for file sharing: the current child-profile grant is not file
sharing authority. Existing record-area targets and revocation remain; existing
signed URLs have their documented ten-minute lease and downloaded copies cannot
be recalled. Family document links are not offered in a context denied by the
existing policy; records retain their reviewed-document entry.

## Boundaries and verification

No API, database migration, membership policy, actor identity, data ownership,
retention schedule, dependency, billing or production setting changes. Legacy API
compatibility is retained; hiding a control is not a server authorization rule.
Children have no login, birth year or full date of birth. Existing qualified
real-family/contact/evidence/retention/residency gates remain in force.

The owner deferred developer-run device testing and intends to install/test the
APK. Automated behavior, real SQL, packaging and live authentication checks are
recorded separately in the [dated evidence](../verification/2026-12-13-family-first-navigation.md).
The APK is a versioned private GitHub prerelease asset after successful builds;
no Play Store, TestFlight or OTA publication is implied.


## Superseding file destination increment — 13 December 2026

The approved [family docket](family-docket-files-v1.md) replaces the earlier
file-sharing exclusion above. My records is personal, independently of selected
family. Family docket uploads and explicit personal-to-family shares are available
without child-profile review or additional approval. Obsolete record-area controls
are removed from My family. All other family/legal review restrictions remain.
