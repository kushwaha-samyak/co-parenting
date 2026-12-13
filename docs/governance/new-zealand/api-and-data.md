# New Zealand API and data deltas

Status: **proposed**. Start with the [shared API and data design](../api-and-data.md);
this file lists only what New Zealand changes. Nothing here is in the current
[OpenAPI](../../../api/openapi.yaml).

## Location catalogue

- Country `NZ` with the 16 regions and the Chatham Islands Territory in
  [law and jurisdictions](law-and-jurisdictions.md#regions-and-territories), using
  ISO 3166-2 codes. Regions drive holidays, services and court registry only.
- Tokelau, Cook Islands and Niue return `jurisdiction_unsupported` with safe
  recovery. A child outside New Zealand does the same.
- Region labels keep macrons. Validate and store UTF-8, normalise to NFC, and
  compare by code, not by label.
- No ethnicity, iwi, whakapapa, religion, passport, driver licence or IRD number
  field exists in any New Zealand record. Reject such fields as undeclared extras.

## New Zealand-specific records

| Record | Fields and invariants | Reason |
| --- | --- | --- |
| Guardianship claim | Child; adult; claimed basis as a category; reviewed status; evidence reference; operative dates | Guardianship depends on relationship and registration, not on birth record alone. Never a global `is_parent`. [N01](sources.md#n01) |
| Decision topic | Enum: `routine`, `education`, `health_non_routine`, `residence_or_travel`, `name_or_registered_sex`, `culture_language_religion`, `other` | Mirrors the s 16(2) important matters; routine matters do not need guardian involvement. [N01](sources.md#n01) |
| Arrangement document | Category `draft`, `in_app_agreement`, `parenting_order`, `consent_order`, `protection_order`, `safety_order`, `other`; review state | A consent order comes only from the Family Court; never auto-override an order. |
| Indirect-collection notice | Subject; what was collected; collector; notice time and version | IPP 3A notice duty for information collected on or after 1 May 2026. [N07](sources.md#n07) |
| FDR note | Informational referral status, parent-entered | The app is not an FDR provider; no outcome is stored as a legal result. [N02](sources.md#n02) |

## Reason code additions

`guardianship_review_required` (authority for an important decision is
unreviewed), `important_decision_needs_guardians` (topic needs both guardians or
a reviewed order), `arrangement_review_required` and `notice_pending` (IPP 3A
notice not yet given). Map to HTTP statuses when implemented.

## Time and calendar

Use `Pacific/Auckland` (daylight saving runs from the last Sunday of September to
the first Sunday of April), and `Pacific/Chatham` for the Chatham Islands. Always
store an explicit IANA timezone per family schedule because parents may live in
Australia or elsewhere. Regional anniversary days, Matariki and national school
terms ship as reviewed catalogue data and expire.

## Retention, residency and logging

- Real family data stays out of development until the New Zealand residency and
  processor decision is approved
  ([delivery and assurance](delivery-and-assurance.md#release-gates)).
- The Privacy Act has no general data-localisation rule, but IPP 12 limits
  overseas disclosure to places with comparable safeguards. Record every
  processor location. DK. [N06](sources.md#n06)
- Keep personal data out of operational logs. Write the retention schedule before
  the first real user.
