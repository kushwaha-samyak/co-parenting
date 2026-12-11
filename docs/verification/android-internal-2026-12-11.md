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
