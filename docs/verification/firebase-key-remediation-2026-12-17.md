# Firebase client key remediation — 17 December 2026

The owner reported GitHub secret-scanning alert #1 and authorised removal from
Git history plus replacement/revocation of the exact Firebase Android key.
The alert points to the Android client JSON in commit d13915e. Earlier review
treated it as public client configuration; that did not prevent GitHub's alert.
No secret value is recorded here.

Read-only Google metadata confirmed the existing key is restricted to package
app.tesserix.coparenting, four approved signing certificate fingerprints, and
Firebase Installations / FCM Registrations APIs. Authenticated identity was
samyak.rout@gmail.com; the exact target project is co-parenting-517401
(185081039449), global API keys. No unrelated project, billing or server sender
credential is changed.

A replacement was created with identical restrictions. Its value was transferred
programmatically into repository Actions secret ANDROID_GOOGLE_SERVICES_JSON
without displaying it. A synthetic Firebase installation using the replacement
was accepted (HTTP 200); returned credentials were not displayed or retained.
The prior key was retained only until the replacement binary was verified;
revocation is now confirmed below.

Android build/explicit Play workflows now materialize the ignored client JSON
with owner-only permissions and validate the project/package. The EAS upload
includes that local file; fork checks and iOS workflows receive no secret.
Malformed, empty, foreign-app and server-credential payloads fail without being
written or logged. The focused writer/store/workflow tests passed. Expo Doctor
also passed all 21 checks with no local client file, verifying fork/iOS checks
need no replacement secret. `./scripts/check.sh` passed from a clean detached worktree (the original
checkout contains an unrelated ignored Go helper that fails its gofmt scan).
The gate passed Go race/vet/build/vulnerability checks, typecheck/lint,
78 suites / 514 tests on the iOS Jest preset and separately the Android preset,
21/21 Expo Doctor checks, and delivery tests. A two-commit redacted Gitleaks
scan reported no new leaks. The seven newly merged main tests expecting typed
event fields failed first, then passed after conversion to real picker
interactions: impossible dates, unknown timezone search, disabled earlier travel
return and 0/1/1440/1441-minute duration boundaries remain asserted. Signed
replacement build, history audit and revocation results are recorded below.

Replacement instructions and direct console links are in
[the client configuration guide](../../apps/mobile/firebase/README.md).
Distributed Android binaries necessarily contain a client API key. Source secret
storage does not replace Google's application/API restrictions or app authorization.
History rewriting cannot erase independent clones or GitHub cached pull-request
references. GitHub still serves the old commit by hash; the owner explicitly
accepted that remaining cache limitation after confirmed revocation.


## Completed rotation and history audit

The existing emulator's debug binary rebuilt successfully. Before installing in
place, the signer matched the installed app; resource inspection confirmed the
replacement key was present and the old value absent. Signed-in navigation
reopened after installation, app/session data were preserved, and font scale
remained 1.0. No new emulator was created.

The exact old Google key was deleted only after these checks. An independent
Firebase request rejected it as invalid (HTTP 400), while the replacement still
registered successfully (HTTP 200). GitHub alert #1 read back resolved/revoked.
Neither key value was displayed. ANDROID_GOOGLE_SERVICES_JSON contains the
replacement; no new AWS secret service/cost was introduced.

A protected mirror rewrote 45 affected branch/tag refs atomically with explicit
leases. All names were preserved and no branch protection setting changed.
The audit scanned 3,979 reachable objects, found zero old/new credential matches,
and found no commits for the removed client JSON path. Latest main's source
tree was identical before/after rewriting (67e43ef after the rewrite). Recovery
bundle and redacted evidence remain owner-only under the local private temporary
remediation directory. Collaborators must use rewritten history; do not merge
old history back into it.

## EAS archive correction

Signed CI runs 49934850187 / 49935548049 failed because EAS CLI 28.2.0 reads
.easignore from the Git repository root, not apps/mobile. The initial app-local
rule therefore did not include the ignored client file. A synthetic fixture
using the actual pinned EAS GitClient archiver reproduced the omission first.
Moving the policy to root fixes inclusion while excluding local environment
files, signing credentials, generated native folders and Git metadata. The same
real archiver regression is required before APK/Play builds; it never copies or
reads the real client configuration. Focused writer/store/archive and workflow
checks passed. Hosted signed APK run 49950843186 passed. Independent checksum,
release-signature,
package and nondebuggable checks passed; programmatic resource inspection
confirmed the replacement key and absence of the revoked key. See
[build recovery](build-recovery-2026-12-17.md) for exact build receipts.

The owner accepted the remaining GitHub commit-cache limitation after revocation;
no GitHub Support escalation is required. The replacement stays in Actions secret
ANDROID_GOOGLE_SERVICES_JSON, and the repository remains public.
