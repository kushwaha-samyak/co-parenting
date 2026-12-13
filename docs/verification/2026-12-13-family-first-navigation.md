# E01-05 / #143 — family-first navigation

13 December 2026. Owner: sam123ben. Epic #3. Specification:
[family-first navigation v1](../specs/family-first-navigation-v1.md).

Scope: My family, Families and My records replace generic workspace administration
in normal parent flows. Existing records/IDs/permissions stay intact. Revocation
of older access remains available only in the explicitly labelled existing-access
view; it never removes a declared family parent. No data migration or deletion.

The owner explicitly deferred developer-run device testing and requested a new
signed APK URL to install/test themselves. Device usability and hardware-back
acceptance are not claimed. Real-data operating/legal gates are not waived.

## Automated evidence before delivery

- `./scripts/check.sh`: passed; 41 suites / 205 tests, Go format/race/vet/build/vulnerability checks, mobile typecheck/lint/dependency checks, Expo Doctor 21/21, contracts/scopes and workflow checks.
- Real PostgreSQL: `go test -race -tags integration ./internal/identity ./internal/httpapi ./internal/storage` passed using Go 1.27.5 and task-owned PostgreSQL 17.12 disposable databases.
- Five Lambda ZIPs built; atlas page 03 rendered and its test passed; changed-doc link/JSON and diff checks passed.
- New family-only navigation and family-context records entry tests failed before
  implementation. Restricted family sharing-target and failed-sharing lookup tests
  failed before their implementations. A family-scope documents assertion failed
  before removal of that ineligible action. Existing unknown-command, target,
  context confirmation and membership denial tests remain; legacy revocation is
  exercised in the explicit existing-access view.
- Authenticated Family tab enters the real connection flow; the signed-out
  prototype remains separate. Mixed legacy/family data is classified solely by
  the server-owned kind. Current generic group membership is not fetched for
  normal family navigation or used as a private/parent-authority inference.
- My records does not call the file API while a family context is active. Existing
  file visibility/edit/delete/share flags remain authoritative; sharing errors
  do not display a cached private state. File targets omit family scopes whose
  reviewed child-profile authority does not allow file sharing.

The Go service/contracts/migrations are unchanged. Identity, HTTP and storage
fixtures use isolated disposable PostgreSQL targets, never shared development.
The final story/PR comment will link exact hosted checks, iOS/Android builds,
deployment hashes/schema checks, the private APK prerelease and restored-private
repository visibility. Packaging is not on-device acceptance.
