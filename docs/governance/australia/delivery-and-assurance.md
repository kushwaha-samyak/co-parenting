# Delivery, assurance and unresolved decisions

Baseline: 13 December 2026. Documentation is complete as a research/development
reference; legal approval, implemented API controls, native acceptance and
production compliance are **not** established. Use the [source register](sources.md)
to distinguish text/guidance actually read from blocked or locator-only sources.

## Accountable owners

| Responsibility | Accountable role to assign | Reviewable output |
| --- | --- | --- |
| Supported countries/family cases, equal-parent UX and paid-tier behaviour | Product owner | Explicit AU connection/support policy, exception journeys, wording and acceptance criteria |
| Legal scope, current law, orders, duties and advice model | Australian legal reviewer with relevant expertise | Dated applicability opinion and approved jurisdiction/topic rules; WA and each state/territory considered |
| Family-violence/child safety and sensitive review operations | Safety owner with qualified advice | Contact/restriction, triage, safe notice, appeal and reporting procedures |
| Privacy and records | Privacy owner with legal input | PIA, purposes/bases, notices, category retention, rights requests and breach matrix |
| Server authority, persistence and capability enforcement | API/domain owner | Canonical OpenAPI, transactional implementation, adverse-case/SQL evidence |
| iOS and Android experience/device lifecycle | Mobile owner | Separate native acceptance, accessibility, private storage and recovery evidence |
| Hosting/processors, operational controls and incidents | Platform/security owners | Approved AU data-flow/processor inventory, limited roles and exercised runbooks |
| Legal source maintenance | Assigned content/policy owner | Source/provision/version registry, review dates, suspension and supersession evidence |

These assignments do not delegate legal decisions to developers or appoint
unidentified staff. Product/security approval does not replace legal review;
legal review does not establish correct runtime enforcement.

## Implementation increments and exit criteria

| Increment | Complete journey | Required exit evidence |
| --- | --- | --- |
| 1. Private residence | Authenticate -> required explicit country/state -> authorised save -> persistence -> relogin/reopen/edit | Canonical bounded contracts; own-account scope; invalid pair/not-applicable validation; no other-parent/directory disclosure; iOS and Android independently verified |
| 2. Care context | Create/select family -> child/matter location declaration -> invited adult review -> agreement/dispute/unsupported state -> reopened result | Current exact membership; privacy-safe invitation; both adult residences mandatory; no fabricated jurisdiction; stale/concurrent/unknown-result behaviour |
| 3. Authority and safety | Reviewed relationship/decision scope -> restriction-aware access -> safe concern/review -> scoped outcome/appeal | Parent versus generic-member separation; safe privileged operations; no owner-only legal removal; revocation through all readers/writers/files/workers |
| 4. Regional guidance | Request topic in reviewed context -> current source-backed item or explicit unavailable state | Eight jurisdiction rows reviewed; federal/WA routing; current source/commencement/applicability; no fabricated legal API or real-data provider processing |
| 5. Records and rights | Correct/export/access/delete request -> reviewed authorisation/redaction/preservation -> secure outcome | Approved retention schedule; child/third-party rights; restricted documents; verified deletion limits and export reauthorisation |
| 6. Real-data release | All enabled journeys plus processor/operations readiness | Approved AU residency, notices/terms/legal model, safety/incident/reporting runbooks, platform-specific evidence and accountable sign-off |

An increment is not accepted by a generated type, a toast, a mocked API or a
successful build. Require real persisted readback and denial/recovery evidence.
An unsupported jurisdiction can show safe official informational links; it must
not quietly receive another state's legal recommendations or be labelled ready.

## Acceptance scenario matrix

Run focused domain/component checks first, actual router/contract checks for HTTP
claims, isolated real PostgreSQL for constraints/locks/replay and separate native
end-to-end journeys. Use synthetic cases and owned fixtures, never a shared
development database or real family documents.

| ID | Scenario and expected observable outcome | Evidence boundary |
| --- | --- | --- |
| AU-01 | New adult cannot complete setup with blank country or state, silent defaults, incompatible pair or arbitrary codes | UI + real HTTP schema/domain validation + reopened SQL |
| AU-02 | An adult overseas and a child in VIC retain distinct declarations; personal residence is absent from the other adult's responses/notifications | Cross-account HTTP/SQL + native readback; no legal-status inference |
| AU-03 | All eight Australian subdivisions display full names and persist canonical valid values; external territories/multiple/unsure are honest supported-review/unsupported paths | Catalogue contract + native forms + persisted context |
| AU-04 | Existing accounts with missing fields receive actionable setup; old client/direct API cannot bypass the affected gate; safe help/recovery stays available | Version-compatibility/router + both native upgrade journeys |
| AU-05 | Invite acceptance verifies the intended account and current status; pending/revoked/expired/replayed invite grants no unauthorised family data | Real HTTP/SQL concurrency + two-account native journey |
| AU-06 | Generic group owner cannot use that role alone to decide family-parent removal, child health access or protected contact | Direct API authorisation + real DB denial + audit |
| AU-07 | Second adult disputes NSW care context; disagreement persists and legal guidance/consequential changes do not select a winner by creation time | Domain/HTTP/SQL + reopened native UI |
| AU-08 | Residence edit, overseas move, inactivity, alleged abandonment and non-payment do not automatically remove a parent, change a plan or declare legal rights ended | Domain transitions + command/readback + absence of unintended effects |
| AU-09 | NSW-issued protection order remains relevant after a participant moves to QLD; prohibited invitation/message/file/notification paths are denied | Cross-domain HTTP/worker/file integration; restrictive policy fixture |
| AU-10 | Stale membership, expired restriction review or unavailable policy cannot authorise a write/read; old tokens and old capability caches fail safely | Actual server boundary + SQL race + native recovery |
| AU-11 | Same command/body replays the original committed result; changed body conflicts; response loss recovers the first effect | Isolated PostgreSQL/concurrent HTTP + native interrupted submit |
| AU-12 | Proposed jurisdiction change racing plan replacement or restriction revocation either uses the verified version or fails without partial effects | Transaction/lock integration with deterministic scheduling |
| AU-13 | WA context uses the approved federal/non-federal review path; no blanket federal statute or obsolete equal-time presumption is inserted | Reviewed policy fixtures + contract/guidance assertions |
| AU-14 | Parent/private child health restrictions override subscription, generic membership and uploaded-document assertions | Domain/HTTP/real SQL; cross-account negative cases |
| AU-15 | Uploaded plan/order is a candidate until reviewed; forged/uncertain evidence or later timestamp does not activate authority | Document/domain integration + safe UI states |
| AU-16 | Export/download rechecks current scope after queue delay; no protected address, private residence, raw allegations or other-person data leaks | Worker/storage/export integration; inspect actual bytes/response |
| AU-17 | Removal/rejoin does not revive old grants; already-issued URL/download limits are accurately explained | Real storage lease test + fresh recipient session |
| AU-18 | Source pack expires or law changes; stale legal conclusions become unavailable while historical records retain their original context | Injected-clock policy/domain test + UI/source metadata |
| AU-19 | Family court/publication material cannot gain a public link through generic export, social-share or AI workflow | Router/file/export/provider negative tests |
| AU-20 | Own access/correction/deletion request distinguishes third-party data, child representation and lawful preservation; no blanket erase/history rewrite | Privacy-case workflow + SQL/file lifecycle evidence |
| AU-21 | Suspected breach starts immediate containment/assessment and applies the reviewed law-specific deadline/notification decision; no invented universal deadline | Runbook exercise with synthetic scenario and decision timestamps |
| AU-22 | Private dictation and imported recording are treated separately; unsupported recording/legal basis blocks processing/disclosure | Provider-adapter contract + safety review + denied real API path |
| AU-23 | Account/workspace switch during response decode, upload, export or retry cannot show or commit under the replacement scope | Mobile async tests + router identity/scope test + both native platforms |
| AU-24 | Keyboard, larger text, screen-reader labels and platform back retain mandatory selections and expose useful error/retry/help states | Separate actual iOS/Android manual/native evidence |
| AU-25 | Diagnostic failures contain no synthetic personal markers, countries/states, case content, tokens or signed URLs; privileged audit remains restricted | Actual logs/HTTP/storage inspection + restricted-role tests |
| AU-26 | NT reporting or another jurisdiction's unresolved threshold cannot be guessed by the model; a reviewed human escalation route exists before feature release | Approved jurisdiction runbook + staff-role scenario exercise |

These are acceptance requirements, not claims that tests have been written or
executed in this documentation task. Use risk-based selection for each increment,
while retaining all affected high-impact invariants.

## Open decision and release-gate register

| Gate | Decision/evidence still needed | Responsible role | Behaviour until resolved |
| --- | --- | --- | --- |
| G01 | Exact AU connection/admission terms, overseas adult participation, children in multiple/external jurisdictions and unsupported families | Product + legal | Collect truthful declarations; do not infer legal ineligibility, citizenship requirements or automatic removal |
| G02 | Approved means to establish parent/guardian/other decision authority and handle disputed/nonstandard families | Legal + safety + product | No generic group-to-parent promotion or final owner-only removal |
| G03 | Reviewers, evidence standards, temporary restriction criteria, safe notices, deadlines, appeal and restoration | Safety + legal + security | Keep consequential review actions unavailable without accountable authorised operation |
| G04 | Applicable law by legal entity, actual function and data category; NSW/VIC/ACT health rules, WA PRIS commencement/scope, public-sector contracts | Legal + privacy | Adopt baseline privacy safeguards; no statutory exemption or compliance claim without review |
| G05 | Current ACT/NT statutory texts, NT child/DV reporting thresholds, ACT reporting rules, SA privacy instruction, remaining index-only provisions | Legal/content | No operative permission/reporting/retention rule based on unread or maintenance pages |
| G06 | Children's Online Privacy Code registration/current scope/effective provisions and other commenced reforms on the actual release date | Legal/privacy/content | Treat children-related data with heightened safeguards; do not assume “no child login” resolves coverage |
| G07 | Category-specific retention/deletion, child rights/capacity, health periods and preservation/replay windows | Privacy + legal + domain | No indefinite retention claim, fabricated statutory period or certified-erasure promise |
| G08 | AU real-family processing/processor inventory including support, identity, email/push, AI/voice, logs and backups | Platform/security/privacy | Development domain fixtures remain synthetic; no real-family provider disclosure |
| G09 | Legal-practice/advice model, electronic-signature sufficiency, travel consent, court publication/export and consumer claims | Legal + product | Coordination/information and draft-first scope; no guaranteed binding/court-approved/admissible assertions |
| G10 | Global directory/invitation abuse policy and protected-person discoverability | Product + safety/security | Do not treat current global name search as approved real-family discovery |
| G11 | Source/policy owners, review dates, approval evidence, expiry/suspension and update process | Legal/content + API | No automated activation of scraped/model-generated legal rules |
| G12 | Incident, statutory/contract notification, safe complaint/reporting and support procedures with trained roles | Privacy/security/safety | No claim of monitored emergency response or automated legal reporting |

The gates are specific release conditions, not a reason to stop authorised local
synthetic development or documentation work. A resolved gate needs dated evidence
and a versioned approval in the owning record, not removal of an inconvenient row.

## Documentation and implementation verification

For this research increment, run the local governance documentation validator,
JSON parsing, local-link/anchor/source checks and `git diff --check`. Review all
eight rows and the critical overseas/removal/disputed-context scenarios. No
application runtime or generated API contract has changed, so application/native
tests are not evidence for this documentation task.

Future implementation must follow [the harness](../../agent-harness.md): focused
TDD, canonical contract generation/drift check, Go race/vet/build, isolated SQL,
mobile typecheck/lint/tests and separate iOS/Android acceptance for the changed
journeys, then applicable shared gates. Record exactly what ran, results and
remaining acceptance in `docs/verification/`; do not reuse this research's date
as proof of future deployment or legal review.
