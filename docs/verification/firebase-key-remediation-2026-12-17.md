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
The prior key remains active until the replacement binary is verified.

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
return and 0/1/1440/1441-minute duration boundaries remain asserted. Full signed
replacement build/history/revocation results are pending.

Replacement instructions and direct console links are in
[the client configuration guide](../../apps/mobile/firebase/README.md).
Distributed Android binaries necessarily contain a client API key. Source secret
storage does not replace Google's application/API restrictions or app authorization.
History rewriting cannot erase independent clones or GitHub cached pull-request
references; those need separate cache removal by GitHub Support if retained.
