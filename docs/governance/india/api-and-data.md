# India API and data deltas

Status: **proposed**. Start with the [shared API and data design](../api-and-data.md);
this file lists only what India changes. Nothing here is in the current
[OpenAPI](../../../api/openapi.yaml).

## Location catalogue

- Country `IN` with the 36 subdivisions in
  [law and jurisdictions](law-and-jurisdictions.md#states-and-union-territories),
  ISO 3166-2 codes, each flagged `state` or `union_territory`. Use the current
  codes (`IN-UK`, `IN-OD`, `IN-CG`, `IN-TS`) and accept the legacy codes
  (`IN-UT`, `IN-OR`, `IN-CT`, `IN-TG`, `IN-UL`, `IN-DN`, `IN-DD`) as aliases that
  resolve to the current value.
- Catalogue rows carry a `review_flag` (for example Goa, Uttarakhand and
  Sixth Schedule or Article 371A and 371G areas) that sets
  `jurisdiction_review_required` for legal guidance but never blocks personal
  setup or help.
- Adult residence outside India is accepted. Child location outside India or in
  an unlisted place returns `jurisdiction_unsupported` with safe recovery.
- No religion, caste, community, Aadhaar, PAN, passport or PIN code field exists
  in any India record. Reject such fields as undeclared extras.

## India-specific records

| Record | India-specific fields and invariants | Reason |
| --- | --- | --- |
| Child-data consent receipt | Consenting adult; child reference; purpose; notice version and language; consent method as `declared` until an approved verification method exists; granted and withdrawn times | DPDP Rule 10 verifiable parental consent from 13 May 2027. Never store `verified` without an approved method. [I11](sources.md#i11) |
| Notice language | Language code for each notice shown and accepted | Notices should be given in English or a scheduled language the user chooses. DK |
| Document category | `draft`, `in_app_agreement`, `court_order`, `court_approved_settlement`, `protection_order`, `other` plus review state | A custody term in an app draft is not an order. Never auto-override an order. |
| Stamp flag | Optional `stamping_status` on agreements: `unknown`, `not_required_declared`, `stamped_declared` | Stamp rules vary by state; the app records a declaration, never validity. [I18](sources.md#i18) |
| Order metadata | Issuing court as free text bounded to catalogue types; matter type; order date; operative window | Court names and numbers can identify a protected person; store the minimum and restrict access. |
| Maintenance note | Informational amount and status as parent-entered text | No statutory calculation. Never treat non-payment as a contact or authority signal. |

## Reason code additions

Add `personal_law_review_required` (a qualified reviewer must check the
guardianship route), `parental_consent_pending` (DPDP consent not yet recorded
for this child and purpose) and `court_order_review_required` to the shared set.
Map each to an HTTP status when implemented.

## Time and calendar

India has one civil timezone, `Asia/Kolkata`, without daylight saving. Still store
an explicit IANA timezone per family schedule because a parent or child may live
abroad. Public holidays, school terms and board calendars differ by state and
board; ship calendar templates as reviewed catalogue data, never as assumptions.

## Retention, residency and logging

- Real family data stays out of development until the residency and processor
  decision for India is approved (see
  [delivery and assurance](delivery-and-assurance.md#release-gates)).
- CERT-In log retention (180 days within India) and DPDP erasure duties pull in
  opposite directions for personal data in logs. Keep personal data out of
  operational logs so both can be met. [I13a](sources.md#i13a)
- Parental consent receipts and breach records follow an approved schedule; write
  the schedule before the first real user.
