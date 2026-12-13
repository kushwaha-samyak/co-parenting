# Australian governance research and documentation — 13 December 2026

## Scope and authority

Owner requested thorough Australian/all-state research, an end-to-end governance
reference for API development, and commit/merge to `main`. The confirmed product
requirements are mandatory adult residence country/state and separate family
care country/state, with no precise address needed for signup. Initial review
used `130c5d8`; the isolated documentation branch starts from `origin/main`
`0f576da` so unrelated changes are not bundled into this task.

No runtime code, OpenAPI, generated contracts, SQL migration, cloud configuration,
legal-provider integration, live family record or account permission changed.
The new API design is proposed, not deployed. This is not a legal opinion or
compliance certification. No subagents were used.

## Research evidence

The [reference](../governance/australia/README.md) includes federal/all-eight-region
research, onboarding/authority, API/data design, privacy/records/safety and
delivery/assurance requirements. The
[source register](../governance/australia/sources.md) contains 55 entries; the
[retrieval manifest](../governance/australia/source-retrievals.json) records 88
attempts/results. There are 19 statutory-text retrieval records with selected
sections reviewed and 19 official-guidance records; these are retrieval records,
not 38 independent legal approvals. Other records are indexes, inaccessible,
empty or maintenance responses and are explicitly labelled.

Official primary whole-Act/volume texts were retrieved for federal family/privacy,
electronic transactions/consumer law, WA family/protection/privacy/surveillance,
QLD family-violence/privacy/recording/child protection and TAS
family-violence/privacy/recording/child protection. Court and regulator/service
guidance supports the other identified findings. NSW/VIC/ACT/NT and other gaps
are accurately differentiated in the register and release gates; an index is
not claimed as provision-level verification.

Read-only public HTTPS research used Python `urllib.request`, parallel bounded
fetches, standard-library HTML extraction, title/status checks and SHA-256 hashes.
Commands were run through local research scripts under the original workspace's
ignored `.local/governance-research-20261213/`: `research.py`, follow-up fetch
scripts and `build_register.py`. The committed manifest records actual URLs and
outcomes; full downloaded text/HTML stays in ignored local research material.
There are no credentials, cookies, private family data or request headers in
the committed research evidence. TLS verification was never disabled.

Some government pages returned 403/999/404, two linked factsheet pages returned
empty text, and NT register responses returned maintenance pages despite HTTP
200. Python TLS validation failed for the WA court website; authoritative WA
statutes were obtained from the separate official register. Browser research was
also attempted, but the browser host was unavailable. Blocked/maintenance/empty
pages were not treated as read legal authority. Failed source access remains
recorded, including the need to verify current ACT/NT provisions, the SA privacy
instruction, index-only provisions and the final Children's Online Privacy Code.

## Review findings translated into development requirements

- Personal residence and family care jurisdiction must not share one field.
  Both are explicit declarations with valid country/subdivision pairs; uncertain
  and multiple care contexts need a review state rather than false facts.
- Equal app treatment is not equal parenting time/decision authority. Generic
  workspace ownership/removal does not establish legal parent authority.
- Overseas departure, inactivity, alleged abandonment or claimed renunciation
  does not automatically establish terminated responsibility or legal standing.
- Cross-state protection restrictions, child-health authority, public disclosure
  limits, privacy/processor scope and current legal source versions must be
  checked at their actual execution/disclosure boundaries.
- WA PRIS 2024 has a retrieved current compilation dated from 1 July 2026;
  commencement/applicability still needs provision-specific review. No outdated
  universal “WA has no privacy law” assumption is adopted.
- Consent orders, parenting plans, in-app agreements and draft/record exports
  remain distinct; neither signatures nor hashes alone prove legal enforceability
  or admissibility. Unsupported legal recommendations stay unavailable.

The API-specific `AGENTS.md`, canonical business rules, product context,
architecture index and atlas entry point now route developers to the reference.
Historical diagrams/screenshots and published board operations remain unchanged.

## Validation

Commands actually run from the isolated documentation worktree:

- `python3 docs/governance/australia/validate.py` — passed: 15 Markdown files,
  200 local links/anchors, 55 registered sources and 88 retrieval records. The
  first run found that the validator incorrectly rejected an existing valid
  directory link; accepting existing directory targets corrected that validator
  defect. No source/link failure was suppressed.
- `git diff --check` — passed; also checked after staging the documentation.
- Python standard-library `json.loads(...)` on `source-retrievals.json` and
  `compile(...)` on `validate.py` — passed without writing build artifacts.
- Manual scenario review — covered missing/independent locations, overseas adult,
  disputed child jurisdiction, WA routing, cross-state protection, workspace-owner
  removal, unknown command outcomes, private residence disclosure, stale legal
  content, access requests and unread/blocked-source handling.

Application, SQL and native suites and `./scripts/check.sh` are not applicable
to this documentation-only change and are not claimed as executed. No generated
contract changed. Future implementation must satisfy the 26 specified acceptance
scenarios, its focused/shared gates, isolated SQL checks and separate iOS/Android
acceptance.

## Remaining acceptance

No Australian legal reviewer has approved the jurisdiction packs, statutory
applicability, terms/advice model, retention periods, reporting instructions or
access-review process. No proposed API/authority workflow is implemented by
these docs. Production real-family processing remains subject to the existing
AU residency, privacy, safety and named deployment/migration approval gates.
