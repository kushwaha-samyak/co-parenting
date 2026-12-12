# Private file sharing verification — 12 December 2026

Owner: sam123ben. Issue [#113](https://github.com/kushwaha-samyak/co-parenting/issues/113),
with invitation changes under #25. Related #26, #27, #44 and #46 remain broader
stories; this slice does not establish child profiles, a qualified family-safety
policy, camera/malware intake, extraction or grounded retrieval acceptance.

## Implemented and locally tested

- Owner-private uploads, cross-workspace personal library, explicit current-member
  sharing and view-only defaults. Both parents follow the same rules regardless
  of workspace creation. Only the file owner can manage grants.
- Explicit rename/removal grants, revocation, stale revisions, foreign/missing
  scope, lost-response replay, changed-body conflict, concurrent duplicate
  commands, retained audit/ownership protection and reopened PostgreSQL results.
- Membership-instance snapshots prevent access resurrection after removal/rejoin.
- Ten-minute AWS S3 signed download URLs; final permission recheck after signing
  prevents disclosure when authority changes during the signing operation.
- Pending invitation list/revocation; wrong-recipient, expired/revoked acceptance
  and historical invitation replay cannot grant access.

## Red/green evidence

The original membership-only download test failed with `membership alone
 disclosed a private upload: <nil>`, then passed after changing the default.
New HTTP routes initially failed with 404; the real router test now proves
unauthenticated 401, private-file 404, read-only write denial, strict input and
`expiresIn:600`. Native-control tests initially failed because the management
component did not exist; all four pass after implementation. A matcher unsupported
by this repository was replaced with an assertion on the actual accessibility
state, retaining the checked=false requirement.

Schema-verification adverse cases first exposed missing grant/audit/ownership
checks. The verifier now rejects those damaged schemas. A removed-upload retry
initially hit a unique-constraint error; it now returns a safe unavailable result.
Removal during signing initially returned a URL; the final authority recheck
now rejects it. A final regression proved that renaming a completed file must
not invalidate its original upload reservation replay. Immutable upload-name
metadata now survives display-name changes; changed upload bodies still conflict.
These are focused regression tests, not mocked SQL claims.

## Commands and environments

- `./scripts/check.sh`: passed in the isolated task checkout, including canonical
  generation, Go race/vet/build/vulnerability checks, mobile typecheck/lint,
  31 Jest suites / 121 tests, Expo Doctor 21/21 and repository delivery checks.
- `TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55439/postgres?sslmode=disable
  go test -race -tags=integration ./...`: passed against an owned PostgreSQL 17
  server. Each fixture creates and drops its own database and exercises the
  restricted application role. Subsequent signing/replay regressions were also
  run through the affected storage and HTTP packages.
- `./scripts/build-lambda.sh`: built and ZIP-integrity checked all five arm64
  Lambda artifacts in the task checkout's `.local/lambda/`.
- `npx expo export --platform all` passed, including separately compiled iOS and Android bundles configured for the HTTPS development API and Google/Cognito public client. Native journeys are recorded below.

## Native and live acceptance

Testing uses owned devices and synthetic fixtures. The build-tagged
`cmd/sharingfixture` server binds only `127.0.0.1:8092` and creates an owned
`co_parenting_native_sharing_*` database on the fixed local test server. It cannot
be included in normal Lambda builds. Isolated mobile fixture controls seed
synthetic sessions in a copied app; those controls are not shipped. These checks
exercise the actual mobile components, router, domain and PostgreSQL. The initial
fixture used an object test double. It was then switched to the real development
S3 adapter after verifying the AWS account, region and private bucket. Four
synthetic source objects were uploaded under the fixture-generated keys.
An authorised 600-second signed URL downloaded the exact bytes matching the
persisted SHA-256 checksum; signed URLs and credentials were omitted from output.
This does not claim Google/Cognito or deployed-public-API end-to-end acceptance.

- Android: dedicated `cg_sharing_113`, emulator-5570, Android 36. Native
  workspace creation, pending-invitation revocation, a fresh scoped invitation,
  second-account acceptance and explicit B-to-family file sharing passed with
  real PostgreSQL readback. A created the workspace but received view-only
  access to B's file. See [private library](private-file-sharing-2026-12-12/android-private-library.png),
  [view-only workspace creator](private-file-sharing-2026-12-12/android-workspace-creator-view-only.png)
  and [revoked invitation](private-file-sharing-2026-12-12/android-invitation-revoked.png).
  The initial default 320x640 emulator and concurrent host load produced ANRs;
  the owned device was restarted with a 1080x2400 display and explicit software
  keyboard state. Automation was corrected to wait for enabled controls and
  exclude controls obscured by the keyboard or fixed header. Failed attempts
  are retained locally and are not counted as passing. After first-run Chrome setup without an account, Open displayed the real
  private S3 text file in Android's browser. The source body and secure S3 host
  were checked from the native accessibility tree; signed query strings were
  omitted from output. See [Android authorised preview](private-file-sharing-2026-12-12/android-authorised-inline-preview.png).
- iOS: dedicated simulator `CG Sharing 113`, iOS 26.5. Native creation,
  invitation, second-account acceptance and selecting the shared workspace were
  verified with persisted membership readback. Parent B's private file stayed
  private after joining, then became visible to Parent A only after explicit
  sharing. A created the workspace but still received view-only access to B's
  file and no management controls. See [private library](private-file-sharing-2026-12-12/ios-private-library.png)
  and [workspace creator with view-only access](private-file-sharing-2026-12-12/ios-workspace-creator-view-only.png).
  The current Open action also previewed the real private S3 text file inside
  iOS's browser, then returned to the app. See [authorised preview](private-file-sharing-2026-12-12/ios-authorised-inline-preview.png).
  Restarting the owned fixture API briefly interrupted the session check; the
  existing Retry session check recovered without a new sign-in.
  Initial driver startup timed out under host load. One flow needed to reopen
  Workspaces after the app returned to Today on workspace selection; failed
  automation attempts are retained locally and are not reported as passing.
- AWS development migration/deployment and real-provider two-account acceptance
  remain pending. Account verified read-only as `737498657979`, SSO Admin,
  region `ap-south-1`; targets are the existing `co-parenting-development-*`
  Lambdas and private files bucket. Named approval was requested for migrations
  0007 and 0008. No production change or permanent object deletion is authorised.

## Real object-boundary checks

The synthetic PNG journey used the actual HTTP router and restricted PostgreSQL
role with the real development S3 adapter: reserve upload, signed PUT, exact
checksum/type/encryption verification, explicit owner share, authorised inline
and attachment leases, and byte readback all passed. Both URL signatures declared
600 seconds; the responses carried the requested disposition and image/png.
Unsigned S3 reads returned 403 and an uninvited synthetic account received 404
from the API. No URL, signing credential or family data was logged or committed.
The local synthetic identity entrypoint remains distinct from live Cognito.

## Native picker and remaining acceptance

Android's system document picker selected a real 60-byte synthetic text file and
uploaded it through the actual mobile File/Crypto/fetch code to private S3. The
server verified it and reopened the ready record in the app. Its source group was
the selected shared family workspace, but the other parent could neither list it
nor obtain a download lease (404) until explicit sharing. The owner downloaded
exact bytes matching the persisted checksum. See [native private upload](private-file-sharing-2026-12-12/android-native-upload-private.png).

The picker result and saved readback establish the journey; a temporary test
selector searched for a success message in the wrong scroll direction and was
not counted as passing acceptance. The separate ready-file readback passed.
The iOS system-picker gap was subsequently verified as recorded below. Real
two-account Google/Cognito acceptance against the deployed public API remains
pending. That live-provider check and named migration approval prevent claiming
full release acceptance or closing the related stories.

Invitation replay now reports accepted/revoked/expired truthfully rather than
claiming a fresh pending invitation. Revoked records do not consume the active
invitation quota. The quota regression fixture initially omitted a required ID;
that setup error was corrected before the test reproduced the intended limit
failure and passed with the active-only query.

## Publication and artifacts

Release commands were rerun after the final replay corrections:
`./scripts/check.sh`; isolated `go test -p 2 -race -tags=integration ./...` with
`GOMAXPROCS=2`; `go vet -tags=nativeacceptance ./cmd/sharingfixture`; and
`./scripts/build-lambda.sh`. Hosted iOS/Android bundles were compiled with
`expo export --platform all --max-workers 2` and checked to exclude synthetic
fixture controls. All five Lambda ZIPs passed archive integrity checks.

Local artifacts are under the isolated task checkout's `.local/lambda/` and
`.local/sharing/mobile-hosted-final.zip`. These are built artifacts, not evidence
of an AWS API deployment or app-store publication. A draft PR is prepared for
review; migrations, API deployment and merge remain gated by the requested named
approval. No issue is closed on the strength of local/fixture tests alone.

The candidate was subsequently merged with the latest `main` authentication work
(`4d58a17`). The atlas JSON retained both sets of dated proof and the three
conflicting rendered artifacts were regenerated from that merged source. The
combined shared gate, isolated SQL/race suite and Lambda builds passed again;
remote CI is rerun on the merge result. The primary checkout's unrelated work
was preserved; publication uses the isolated `co-parenting-sharing-113` checkout.

A final mobile regression reproduced a background-refresh race: the file revision
could advance while a permission/removal review stayed open, causing the eventual
confirmation to submit a revision the parent had not reviewed. The review now
captures its starting revision for sharing, revocation, renaming and removal;
confirmation retains that version so the server rejects stale intent. The new
rerender regression failed with revision 2 instead of 1, then passed after the
capture. Existing lost-response retries still retain the original body and key.

## iOS system picker completed

The owned simulator also selected and uploaded a real 69-byte text document
through iOS's system picker, Crypto and fetch to private S3. It reopened as ready
in the selected family workspace. The owner downloaded exact bytes matching its
checksum; the other parent could neither list it nor obtain a lease (404).
See [iOS native private upload](private-file-sharing-2026-12-12/ios-native-upload-private.png).

A copy of the existing simulator binary enabled Files sharing only in the
ignored fixture app's Info.plist, exposing a synthetic source document through
On My iPhone. No production configuration, entitlement or real user document was
changed. The first automation tapped the filename label without selecting the
file; tapping its visible thumbnail completed the picker and actual upload.
Both the native ready-file readback and persisted access checks passed. This
closes the earlier local iOS-picker gap, while real deployed-provider acceptance
remains pending.

The final code candidate passed GitHub Verify with 31 mobile suites / 127 tests.
The following documentation-only evidence commit retains the same tested code.
