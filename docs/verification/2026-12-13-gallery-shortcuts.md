> Historical increment evidence. The later [family-docket verification](2026-12-13-family-docket.md)
> supersedes workspace-sharing copy, counts, native artifact and release status below.

# Gallery action shortcuts — 13 December 2026

Local change; no commit, backend deployment or permission-policy change.

Ready-file details now expose Share directly. Long-pressing a Gallery tile opens
the native Share/Delete/Cancel menu. Only the owner can share; removal requires
the existing removal grant. Pending uploads and view-only recipients have no
shortcut menu. Custom accessibility actions reach the same flows. Shortcuts
open a compact detail review without the large preview or Open/Download buttons.
Sharing still requires choosing a workspace and confirming the reviewed grants;
Delete opens the existing explicit removal confirmation and retention disclosure.

The two supplied screenshots were preserved unchanged:
[original details](../architecture/snapshots/2026-12-13-gallery-details-before-shortcuts.png)
and [original grid](../architecture/snapshots/2026-12-13-gallery-grid-before-shortcuts.png).

## Verification

- TDD: the direct Share test failed on the missing button before implementation.
  The long-press tests then failed because no menu/review existed. Both passed
  after implementation.
- Focused Gallery/FileActions run: 2 suites / 29 tests passed, including explicit
  confirmation, owner-only sharing, granted recipient deletion, pending/read-only
  refusal and screen-reader access. Existing tests preserve reviewed revisions
  through refresh and the same approved body/key on unknown-outcome retries.
- `npm run typecheck` and `npm run lint` passed.
- `./scripts/check.sh` passed: 39 mobile suites / 201 tests, Go race tests/vet/
  build/vulnerability checks, dependency audit, contract checks, Expo Doctor
  21/21 and delivery-script tests. Some asynchronous React `act` warnings appear
  in existing test paths; no test was skipped. Full log is ignored at
  `.local/gallery-shortcuts-check.log`.
- iOS Release rebuild passed using the same workspace, scheme, ad-hoc Simulator
  signing, derived-data path and six-job command recorded in
  [native-source evidence](2026-12-13-gallery-native-sources.md). The current AWS
  development endpoint and authenticated session are retained.

Native review results are appended after installation. No live sharing grant or
file deletion is authorized by these UI checks. Android runtime acceptance is
still open; component tests do not prove the native Android menu.
