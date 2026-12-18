# CI credentials review, 19 December 2026

At main revision 4f89630, Gitleaks scanned the tracked tree and local Git
history with full redaction. The 15 working-tree matches were artifact hashes
and a synthetic push fixture. History also included the
[revoked Firebase client key](firebase-key-remediation-2026-12-17.md).
GitHub reported no open secret scanning alerts. Pattern scans cannot guarantee
absence of secrets. Manual workflow review found a literal disposable PostgreSQL
password in Verify and Deploy development.

GitHub Actions secret names were checked with `gh secret list`. Both workflows
now use TEST_POSTGRES_PASSWORD for trusted runs. The test runner generates a
temporary password locally, on pull requests and for Dependabot. No shared
database or customer credential is required.

Local checks passed with `python3 -m unittest scripts.test_workflow_contract`,
`actionlint .github/workflows/{ci,development}.yml` and
`./scripts/test-integration.sh`. A simulated trusted push with no password
failed before container startup. These checks do not verify hosted delivery
or a customer key management API. The tenant policy in [AGENTS.md](../../AGENTS.md)
governs future implementations.
