# Profile name and stable user ID — AWS development, 12 December 2026

The approved profile increment is deployed from `b2b16f28a9186f29c8d5f3289ef329e89678b731`.
Migration `0010_profile_display_name.sql` is applied. Existing `0009_parent_directory_email.sql`
and its checksum are preserved. This evidence covers this increment; it does not
mark every MVP1 story, production delivery or store release complete.

## Implemented and deployed

- `PATCH /api/v1/profile` saves a private preferred name; strict input permits only `name`.
- Profile exposes the stable, read-only `userId`. Cognito assigns the subject at signup;
  `identity.users.id` persists it. A name change or Google re-login retains the same ID.
- Private `preferred_name` stays separate from Google-refreshed parent-directory `display_name`.
- Profile uses shared controls, Edit/Save/Cancel, preserves failed drafts and has a compact back icon.
- Mobile requests have two active and sixteen waiting slots, bounded deadlines and account/workspace
  checks before queued dispatch. This is in-memory request admission, not offline command replay.
- Concurrent registration for the same verified subject is serialized transactionally; a different
  subject cannot take over its email. Published sender email-invitation budgets are retained.

## AWS identity and release verification

Target: account `737498657979`, region `ap-south-1`, development database `co_parenting`,
API `https://co-parenting-dev.tesserix.app`. SSO identity was verified before mutation.
Production was not changed. The named migration and release had owner approval.

The release workflow succeeded. Independent read-only checks then matched all five
Lambda ZIP hashes to locally built approved source, all eleven migration filenames/checksums
and the narrow runtime permissions. 111 paced strict JSON HTTP probes covered 37 operations
without redirects. These probes establish transport/authentication boundaries; real SQL and
native journeys supply the behavioral evidence.

- [Verify](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48928744382)
- [Development deployment](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48928744365)
- [Signed Android build](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48928744424)
- [Sanitized machine evidence](profile-name-aws-2026-12-12/progress.json)
- [Lambda hashes](profile-name-aws-2026-12-12/lambdas.json),
  [schema checksums/permissions](profile-name-aws-2026-12-12/schema.json),
  [HTTP probes](profile-name-aws-2026-12-12/http.json)

The earlier live 0009 release was reproduced byte-for-byte before layering this change,
so this deployment retained its parent search/directory implementation. Its subsequently
published email sender budget and SQL regression were reconciled into main before this release.

## Checks actually run

- `./scripts/check.sh`: passed; mobile 136 tests across 33 suites, typecheck and lint included.
- `go test -race -tags=integration ./...`: passed against isolated disposable PostgreSQL.
- Registration concurrency regression repeated 25 times: passed after the transaction lock fix.
- Final sender-budget identity SQL/race, identity unit/vet and all Lambda builds: passed.
- After keyboard correction, full mobile test/typecheck/lint gate: passed.
- Corrected iOS Release simulator build and managed-signed Android build: passed.
- Independent release verifier: five hashes, eleven migrations/permissions and 111 probes passed.
- Hosted signed Android build: passed separately; no store submission occurred.

The first SQL run exposed a real same-subject registration race. The original native Android
single-tap Save check exposed a swallowed tap while the keyboard was open. These failures were
retained privately, corrected, and rechecked. No assertion or test timeout was weakened.
Some mobile suites initially timed out under concurrent compilation; the unchanged suites then
passed separately and in the complete gate with reduced build contention.

## Native profile acceptance

Separate real accounts were used on iPhone 17 Pro Max/iOS 26.5 and Android emulator-5566,
following the owner's platform/account assignment. Tokens were not extracted. Each platform
passed profile account verification, preserving app/account data through signed in-place updates,
editing a unique synthetic name, saving with one tap while the keyboard remained open,
cold reopen, actual Google sign-out/sign-in, unchanged name and user ID, restoration of the original
visible name and compact back navigation. Android also cold-reopened the restored original name.

The corrected native source digest is
`ba26abe56af126fb4b18e099c2b5244d0699be195da84820bde89479094225c0`.
iOS executable SHA-256:
`500e9798aa7209372e4ab225900470e6420abc45ae175ff641d7da74608427b8`;
iOS embedded bundle SHA-256:
`a6adda3d8b3042de7b922066d42ee800b65232cbe93db2f81c18ef6b9ead2243`.

Acceptance spans the original runs and explicit completion runs. iOS accessibility-coordinate
interaction and capture ordering were corrected after a tap failed. Android's restoration first
left a character beyond its cursor; moving the cursor to the end before erasure restored the exact
original, which then survived a cold restart. A first iOS signout/reopen sequence failed; a controlled
signout, signed-out cold reopen and actual Google re-login subsequently passed. These are recorded
as failure history rather than turning failed suites into a single fictional passing run.

During subsequent file checks, both apps once showed session-verification recovery UI on
launch. The observed CloudWatch window had zero Lambda throttles/errors; observed application logs
were HTTP 200. The next launch succeeded on each, with the recovery branch skipped. Subsequent iOS file setup also exposed that simctl launch alone retains a running app’s workspace. The file harness was corrected to explicitly terminate/relaunch before selecting the workspace; prior profile cold-reopen checks already explicitly terminated. The transient
cause is unconfirmed. Installed executable/APK hashes were unchanged. This remains a recorded runtime
observation; successful builds are not offered as an explanation for it.

The hosted CI APK (versionCode 18) was then installed over versionCode 15 with matching managed certificate SHA-256 `a18cec303e24a523108d6db4582a4fdb17161b982858e32c1fee6cf5cce29e06`. The account, original name and same ID survived, and back navigation passed. [Hosted artifact evidence](profile-name-aws-2026-12-12/hosted-android.json) records APK SHA-256 `6d36f60608d1ce8f4ff79b2d7b454b5a0c1445e89c08ee4777c6f1fbe25eda75`.

Raw screenshots, command traces, actual names/emails/IDs and signed URLs remain private task artifacts.

## Real native file-sharing acceptance

Both directions passed against the deployed API and real S3 using unique synthetic text fixtures:
Android picker upload → server checksum verification → private state → explicit view-only share →
iOS opens actual contents → Android revokes → fresh iOS session scans the complete file list and
confirms absence. Then iOS picker upload → private verification → explicit share → the hosted
Android versionCode 18 APK opens actual contents → iOS revokes → fresh Android session scans the
complete file list and confirms absence. The recipient had no Manage control for either shared file.
Both real accounts had previously accepted an actual invitation and selected the same test workspace.

[Native stage receipts](profile-name-aws-2026-12-12/native.json) and
[sanitized passing JUnit](profile-name-aws-2026-12-12/native-passed-stages.xml) contain 19 successful
profile/file stages across the recorded runs. The iOS system picker hides filename extensions; its
selector was corrected to the visible stem before selection. A list-scan command syntax failure was
corrected and the complete scan was rerun; no failed scan is represented as passing.

Revocation denies fresh access; existing signed links can remain usable for up to ten minutes,
as the confirmation screen states. These checks do not claim immediate invalidation of an issued
URL or permanent S3 object erasure. Synthetic uploaded bytes remain private after revocation.

## Remaining MVP scope and Slack

Other MVP1 stories and policy/release decisions remain open. These checks used two existing real
accounts; a brand-new third Cognito account signup was not exercised. Server first-persistence and stable-identity behavior have real SQL/race coverage, while native acceptance verifies that the
existing accounts retain their IDs across edits and Google re-login.

The owner identified [onboarding-app](https://ranjeet-samyak.slack.com/archives/C0CSFMMRHTJ).
The connected Slack account returned `channel_not_found`; AWS secret metadata contains no Slack
credential. No notification implementation or test message is claimed. A channel-installed Incoming
Webhook is the smallest delivery mechanism; an outbox should emit only after first durable user creation,
carry a minimal approved name/email/ID projection and registered-user total, and exclude returning logins.
[The integration proposal](../architecture/slack-onboarding.md) records retry/duplicate/privacy requirements.
Runtime activation still needs a webhook or bot credential provisioned securely for that workspace/channel.


## Concurrent main delivery preserved before publishing evidence

Main advanced to `8716f43a50916c0713d399c085370d32c56fab8d` with a private-upload activity
visibility fix and invitation email presentation improvements. The evidence commit was rebased
over that delivery, preserving its SQL regression, email tests and documentation. No mobile,
OpenAPI or migration changes were introduced by that reconciliation. Native APK/source receipts
above remain bound to `b2b16f2`; the final backend includes the later activity/email changes.

`go test -race -tags=integration ./internal/delivery ./internal/email` passed locally against
isolated disposable PostgreSQL. All five Lambda artifacts were rebuilt, matched to the completed
[development deployment](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48931786303),
and matched again after 111 further strict JSON boundary probes over 37 operations. All eleven
migration checksums/runtime permissions matched. Its
[Verify run](https://github.com/kushwaha-samyak/co-parenting/actions/runs/48931785985) also passed.
[Final preserved-main evidence](profile-name-aws-2026-12-12/preserved-main/http.json),
[hashes](profile-name-aws-2026-12-12/preserved-main/lambdas.json) and
[schema](profile-name-aws-2026-12-12/preserved-main/schema.json) supplement the original b2b16f2 receipts.
