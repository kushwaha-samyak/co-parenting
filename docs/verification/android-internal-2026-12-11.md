# Android internal testing — 11 December 2026

## Authorized scope

Development backend only, Google login only, no production backend provisioning or public rollout. Existing package: `app.tesserix.coparenting`. No new local emulator was created. Production discovery was read-only; no production resources or databases were changed.

## Observed state

- Google Play internal list **Co-Parenting development testers** was created with the two owner-provided Google accounts and saved as the selected list. Existing QA/Roamie lists were preserved and left unselected.
- Google Group access could not be verified; the owner accepted the two individual testers for now.
- Previous automatic Android Play workflow run `48730249430` was cancelled and the workflow disabled, preventing additional production-draft uploads.
- Signed AAB build `fd66b0bc-f645-495b-bfee-6d5f5d52051f`, version 1.0.0 (4), from commit `3a90dc5f3639042ee9fc7aee629e2891901d5ec4` was still running at the latest inspection. No upload or installation acceptance is implied.

## Checks actually run

`python3 -m unittest scripts/test_mobile_store_config.py scripts/test_mobile_release.py` first failed against production settings (missing internal profile and draft/completed mismatch), then passed after internal-only submission was configured.

The workflow regression test first failed because `workflow_run` still triggered publishing. After removing automatic triggers, `python3 -m unittest scripts/test_mobile_release.py scripts/test_mobile_store_config.py scripts/test_mobile_workflow.py` passed 11 tests. `actionlint .github/workflows/android-play.yml` passed.

`npm run typecheck && npm run lint && npm test -- --runInBand` passed in the current working tree: 74 tests across 22 suites. Unrelated application changes remain uncommitted.

Native build completion, actual Play submission, release availability, real Google login callback and physical Android installation are recorded separately when observed. Development privacy restrictions continue to apply: use synthetic test content.

## Installable APK completed

EAS build `d311266b-cea5-44e0-83f1-20b1423a14ec` completed successfully as version 1.0.0 (3), profile `team-testing`. The downloaded APK is at `.local/android-release/co-parenting-dev.apk` (104,620,674 bytes). SHA-256: `bffc232f7777ad025b7505477433a8b9b8e160a5f9bc0a57458dd7538dc7c32a`.

`apksigner verify --verbose .local/android-release/co-parenting-dev.apk` verified APK Signature Scheme v2, one signer. The installed `apkanalyzer` launcher failed because its tools directory was not configured; the available build-tools 36.0.0 `aapt2 dump badging` instead verified package `app.tesserix.coparenting`, version 1.0.0 (3), target SDK 36, and absence of broad camera/audio/media/storage permissions. ZIP inspection confirmed the Android manifest, DEX and native libraries. These checks do not claim installation or real Google sign-in acceptance.

`npm run typecheck`, lint, all 74 working-tree mobile tests and Expo Doctor 21/21 passed. GitHub Verify `48731948714` and Deploy development `48731948809` succeeded for commit `9164a9b660d9165bc9039b41e7a8dbe2ce813bea`. The live dev health endpoint returned 200, anonymous session 401, and privacy page 200.

## Play bundle and first submission

AAB build `fd66b0bc-f645-495b-bfee-6d5f5d52051f` completed as version 1.0.0 (4). Downloaded to `.local/android-release/co-parenting-dev.aab` (72,111,665 bytes), SHA-256 `699026b1cb06860cb1a97d8f392a6b46d99c8505b6704794d5a8f3a91ba205ad`. ZIP inspection confirmed its base manifest and BundleConfig.

`eas submit --platform android --id fd66b0bc-f645-495b-bfee-6d5f5d52051f --profile internal --non-interactive --wait` failed: the existing Google service account cannot submit this application. Console inspection confirmed the EAS submission identity has app-scoped access to other products, with no Co-Parenting grant. No unrelated permissions were changed. The first bundle was uploaded through the account owner's Console instead and reached **upload is optimized for distribution**; release confirmation remains pending.

## Internal release published

The account owner's Console accepted bundle 4 (1.0.0), API 24+, target SDK 36. The only validation warning was the absence of an R8/ProGuard deobfuscation file. **Save and publish** completed; the internal track now shows **Active**, latest release **1.0.0 (4) - development internal test**, and **Available to internal testers**, released 11 December 2026. This is an unreviewed internal release and may initially display the temporary package-based app name.

The tester opt-in link is enabled: https://play.google.com/apps/internaltest/4700860646952238107 . Google states propagation usually takes up to one hour and can take longer. The two selected Google accounts must opt in and use the same account in Play Store. Physical installation and real Google OAuth acceptance remain pending.

## Workflow permission approved and saved

The owner explicitly approved testing-only workflow access at the save step. The existing EAS submission identity was granted access only to Co-Parenting: view app information, inherited view app quality information, and release apps to testing tracks. Production, account administration, financial and tester-management permissions remained unselected. Console showed **User details updated** and the three-permission Co-Parenting grant persisted after reopening. Existing product grants were preserved. A new successful EAS automated submission after this grant has not yet been observed; the initial internal release is already available through the owner upload.
