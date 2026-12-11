# CivicLens retirement — 11 December 2026

The owner explicitly requested complete CivicLens removal, including local files and cloud deployments. Co-Parenting and shared infrastructure must remain operational.

## Confirmed changes

- Stopped the local CivicLens API at port 8093 and removed `/Users/samyakrout/Desktop/samyak-work/projects/new-repos/civiclens`. Port 8093 has no listening process. The existing iPhone 17 Pro Max simulator has no CivicLens bundle installed.
- Corrected Common Ground's stale simulator Metro address from `localhost:8093` to `localhost:8081`. The same simulator now displays its Google-only login page instead of CivicLens's report-not-found JSON. This is launch acceptance, not completed Google sign-in acceptance.
- Google Play CivicLens package `app.tesserix.civiclens` was deleted; its mandatory recovery window runs until 18 December 2026. Immediate permanent erasure is not claimed.
- App Store Connect for Apple ID `6825667307` explicitly reports that CivicLens was removed on 10 December 2026. The account retains a restore/history record; no shared Apple certificates or team credentials were deleted.
- Archived `tesserix/civiclens`; CI, API image publishing, Android/iOS builds, public policy pages and TestFlight workflows are disabled. GitHub's managed Dependency Graph remains active but cannot publish the app. Pages hosting returns HTTP 404.
- Pushed Kargo delivery retirement to `tesserix/kargo-manifests` main at `b45184d`. The CivicLens Project, Warehouse and Stage are removed.
- Captured and soft-deleted GCP custom IAM role `projects/tesseracthub-480811/roles/civiclensReportMediaWriter`; readback confirms `deleted=true`.
- Captured shared Vertex IAM policy, removed only `serviceAccount:tesseracthub-480811.svc.id.goog[agentgateway-system/civiclens-ai]` with role `roles/iam.workloadIdentityUser`, then compared before/after sets to verify all other bindings are unchanged.

## Cloud inventory and remaining gaps

Cloud actions used explicit account `unidevidp@gmail.com`, project `tesseracthub-480811`. The default account `admtesserix@gmail.com` cannot list GKE clusters and was not used to infer absence. The authorized account lists no clusters. Historical context `gke_tesseracthub-480811_asia-south1_tesseract-prod-in-gke` at endpoint `34.14.176.141` times out. The former `civiclens` namespace, `civiclens_db`, database roles, OpenBao values and Zitadel objects therefore cannot be independently inspected or purged. Shared data services and backups were preserved; their absence or data erasure is not inferred from the missing cluster.

The dedicated bucket `gs://civiclens-prod-report-media-in` and GAR image path `asia-south1-docker.pkg.dev/tesseracthub-480811/global/civiclens-api` return not found. Searches returned no CivicLens-named GCP secrets, service accounts, Cloud Run services or artifact repositories. Cloudflare exact-name queries return zero records for both `civiclns-api.tesserix.app` and `civiclens-api.tesserix.app`; shared wildcard DNS was retained. HTTP 403 from those hostnames is not evidence of a running CivicLens API.

Infrastructure retirement is committed to `chore/retire-civiclens` in [tesserix-k8s PR #1796](https://github.com/tesserix/tesserix-k8s/pull/1796). It removes active enrollment, product charts/routes/claims, secret readers, bootstrap permissions, database declarations and dedicated Terraform definitions. Direct main pushes were rejected by required PR/Atlantis checks; auto-merge is disabled. This remains proposed desired state until merged, not verified live pruning. Broad Terraform apply against shared infrastructure was not attempted.

Expo project `d439b0ec-4482-4f17-a134-fa0b0af57588` was verified as `@tesserix-org/civiclens`. Its official deletion mutation refused with `SUDO_MODE_REQUIRED`; it remains undeleted. The account owner must run `eas project:delete d439b0ec-4482-4f17-a134-fa0b0af57588`, verify the project name and complete the password confirmation privately. No password should be shared in chat.

## Validation actually run

- Infrastructure retirement regression tests were observed red before removal and green afterward.
- `python -m pytest -q tests/test_civiclens_retirement.py tests/test_homechef_global_postgres.py tests/test_global_postgres_openbao.py tests/test_global_postgres_openbao_readers.py tests/test_zitadel_operator_revision.py tests/test_istio_gateway_rendering.py tests/test_istio_upgrade_safety.py`: 13 passed, 27 subtests passed.
- `kustomize build` for `argocd/prod/apps`, `argocd/prod/projects`, `external-secrets/prod` and `k8s/operators/zitadel/claims`: passed.
- `helm template` for shared PostgreSQL, Istio configuration and OpenBao namespace: passed.
- `terraform fmt -check terraform-new/stacks/12-vertex` and `git diff --check`: passed.
- Kargo retirement tests: two passed after red-before-removal evidence. Full `python -m unittest discover -s tests`: 42 tests, 34 passed and eight pre-existing missing-file errors in Helivanta delivery tests. The referenced files are also absent in the unmodified base commit.
- Initial infrastructure PR CI: static Terraform validation, Kustomize and Argo CD validation passed. Helm lint and repository tests fail before tests when the upstream Istio chart index returns HTTP 403. Checks were not bypassed or marked successful manually.
- `simctl listapps` filtered for CivicLens: empty. Existing simulator screenshot shows Common Ground's login screen.
- Readback of GCP role and Vertex IAM confirms the scoped removals described above.

## Private recovery records

Captured before deletion under `/Users/samyakrout/Desktop/samyak-work/projects/new-repos/co-parenting/.local/retirement/civiclens-2026-12-11/`: source archive, all-ref Git bundle, local state, pre-retirement infrastructure/Kargo manifests, Expo metadata, DNS inventory and IAM before/after records. Google Play's pre-delete record is under `.local/store-backups/civiclens-2026-12-11/`. These are ignored local recovery files, not active installations or deployed services. The source archive may contain secrets; it has restrictive permissions and must not be published. Retained recovery records and Git history mean this is not a claim of universal data erasure.
