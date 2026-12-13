# Epic E01 review — 13 December 2026

Read live epic [#3](https://github.com/kushwaha-samyak/co-parenting/issues/3),
stories #24–27, all acceptance criteria, assignments, MVP 1 milestone, project
status and discussions. All were open/in Backlog; no comments supplied additional
acceptance. Starting tree was clean at `65e21bc`. The GitHub connector returned
404; authenticated `gh` supplied the actual issues.

## Acceptance assessment

| Story | Criteria and existing evidence | Result |
| --- | --- | --- |
| #24 personal session | Verified-subject/no-email-link signup; single-flight refresh/outage recovery; sign-out/generation isolation; hosted authentication and recovery. [Latest session acceptance](session-recovery-2026-12-12.md#latest-completed-acceptance) includes SQL, separate iOS/Android real expiry, sign-out/cold restart/relogin and the [AWS audit](mvp1-aws-delivery-2026-12-12.md). | Development acceptance complete; distinct-account native switching, fresh third-party signup and production readiness are not claimed. |
| #25 create family / scoped invitation | CreateGroup atomically records verified creator/membership with stable command identity. Acceptance verifies recipient, expiry/revocation and current membership on replay. SQL covers pending/wrong-recipient/foreign/revoked denial; [native AWS evidence](workspace-file-aws-2026-12-12.md) proves two distinct accounts join a workspace. | Generic workspace capability accepted; authority-reviewed family and contact policy remain missing. |
| #26 context / child profiles / switching / removal | Active workspace and verified emails exist. HostedGate clears queries before selecting; transport rejects queued and decoded old-scope responses. SQL removal and file membership generations deny subsequent API access. No child profile API/UI/persistence exists; User schema has no shared human-name field. Issued download URLs remain valid for up to ten minutes. | Partial. Child-data contract, authorised name projection, approved family-parent removal and new native acceptance remain open. Literal immediate invalidation of issued download URLs is not implemented. |
| #27 authority policies | Governance research contains separation/disputed-invitation/access-change proposals and accountable owner roles. Workspaces permit 100 members and creator removal; swaps require exactly two current members. | Proposed/partial. Member count and workspace ownership do not establish parent roles. Qualified policy approval and executable family-authority scenarios remain open. |

#24 was assigned to `sam123ben` and closed with an evidence comment under the
user's explicit instruction. Epic #3 and #25–27 were assigned to the same owner.
The epic and #25–27 remain open. The family-authority gap is consequential, not
an assumption that historical code is absent. No project-status mutation,
commit, push or deployment is included in this increment.

## Development and policy inputs

The owner requested preferred name and birth year, with no child login. Birth-year
optionality, family authority/disclosure and scoped retention remain to be bound
in the implemented contract. A product question is pending on exactly two adult
parent accounts, other workspace members excluded from child data and reviewed
parent removal. This does not itself resolve qualified real-data release gates.
See the [governance gate register](../governance/australia/delivery-and-assurance.md#open-decision-and-release-gate-register).

Two rendered regressions failed first on missing reviewed context, then passed:
workspace switching now names source/destination; member removal names the
recipient/workspace and explains exactly-two-current-member decision availability.
Cancel performs no operation and reviewed IDs remain attached to their labels.
This action does not determine parental authority or change existing care.
Existing server authority, cache clearing and download-lease behavior are retained.
This is a local increment toward #26, not complete story acceptance.

## Checks and environment

- Initial session, HostedGate, hosted/workspace transport and GroupsScreen:
  5 suites, 30 tests passed.
- Switch regression: failed on missing source/destination text, then passed.
- Removal regression: failed on missing recipient/workspace text, then passed.
- Focused final GroupsScreen run: 4 tests passed.
- SQL uses an owned PostgreSQL 17.12 cluster on loopback port 55593, restricted
  runtime-role connections and per-test disposable databases. Port 55483 was
  occupied; the other server was preserved. Initial SQL_ASCII initialization
  caused the unrelated Unicode profile-name fixture to fail its constraint.
  The owned server was stopped and a fresh UTF-8/en_AU cluster initialized;
  no assertion or migration was weakened.

Final UTF-8 SQL run passed:
`TEST_DATABASE_URL=<owned-loopback-target> GOTOOLCHAIN=go1.27.5 go test -race -tags=integration ./internal/identity ./internal/hosted ./internal/httpapi ./internal/googleidentity`.
The owned server was stopped afterward; no shared database was used.

`./scripts/check.sh` exited 0: canonical contract drift, Go format/race/vet/build
and vulnerability checks, mobile audit/typecheck/lint, 37 suites/171 tests,
Expo Doctor 21/21, and repository delivery/workflow fixtures passed. EAS/Play
messages in fixture output are simulated, not actual builds or submissions.
Logs remain task-local under `.local/epic3-review/`.

Atlas page 03 was updated/rendered without changing historical supplied
screenshots or publishing the live board. JSON/SVG/link and diff checks passed. New iOS/Android acceptance
of these confirmations is outstanding; historical native reports establish only
their named builds/journeys. Local synthetic development remains authorised;
family-authority product decisions and qualified real-data release review are
distinct requirements.


## Subsequent publication checkpoint

The owner authorised continued commit, push, PR merge and development deployment.
The confirmation increment was rebased by applying only its scoped changes to
current main `e4fc46d` in an isolated worktree. Later mandatory location/notice
onboarding is delivered by PRs #131/#132; that source explicitly leaves family
authority unresolved and does not supersede this review's authority findings.
The new text refers specifically to care-swap decisions, matching the existing
exactly-two-member server contract. Publication and exact build results follow.


## Subsequent owner decision and delivery

The owner approved a separate restricted setup with exactly two declared parent
accounts, no child/care capability until review, and no creator removal of either
parent. The [restricted setup contract](../specs/restricted-family-setup-v1.md)
and [local evidence](2026-12-13-restricted-family-setup.md) supersede the earlier
pending product question for this development boundary. They do not invent a
qualified reviewer or enable shared child data.

PR #134 merged as `130339af4f2813c93b27688acd83800a50252d25`: exact-main Verify,
Deploy development and iOS build passed. All five independently built Lambda hashes,
12 canonical migration checksums/runtime grants and five live liveness/auth probes
matched. PR #135 merged as `afab9f24215c709f432a903aa5f9bae9c653030c`: exact-main
Verify, development deployment and iOS build passed. Android builds are queued/running
sequentially; the owner explicitly authorised continuing without blocking on builds.
No story was closed from those build results. No new live migration ran in #134/#135.
