# Family docket verification — 13 December 2026

## Implemented contract

Personal uploads remain private independently of active family. Family docket
uploads carry an explicit destination and automatically reach current parents.
Personal-to-family sharing is an explicit family choice, with no permission
checkboxes or second approval. Source ownership remains with its uploader.
See [the specification](../specs/family-docket-files-v1.md).

## Checks actually run

- `./scripts/check.sh` passed, including generated contracts/API scope manifests,
  Go race tests, vet/build/vulnerability checks, npm audit (zero vulnerabilities),
  dependency safeguards, mobile typecheck/lint, 45 Jest suites / 243 tests,
  Expo Doctor 21/21 and delivery checks.
- `TEST_DATABASE_URL=<owned loopback target> go -C services/api test -race
  -tags=integration ./...` passed against a disposable PostgreSQL container on
  127.0.0.1:55489. Tests create isolated databases and use the application role.
  The shared AWS development database was never used as a test fixture.
- Added destination cases prove personal isolation while a family is selected,
  later-parent access, outsider denial, ownership retention, pending invisibility,
  byte mismatch rejection, destination replay conflicts, personal/family filters,
  explicit share/revoke and refusal of elevated family grants or false unsharing.
- Sorting disclosure was red (missing control and visible choices), then green:
  27 Gallery tests passed. Native modal dismissal and reduced-motion tests passed.
- Contract regeneration and `./scripts/check-contracts.sh` passed after the final
  description update. `git diff --check` passed. Redacted Gitleaks scans of
  `apps/mobile/src` and `services/api/internal` found no leaks.

## Synthetic iOS runtime

Dedicated iPhone 17 Pro / iOS 26.5: Common Ground Dev. Another session's calendar
simulator was left intact. The build-tagged `cmd/sharingfixture` runs only on
127.0.0.1:8092, using an isolated local database and the existing private dev S3
bucket after verifying AWS account 737498657979. Synthetic identities ios-a and
ios-b use example.test addresses; no real tester or email was involved.

An ignored mobile copy supplied only loopback fixture credentials and synthetic
account switching. Production auth source and SecureStore sessions were unchanged.
The distributed app must use genuine hosted auth; this fixture bundle is never a
release artifact. The fixture covers actual Go HTTP/storage, PostgreSQL and S3.
It does not establish hosted Cognito or shared-dev database acceptance.

Observed in native UI:

1. Select Synthetic family, open Family docket independently of child-profile
   review. Its explanation states uploads automatically reach its parents.
2. Choose from photos opens Apple's private system picker, without a broad
   library permission prompt. Selecting the simulator waterfall uploads a JPEG;
   the tile and private preview reopen from verified storage.
3. Rename to Family waterfall.jpg persists through close/reopen.
4. Switch to synthetic Parent B. My records contains B private.txt only; A's
   private file and direct family source are absent. Family docket shows the
   waterfall automatically, with Open/Download and no Rename/Delete/Share controls.
5. Long-press B private.txt opens Share/Delete/Cancel. Share opens a compact sheet
   with filename, family row, Done and optional sharing details. Choosing Synthetic
   family shares immediately, without permission toggles or another approval.
6. Fresh API reads after those UI operations show both parents' docket includes
   the waterfall and explicitly shared B private.txt, with management only for
   each source owner. Personal queries contain only each parent's personal source.

The copied initial iOS project lacked NSCameraUsageDescription. The camera test
caught an OS termination. Regenerated native configuration from Expo and rebuilt;
this intermediate artifact is superseded and not release acceptance. A subsequent
incremental build also hit duplicate module-cache paths through the worktree
symlink; the final build uses a fresh physical derived-data path. Native results
after that rebuild and hosted smoke are recorded below when completed.

Remaining acceptance: physical-camera capture needs a real device. Android runtime
is intentionally not run per owner instruction; shared implementation, native
permission generation and signed APK build must be reported separately.

## Pilot cleanup

The owner authorised obsolete pilot record removal. Verified target: dedicated
co_parenting database and co-parenting-development-files-737498657979 in AWS account
737498657979 / ap-south-1. Removed six obsolete non-default record areas, seven
file rows and associated pilot records; thirteen active S3 objects received
versioned delete markers. Readback retained three default sign-in contexts and
zero files. Existing versions follow storage retention; this is not certified
permanent erasure. Encrypted, checksum/decryption-verified recovery and the exact
version manifest remain locally in `.local/pilot-record-cleanup/` and are not
committed. Users/profiles and unrelated recovery/source work were preserved.

## Corrected native build

The fresh physical-path iOS Release build passed. `codesign --verify --deep
--strict` passed. Packaged Info.plist contains the current camera/photo purpose
strings and no microphone usage string. Native at-use camera permission now
appears correctly. Selecting Don't Allow returns to Gallery with an actionable
message and Open settings; photo/file sources remain available. The system file
picker opens after denial. The final compact gallery shows a single collapsed
Sort control. No physical camera capture is claimed.

The genuine AWS-configured build was installed and launched to its normal Google
sign-in flow. An authenticated hosted gallery session was unavailable after the
fresh install; synthetic runtime evidence above is reported separately. The
fixture bundle is temporary and will be replaced by the genuine build again.

GitHub's previous main Verify job 49100182990 could not start due to the account's
billing/spending-limit runner restriction (no steps ran). Local equivalent gates
passed. A local EAS 28.2.0 team-testing signed APK build uses the existing dev
backend/auth and signing credentials; release outcome is recorded separately.
Permission-purpose text changes are copy-only configuration changes, verified in
the packaged Info.plist rather than with an artificial behavioral test.
