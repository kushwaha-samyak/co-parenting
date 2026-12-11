# Signed-in messaging and co-parent connection — 11 December 2026

## Delivered UI behavior

Messages no longer offers Testing as / Switch to Alex or Jordan. Authenticated mode requires the verified account context before reading or composing; there is no fallback to a synthetic parent when hosted identity is missing. Explicit local auth-off fixtures remain a separate unauthenticated prototype, fixed to Alex, with the existing local warning visible.

The signed-in screen shows the active workspace, sending account email and all other current workspace members who can read the shared record. A membership-check failure offers retry without presenting an empty recipient or composer. A workspace with no other member offers Connect your co-parent and Refresh connection; composition opens after another member has accepted and membership is refreshed. Pull-to-refresh reloads the conversation. The workspace screen explains separate Google accounts, invitation acceptance and selecting the same workspace; its invitation control is labelled Invite co-parent.

These are workspace-shared records, not private direct messages. Every current member can read the workspace conversation. If more than two members exist, all other members are displayed. No email/SMS/WhatsApp delivery or live chat/push delivery is implied.

The existing client removes X-Local-Parent in authenticated mode and supplies the access token and selected X-Group-ID. The API derives the actual sender from the verified principal and checks current workspace membership. Existing account/workspace generation guards and stable command recovery remain intact. API schemas, persisted message format and invitation authorization are unchanged. The new UI requires a peer for composition; this is not a new server-side restriction on private workspace records.

## Automated verification

TDD regression run initially failed for all five new screen scenarios: visible test identity switch, absent recipient disclosure/connection action, hosted identity fallback and missing participant-check recovery. After implementation, the focused screen and client boundary tests pass. The added authenticated-request test verifies the bearer token, selected workspace, stable command key, unchanged draft and absence of the synthetic actor header. Additional coverage checks all recipients are disclosed in a workspace with more than two members.

Final `npm test`: 26 suites and 98 tests passed. `npm run typecheck` and `npm run lint` passed. `npm exec -- expo-doctor`: 21/21 passed. `git diff --check` and updated atlas JSON/SVG parsing passed.

Direct iOS computer-use navigation displayed the updated local Messages screen without the Testing as / Switch to Jordan block. Authenticated sender/peer/empty/error states and authenticated request headers were verified in component/client tests. No real two-account acceptance is claimed from these tests. Shared navigation/login and Android build results are recorded in [mobile design verification](mobile-design-2026-12-11.md).

## Two-account acceptance — deferred at the user's request

Use two distinct Google accounts in the authenticated development app. Do not use the auth-off local prototype for this test.

1. Parent A signs in, opens Messages and chooses Connect your co-parent. In Workspaces and files, A invites Parent B's exact Google email to the intended active workspace. This creates an in-app invitation; no invitation email is sent. The invitation expires after seven days and grants no access before acceptance.
2. Parent B signs in separately, opens profile menu → Workspaces and files → Invitations for you, reviews the workspace and accepts explicitly. B selects that workspace after joining; joining alone does not switch the active workspace.
3. Parent A returns to Messages and taps Refresh connection. Both parents must see the same workspace and the other account under Shared with. Each screen must show its own account under Sending as.
4. A sends an approved child-focused message. B refreshes Messages and verifies exact subject/body, correct sender and workspace. B replies; A refreshes and verifies the reply. Reopen the apps and verify both records remain.
5. Verify private workspaces do not expose shared-workspace records; a third uninvited account sees neither the records nor membership. A pending invitation must not grant reads or writes.
6. Verify failed membership lookup offers Retry connection, interrupted sends retry their original command without duplicates, and account/workspace changes cannot replay an old draft in a replacement scope. Do not test member deletion or credential changes without the required specific approval.

No invitations, account changes or real messages were sent for this task. Production deployment, two-provider-account acceptance, Android and accessibility acceptance remain separate checks.
