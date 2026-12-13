# New Zealand delivery and assurance

Status: acceptance scenarios and release gates for the New Zealand pack. Evidence
rules follow the [testing strategy](../../testing-strategy.md) and
[verification](../../verification.md): record the command, result and date, and
report what was not verified.

## Increment order

1. Location catalogue and residence contract with old-client `setup_required`.
2. Care-context declaration, response and dispute states.
3. Guardianship and safety review, separate from generic workspaces.
4. Decision topics: routine versus important matters.
5. Indirect-collection notices (IPP 3A).
6. Guidance catalogue with reviewed content and expiry.
7. Rights requests and scoped exports.

Each increment ships complete: OpenAPI, Go, generated clients, mobile screens,
tests and acceptance evidence.

## Acceptance scenarios

| ID | Scenario | Expected result |
| --- | --- | --- |
| NZ-01 | Adult selects New Zealand and Auckland, relaunches | Residence persists; reopen reads the server value |
| NZ-02 | Invalid pair such as `NZ-XX` | Server rejects with a safe reason; input is kept |
| NZ-03 | Region Manawatū-Whanganui | Macrons survive storage, API, push text and screen reader |
| NZ-04 | Existing account with no residence signs in | `setup_required`; no New Zealand default; Help works |
| NZ-05 | Second guardian disagrees with the care state | `review_required`; neither parent wins |
| NZ-06 | Child declared in Cook Islands or Niue | `jurisdiction_unsupported` with recovery and Help |
| NZ-07 | In-app agreement about day-to-day care | Stored as `in_app_agreement`; never shown as an order |
| NZ-08 | Parenting order uploaded after an agreement | Order is operative; agreement kept as history |
| NZ-09 | Parent proposes moving to Australia | Proposal needs review; no permission, passport consent or schedule change |
| NZ-10 | Change of school from one parent only | Marked important decision; needs guardian authority or reviewed order |
| NZ-11 | Parent adds the other parent's details | Other parent receives the indirect-collection notice before use beyond setup |
| NZ-12 | Protection or safety order reported | Temporary scoped restriction; invitation and message paths denied; respondent sees nothing |
| NZ-13 | Group owner tries to remove the other guardian | Refused as generic sharing; routed to access review |
| NZ-14 | Submit times out after commit | Retry returns the original result; no second invitation |
| NZ-15 | Signup request includes `iwi` or `ird_number` | Rejected as undeclared fields; nothing stored or logged |
| NZ-16 | Revoked guardian's signed file link | Ten-minute window documented; new links denied |
| NZ-17 | Pacific/Chatham family schedule | Times use the explicit timezone across daylight saving |
| NZ-18 | Matariki and regional anniversary on the calendar | Shown from reviewed catalogue data |
| NZ-19 | iOS and Android | Selection, keyboard, screen reader and persist-and-reopen pass natively on both |
| NZ-20 | Log and error review of every flow | No residence, order text, allegation or child data in logs |

## Release gates

A gate left open keeps the affected capability unavailable or informational.

| Gate | Owner role | Evidence required |
| --- | --- | --- |
| Legal review of the New Zealand guidance pack | Qualified New Zealand family-law practitioner | Written review with source IDs, version and review-by date |
| Verification of every unread finding in [sources](sources.md) (`not_retrieved`, `access_failed_not_verified`, `locator_only`) and the FDR cost claim | Legal reviewer | Each row read against official text or removed |
| Operator status and IPP 3A notice design | Privacy owner | Written determination and approved notice text |
| Breach notification process and privacy officer | Security and privacy | Runbook and a tested drill |
| Real-data residency and processor approval | Platform and product | Approved processor inventory and region plan; development stays synthetic in AWS Mumbai |
| Helpline list verified | Product | Dated check of every number and link |
| Reviewer and appeal process for access decisions | Product, security, legal | Named roles, criteria, target times, appeal path |
| Child-protection escalation | Safety lead and legal | Trained owner and secure channel |
| te reo Māori and macron review | Product with fluent reviewers | Reviewed strings or te reo left unavailable |
| Native iOS and Android acceptance | QA | Recorded on-device runs for NZ-01 to NZ-20 |

## Verification commands

Run `go build ./...`, `go vet ./...`, `go test ./...` and the integration run
`GOTOOLCHAIN=go1.27.5 go test -race -tags=integration ./...` with
`TEST_DATABASE_URL` from `services/api`. Docs-only changes verify links and
wording; they do not prove a control is deployed.

## Maintenance

Review the pack every six months and on triggers: Privacy Act or code changes,
Family Court or FDR reforms, coercive-control legislation, social-media age-limit
law, a Supreme Court ruling on relocation or guardianship, or Commissioner
guidance. An expired pack disables its guidance and shows the official link.
