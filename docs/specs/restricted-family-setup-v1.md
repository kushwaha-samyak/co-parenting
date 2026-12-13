# Restricted family setup v1

Owner: `services/api/internal/identity`; consequential domain enforcement remains
with `family` and `storage`. Scope: [family-setup.v1.json](../../api/scopes/family-setup.v1.json).
Status: implemented locally; development migration and release evidence are in
[the dated record](../verification/2026-12-13-restricted-family-setup.md).

## Approved development boundary

On 13 December 2026 the product owner explicitly selected: exactly two declared
parent accounts, a separate restricted family setup, child/care authority unavailable
until reviewed, and no workspace-owner removal of either declared parent. This is
a development product decision, not qualified legal review or permission to process
real-family data. @sam123ben owns product/domain delivery. Qualified legal, privacy
and safety reviewers remain unassigned; existing G02/G03/G07/G08/G10 release gates
are not represented as approved.

Existing generic workspaces are not converted to families. New setup membership
records a declaration and invitation acceptance only; it does not prove parentage,
legal authority, lawful contact, equal care time or agreement to a plan. Both declared
parents follow the same unavailable authority rules. No reviewer/approval endpoint,
parent ranking, surveillance or administrative override is introduced.

## Complete setup journey

Workspaces and files offers an explicit Generic workspace / Restricted family setup
choice. The family choice explains its limits before submission. The verified creator
submits a bounded name with a stable command key. POST `/api/v1/families` atomically
records the server-owned `family_setup` classification, creator and membership.
The existing private default workspace is preserved. GET groups/session, create
replay and invitation acceptance retain the classification on every persisted reopen.

The existing scoped invitation APIs are reused. A setup may have one live pending
invitation and at most two current declared parents. Inviting oneself is rejected.
Pending invitations grant no membership/data access. The intended authenticated
recipient explicitly accepts; expiry, revocation, pinned-recipient/email checks,
quota and replay remain authoritative. Concurrent accepts cannot add a third parent.
Same command/body replays; changed name/body conflicts. Unknown creation outcomes
retain the reviewed type/name/key in memory for same-command retry. No plaintext
recovery draft or offline queue is introduced.

The UI labels restricted setups, displays review status, hides parent-removal
controls and stops offering another invitation when full/pending. It offers return
to the private workspace; Help, Quick exit, personal profile/setup and sign-out stay
available. Mobile scope changes continue clearing caches and rejecting late results.
No child field or child login is introduced in this story.

## Authoritative scope and failure behavior

`identity.groups.kind` is persisted, defaulting existing rows to `workspace`.
Its update is not granted to the runtime. Only the dedicated creation operation
chooses `family_setup`; body-supplied kinds, roles and verification claims are
unknown fields and rejected. No global `is_parent` or client capability flag grants
permission. An optional read-only Group.kind is additive for mixed-version clients;
legacy payloads remain unchanged. Old clients cannot bypass the server restriction.

The Gin boundary has an exact method/route allowlist for personal setup, profile,
group roster/creation and invitations. All other selected-family APIs fail with
403 `family_authority_review_required` before input/storage. The family PostgreSQL
owner independently rejects restricted setups on reads/writes; file preparation
and target-sharing also recheck persisted kind. A user cannot select their private
workspace and share a file into a restricted family to bypass that rule. Metadata
roster reads recheck membership; foreign objects remain unavailable.

Two PostgreSQL triggers serialize on the group row, cap family membership at two,
and reject generic membership deletion. API and restricted-role SQL both enforce
these rules. Creator ownership supplies no deletion exception. The migration verifier
checks kind-column protection, both enabled trigger/function bindings and grants.

Errors reuse Error: 400 invalid input/authority claims; 401 missing session;
404 foreign/wrong/expired/revoked invitation; 409 command conflict, filled parent
slots or unresolved pending invitation; 403 review required; bounded 413 and
503 unavailable/unknown outcomes. New 403 response contracts are canonical. Error
and request logs contain no family names, payloads, keys, private locations or tokens.

## Lifecycle and migration

`0012_restricted_family_setup.sql` adds one classified metadata column and two
trigger functions/triggers. It does not backfill a parent role, delete/replace rows,
modify prior migrations, add a cloud service or alter existing generic memberships.
Family names, actor/membership references and original create command identity use
the existing synthetic development identity/group/audit lifecycle. These are personal
metadata, not anonymous data. Real-data retention/rights/reviewer and residency
approval remain separate gates; no automatic expiry, erasure claim or app backup
plan is introduced. Removal is unavailable until a reviewed access/recovery process
exists; inactivity, separation, relocation and disputed claims never auto-remove.

Deployment target: AWS development `737498657979`, `ap-south-1`, existing
`co-parenting-development-migrate` then `co-parenting-development-api` and companion
ZIPs, database `co_parenting`. No Kubernetes context/namespace applies. Named live
migration approval is required before merge triggers ordered delivery. On failure,
stop before API update and use an approved forward fix; no automatic rollback.

## Policy examples and executable acceptance

- Separation or an overseas move changes no membership or care. Generic owner
  removal is denied for either parent: `TestFamilyCreatorCannotRemoveEitherDeclaredParentThroughWorkspaceAdministration`.
- A disputed/wrong-recipient, revoked or expired invitation grants no access;
  one pending invitation must be resolved before another:
  `TestRestrictedFamilyReplayInvitationRecoveryAndForeignDenial`.
- An extra group collaborator is not a parent. Generic workspaces remain distinct;
  a third setup participant is denied in API/SQL:
  `TestRestrictedFamilyCannotAdmitAThirdDeclaredParent` and replay/foreign test.
- Plan replacement and child/care/file operations require reviewed authority:
  `TestFamilySetupIsCreatedByVerifiedAccountAndReopensAsRestricted` and
  `TestPrivateWorkspaceCannotShareFilesIntoARestrictedFamily`.
- User-reported relationship facts or model/legal-document text cannot activate a
  capability. The current setup type has no reviewed/approved state or approval API.

These examples define the restricted development model. Existing legacy preview
collaboration endpoints are not certified legal-parent authority or production
readiness by this increment. Shared child profiles (#26) require the later reviewed
resource-specific authority/lifecycle contract; they must not be unlocked merely
because the two candidate slots are filled. Native runtime acceptance is distinct
from component/SQL/contracts and compiled Android/iOS artifacts.


## Authorised roster names — story #26 increment

GET group members now includes optional read-only User.name from the persisted
provider directory `display_name`, only after current membership is rechecked.
It never reads the account-private preferred_name. No field is guessed when the
provider name is absent. Current member names appear on the roster and shared
person labels; generic removal confirmations retain the reviewed name, verified
email and exact command target. Restricted families still offer no removal action.
Raw IDs remain internal command identifiers, not display fallbacks.

This projection adds no permission, schema migration, stored copy or retention
period. Directory visibility was already disclosed in development notice version 2;
the new projection is narrower current-member disclosure, not new global discovery.
Names are current provider labels, not legal identity or parent verification.
[Name evidence](../verification/2026-12-13-member-names.md) records the real SQL
non-disclosure and rendered regressions. Child profiles remain unavailable under
the approved review-required boundary.

## Focused mobile setup — 13 December 2026

The current shared screen is Family & workspaces. Incoming invitations can be
refreshed in place; Create a family opens a focused form. Generic workspace and
staff actions are optional More options. Creation, named invitation review and
context switching use separate steps; a confirmed server result offers an
explicit Continue action followed by context confirmation. Original command
identity remains fixed after an unknown outcome. Definitive initial invitation
rejection permits correction; subsequent rejection cannot erase earlier uncertainty.
Two connected parents receive a connected state rather than a pending-slot prompt.
The [dated acceptance scope](../verification/2026-12-13-issue-25-simple-family-ux.md)
records the owner's explicit on-device testing deferral.

The later [reviewed child-access contract](reviewed-child-access-v1.md) supersedes
historical statements above that all child profiles are unavailable: each child
profile still needs its own current reviewed grant. Family setup itself grants no
child/care authority; general care/file/legacy collaboration routes remain denied.
