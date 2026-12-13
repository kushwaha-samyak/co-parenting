# Issue 25 — simpler family and invitation flow

Date: 13 December 2026. Owner: sam123ben. Story:
[#25 / E01-02](https://github.com/kushwaha-samyak/co-parenting/issues/25).
Development delivery only; no real-family/production readiness claim.

## Owner-directed acceptance scope

After the native acceptance gap was explained, the owner instructed:
“No not needed to test it on mobiles, just please do just continue the development”.
On-device iOS/Android testing is therefore explicitly deferred for this increment,
not reported as passed. This exception does not alter other stories' default
native requirements or waive qualified real-data/contact/retention/residency gates.
No simulator runtimes/accounts were installed or live invitations sent for this task.

## Implemented user journey

The shared iOS/Android screen now offers a short current-context card, incoming
invitations and an explicit refresh, and a primary Create a family action. Generic
workspace creation/invitations and staff tools sit behind More options. Changing
family/workspace is deliberate; the confirmation retains both reviewed names and
the exact server-issued target ID.

Creation, invitation composition, invitation acceptance and context switching each
have a focused step. Shared FormScroll provides keyboard dismissal and a Done
editing control. Cancel/keep-current actions return to the overview; Help and
Quick exit remain available. Header back is confined to the overview so it cannot
silently dismiss an in-flight focused command. Native hardware-back and rendered
layout/usability are unverified under the owner's deferral.

Successful creation/acceptance offers Continue to the returned family. It does
not silently select another context or infer authority. A separate switch review
explains unsent-change clearing and record separation. Inviting reviews the
actual family/workspace name and recipient; accepting identifies the invitation's
family and explains directory name/email disclosure and the child/care boundary.

Unknown creation outcomes keep the original name/type/key and freeze editing.
Unknown invitations likewise retry the same recipient/payload/key using an explicit Retry same invitation action. A reviewed invitation can be cancelled before sending; cancellation and editing are disabled once the original result is uncertain. A definitive
first rejection allows correction; a later rejection cannot erase an earlier
unknown outcome. Unavailable acceptance retains the current context and does not
show success. A failed refresh shows an actionable unavailable state, without presenting a cached empty inbox or stale invitation controls as current. A Check for invitations action discovers newly received invitations
without leaving the screen. Completed two-parent setups show connected status,
not instructions to wait for a nonexistent invitation.

The existing backend remains authoritative: exactly two declared-parent slots,
one pending invitation, verified creator, scoped recipient, expiry/revocation,
no pending/foreign access, no creator removal and no automatic child/care grant.
No API schema, migration, permission, dependency, provider or delivery change is
introduced. The account-menu label now matches Family & workspaces.

## Acceptance map

| #25 criterion | Evidence |
| --- | --- |
| Verified creator/minimal family recorded once | `TestFamilySetupIsCreatedByVerifiedAccountAndReopensAsRestricted`, concurrent stable-command family replay; focused create/retry component checks. |
| Only intended authenticated recipient; pending grants no access | Real SQL restricted-family wrong/pending denial and authoritative identity resolver; named invitation review component checks. |
| Expired/revoked/repeated/wrong acceptance stays safe | `TestRestrictedFamilyReplayInvitationRecoveryAndForeignDenial`; component unavailable/unknown acceptance and edit/retry cases. |
| Two accounts reopen; foreign family cannot read | Same restricted-family real SQL fixture reopens from both account contexts, checks exactly two memberships, rejects foreign roster reads. |

Historical two-real-Google-account native workspace evidence is retained at
[workspace acceptance](workspace-file-aws-2026-12-12.md); it is not represented as
native acceptance of this changed restricted-family UI. Owner-deferred device
acceptance is recorded above. Broader qualified real-family gates remain separate.

## Verification

The existing focused component suite passed before refactoring. New focused-form,
invitation refresh, navigation-label and first-rejection correction tests failed
before their implementations, then passed. Existing assertions were updated for
intentional progressive disclosure and the new next-step action; same-command,
no-premature-switch, target identity and parent-removal assertions remain.

- `./scripts/check.sh`: passed; 41 mobile suites / 200 tests, Go format/race/vet/build/vulnerability checks, mobile typecheck/lint/dependency checks, Expo Doctor 21/21, scope/contracts and workflow checks.
- `go test -race -tags integration ./internal/identity ./internal/httpapi` with
  Go 1.27.5 and the task-owned PostgreSQL 17.12 disposable fixture: passed. Shared
  development SQL was not used as a test fixture.
- Typecheck and lint passed; no new native/API dependencies.
- All five Lambda ZIPs built; atlas page 03 rendered and its test passed. Changed-doc links/JSON/SVG and `git diff --check` passed.

Commit, hosted verification, iOS/Android artifact builds, deployment and restored
private repository visibility will be linked from the final #25 delivery comment.
A build is compilation/packaging evidence, not on-device acceptance.
