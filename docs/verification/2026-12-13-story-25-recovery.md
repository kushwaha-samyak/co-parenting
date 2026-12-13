# Story #25 creation and invitation recovery — 13 December 2026

Scope: close the confirmed creation-retry gap in existing onboarding without
claiming generic workspaces establish parent/legal authority. The parent epic and
#25–27 remain open until their full acceptance gaps are resolved. No new provider,
permission, SQL migration, paid service or native dependency is introduced.

## Reproduction and change

A failed creation left the name editable and generated a new command when edited.
If the first response was lost after commit, the second command could create a
second workspace. The rendered regression failed with editable=true rather than
false. Creation now keeps its reviewed trimmed name/key fixed and exposes retry.
Success recovers the existing result, clears inputs and reloads actual workspaces.

A second regression first failed because a later validation rejection unlocked a
request whose earlier outcome was unknown. It now retains the original request.
Initial definitive 400/401/403/404/413/422 responses permit input correction;
ambiguous network/server/command-conflict outcomes retain the approved command.
No new command is posted automatically. Recovery state remains in memory; users
are told to retry before leaving. Cross-restart recovery storage is not claimed.

The test fixture initially hit module resolution when Jest was invoked from the
repository root, then an incomplete APIError mock. Running the normal mobile npm
entrypoint and reusing the real error class corrected the harness. Neither harness
failure is counted as the intended behavioral red result. Assertions were retained.

## Verification

- Focused GroupsScreen: both behavioral failures observed before their fixes;
  6 tests passed afterward.
- Added real restricted-role SQL acceptance for eight concurrent creates with
  one command, changed-body conflict, eight concurrent accepts, two-account
  persisted reopen, wrong/pending-recipient denial, exactly two memberships and
  removed-member replay denial. This expands acceptance of existing server
  behavior; no server implementation was changed to make this test pass.
- `GOTOOLCHAIN=go1.27.5 TEST_DATABASE_URL=<owned loopback UTF-8 PostgreSQL 17.12>
  go test -race -tags=integration ./internal/identity` passed. Databases are
  per-test disposable fixtures on owned port 55593, never shared development.
- Full shared gate and exact hosted build/deployment results follow after completion.

Historical native create/invite acceptance is in
[workspace delivery](workspace-file-aws-2026-12-12.md). New native runtime acceptance
of the error/retry UI remains outstanding and is distinct from successful builds.
Current location/policy setup is delivered by PRs #131/#132; authority/contact
review, child profiles and shared human names remain separate epic gaps.
