# India delivery and assurance

Status: acceptance scenarios and release gates for the India pack. Evidence rules
follow the [testing strategy](../../testing-strategy.md) and
[verification](../../verification.md): record the command, result and date, and
report what was not verified.

## Increment order

1. Location catalogue and residence contract, with persistence and old-client
   `setup_required` behaviour.
2. Care-context declaration, response and dispute states.
3. Family authority and safety review (separate from generic workspaces).
4. Child-data consent receipts, ready for 13 May 2027.
5. Guidance catalogue with reviewed India content and expiry.
6. Rights requests and scoped exports.

Each increment ships complete: OpenAPI, Go, generated clients, mobile screens,
tests and acceptance evidence. No half slice is advertised.

## Acceptance scenarios

| ID | Scenario | Expected result |
| --- | --- | --- |
| IN-01 | New adult selects India and Maharashtra, relaunches the app | Residence persists; reopen reads the server value |
| IN-02 | Adult selects India with an invalid subdivision pair, for example `IN-XX` | Server rejects with a safe reason; typed input is kept |
| IN-03 | Adult selects a country with no subdivision | Explicit "No state or region applies" is stored, not an empty string |
| IN-04 | Existing account with no residence signs in | `setup_required`; no India default; Help still works |
| IN-05 | Second parent accepts an invitation and disagrees with the care state | `review_required`; neither parent wins; guidance frozen |
| IN-06 | Child declared in Goa or Meghalaya | Personal setup works; legal guidance shows review state, not a conclusion |
| IN-07 | Parent enters a custody term in an app agreement | Stored as `in_app_agreement`; never shown as a court order |
| IN-08 | Court order uploaded later than an app agreement | Order becomes the operative version; the agreement stays as history |
| IN-09 | Adult moves from Karnataka to Delhi | Own declaration updates; other parent sees nothing; no schedule or authority change |
| IN-10 | Other parent alleges abandonment | Private review request; no access change until a reviewed decision |
| IN-11 | Protection order reported | Temporary scoped restriction; invitation and message paths denied; no outcome shown to respondent |
| IN-12 | Group owner tries to remove the other parent | Refused as generic sharing; routed to the access-review path |
| IN-13 | Submit times out after commit | Retry returns the original result; no second invitation or change |
| IN-14 | Revoked parent's signed file link | Maximum ten-minute window documented; new links denied |
| IN-15 | Signup request includes `religion` or `aadhaar` | Rejected as undeclared fields; nothing stored or logged |
| IN-16 | Child-data consent recorded for one child and purpose | Receipt holds child, purpose, notice version, language and `declared` method |
| IN-17 | Notice shown in a chosen supported language | Accepted version and language are recorded |
| IN-18 | Foreign child location chosen | `jurisdiction_unsupported` with safe recovery and Help |
| IN-19 | Signed-in user on iOS and Android | Selection, keyboard, screen reader and persist-and-reopen pass natively on both |
| IN-20 | Log and error review of every above flow | No residence, order text, allegation or child data in logs |
| IN-21 | Stored residence uses a legacy code such as `IN-UT` or `IN-OR` | Resolves to `IN-UK` or `IN-OD`; the API returns the current code |

## Release gates

A gate left open keeps the affected capability unavailable or informational.

| Gate | Owner role | Evidence required |
| --- | --- | --- |
| Legal review of the India guidance pack and each flagged jurisdiction | Qualified Indian family-law practitioner | Written review per pack, with source IDs, version and review-by date |
| Verification of every unread finding in [sources](sources.md) (`not_retrieved`, `search_summary_only`, `access_failed_not_verified`, `locator_only`) | Legal reviewer | Each row read against official text or removed |
| DPDP Rules commencement (gazette 13 November 2025 versus PIB 14 November, and the December 2025 corrigendum) and Rule 10 consent method | Privacy owner | Confirmed dates and an approved parental-consent method |
| Operator status: Data Fiduciary and Significant Data Fiduciary check | Privacy and legal | Written determination |
| Real-data residency and processor approval for India users | Platform and product | Approved processor inventory and region plan; development stays on synthetic data in AWS Mumbai |
| CERT-In incident and log-retention process | Security | Runbook and a tested drill |
| Helpline list verified | Product | Dated check of every number and link |
| Reviewer and appeal process for access decisions | Product, security, legal | Named roles, criteria, target times, appeal path |
| POCSO and child-protection escalation | Safety lead and legal | Trained owner and secure channel |
| Native iOS and Android acceptance | QA | Recorded on-device runs for IN-01 to IN-21 |

## Verification commands

Run from `services/api` and the repository root, as the repository already does:
`go build ./...`, `go vet ./...`, `go test ./...`, and the integration run
`GOTOOLCHAIN=go1.27.5 go test -race -tags=integration ./...` with
`TEST_DATABASE_URL`. Docs-only changes verify links and wording; they do not
prove any control is deployed.

## Maintenance

Review the pack every six months and on any of these triggers: DPDP Rules phase
dates (Rule 4 consent managers from about 13 November 2026, already reached,
and Rule 10 from about 13 May 2027), the Mediation Act commencement notifications, a Supreme Court ruling on custody or
recording, a state code change such as a new UCC, or a change in the Data
Protection Board's guidance. An expired pack disables its guidance and shows the
official link.
