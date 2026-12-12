# Parent directory and invitation email — 12 December 2026

## Delivered behavior

Registered parents are discoverable in our PostgreSQL database by verified name
prefix or exact email, with masked address hints and server-resolved recipient
IDs. Every parent is discoverable; there is no opt-in flag. Existing rows without
a provider name acquire it on their next authenticated app request. Invitations
never grant membership automatically. Both Today and the bell show pending
invitations independently of workspace activity.

Optional transactional email commits with the invitation and one durable job.
The global email adapter supports Resend and SES. Development selects Resend
because SES ap-south-1 is sandboxed. The sender is
`Common Ground <noreply@tesserix.app>`. The generic template excludes child,
workspace and file details, explains private-preview installation and Google
sign-in, and requires explicit acceptance. The public `/join` instructions return
200. Accepted means provider acknowledgement, not inbox delivery or reading.

New email requests are limited to twenty per parent per hour across workspaces;
replaying the same command does not consume another slot. Rejected, ambiguous
and interrupted sends remain distinct and are not blindly resent or switched
providers. Queued invitations are rechecked for current authority and validity.
A selected recipient's invitation cannot follow a recycled email address.

Uploads remain owner-private until explicit sharing. Shared access defaults to
view only, with independent owner-granted rename/removal permissions. Read leases
last 600 seconds. Upload-ready activity is owner-only too: another member cannot
learn a private file identifier from the workspace feed. The SQL regression
first reproduced that disclosure, then passed after the filter was added.

## Local and hosted verification

Commands actually run from the feature worktree:

- `./scripts/generate-contracts.sh` and `./scripts/check-contracts.sh`: passed.
- `./scripts/check.sh`: passed on the combined profile/auth/email source and again
  after the activity fix; **33 mobile suites / 136 tests**, typecheck/lint,
  dependency checks, Go race/vet/build/vulnerability checks and Expo Doctor 21/21.
- Isolated local PostgreSQL: `GOMAXPROCS=2 go test -p 2 -race -tags=integration
  ./...` passed on the combined source. The added private-activity regression and
  affected delivery/HTTP integration packages passed afterward with real runtime
  roles. The shared development database was not used as a test fixture.
- `./scripts/build-lambda.sh`: all five arm64 ZIPs built and passed integrity
  checks. Final API and dependent worker releases were verified against their
  local artifact hashes. Existing schema verification code remained identical.
- Native Android `:app:assembleRelease -PreactNativeArchitectures=arm64-v8a`:
  passed. Existing EAS certificate matched the installed app; version 15 installed
  with `adb install -r`, preserving application data. Final integrated source was
  also built and signed as a candidate artifact; a separate profile draft on the
  shared emulator was preserved rather than overwritten.
- iOS: final production Hermes bundle and assets were embedded in the existing
  compatible simulator runtime, matching entitlements and verified ad-hoc
  simulator signature. The data-preserving update retained the supplied account.

Verified development profile `tesserix-development`, account `737498657979`, region
`ap-south-1`, database `co_parenting`. The owner explicitly approved
`0009_parent_directory_email.sql`. It was migrated and verified before the first
email API/worker release. Main subsequently retained the increment, added the
separately approved `0010_profile_display_name.sql` and fixed concurrent first
registration. Those changes were merged into this branch. Latest live migration
logs match all eleven canonical file checksums and restricted runtime grants.
No existing migration checksum changed.

The core sharing implementation was merged through PR #114. PR #115 carries the
remaining email limit, private activity guard and dated acceptance evidence.
Final deployment verification checks all five Lambda `CodeSha256` values,
`LastUpdateStatus=Successful`, unauthenticated session denial, public JSON
liveness and the invitation landing page. Main deployment acceptance follows the
final merge; source and deployed commit are reported separately.

## Real native invitation journeys

Using the two supplied accounts, without extracting authentication credentials:

1. iOS created an empty verification workspace and found the Android parent by
   name and exact email. It reviewed and sent an invitation through the app.
   Reopening outgoing invitations showed Resend provider acceptance.
2. Android displayed that invitation on Today and in the bell, reviewed it,
   explicitly accepted and selected the shared workspace. Its intended account
   was verified in the account menu.
3. Android created a different empty workspace, found the iOS parent through the
   database and sent an in-app-only invitation. iOS displayed it on Today and in
   the bell, reviewed it and explicitly accepted.

Android initially stalled at startup and timed out UI capture. A data-preserving
emulator reboot and the normal in-app Google recovery reopened the intended
account. Native selectors that became stale stopped before a decision and were
resumed from persisted state. No assertions or timeouts were weakened. No app
data was uninstalled or cleared.

The additional real-account Android file-picker smoke was interrupted when a
separate profile test navigated the shared emulator to an unsaved name editor.
That extra upload is **not counted as passing**. Interaction with that device was
paused to preserve the draft. Earlier independent synthetic iOS/Android picker,
sharing and actual development S3 acceptance are retained in
[the sharing evidence](private-file-sharing-2026-12-12.md); the file-owner and read
lease contracts remain covered by isolated SQL/HTTP and actual S3 checks.

Real-account screenshots, device logs and email recipient details stay ignored
under `.local`; they are not committed. The final named external invitation was submitted from the iOS app in a separate
empty workspace. The owner supplied an inbox screenshot and confirmed receipt.
This confirms delivery of that test email; it does not establish invitation
acceptance. The original inbox screenshot is retained privately under `.local`.

## Infrastructure

Owning repository: `tesserix/aws-foundation`, merged PR #11. Two mocked Terraform
workflow tests and validation passed. The scoped plan created three resources
and updated worker configuration in place, with no deletion. A rebuilt ZIP
changed during the first saved plan; Terraform rejected the inconsistent local
hash. A fresh scoped plan applied the remaining changes successfully. Unrelated
Cognito configuration and other resources were excluded.

The Resend credential was initialized once in Secrets Manager from `/tmp/secret`,
without exposing or committing its value. Only the delivery worker receives its
secret reference and access. Temporary downloaded Android signing files were
removed after use; no signing credential is packaged.

Infrastructure hosted CI could not start: GitHub reported failed account payments
or an increased spending limit requirement. This is an external billing block,
not a test failure. Local Terraform checks and live development acceptance are
reported separately; no hosted success is claimed for that repository.


## Invitation email presentation revision

After confirming receipt, the owner requested a cleaner, more professional body.
The template now uses a centered 600px card, inline email-safe table layout,
clearer wording, consistent spacing, a prominent Review invitation button and a
compact privacy panel. Desktop and real emulated 390px viewport rendering were
inspected. Measured content width matched both viewport widths (780px / 390px),
with card widths 600px / 358px and no horizontal overflow. The first narrow
preview exposed a table-sizing problem; fixed table layout corrected it before
release. The renderer regression first failed on the unsupported main container,
then passed on the new email-safe structure and matching plain-text instructions.

Generic previews are stored in
[the preview directory](invitation-email-preview-2026-12-12/index.html).
These contain no recipient or family data. The revision preserves delivery
identity, sender, acceptance requirements and expiry policy. Previously accepted
or unknown deliveries are not requeued or resent. No duplicate external
invitation was sent for the presentation change. New Gmail inbox delivery of the
revised styling is not claimed from browser preview rendering.
