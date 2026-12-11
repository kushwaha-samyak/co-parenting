# Plan and calendar source findings

Evidence: decoded prototype `sources/prototype-unpacked.html`, Component.renderVals care calculation, termsFor, document actions and travel form. These are observed sample behaviors, not approved legal interpretation.

## Document workflow

The library offers Parenting plan, Court orders and Mediation agreement. Load opens “Check what we found”; the prototype explicitly labels the review as sample. Apply retains the version and makes it the one applied document; Keep for reference retains it without changing the applied selection. Cancel retains neither sample. A later library action can apply a retained version. A warning appears when applying a non-order document while court orders exist; the app must not determine legal precedence by itself.

The first plan sample is signed February 2025, Monday changeover and 48-hour change notice. A second version is signed July 2026, Monday and 72 hours. Orders sample: March 2026, Monday/48. Mediation sample: October 2026, Friday/48. Versions are counted per document type. These presets must not become supposed extraction results for an uploaded real file.

## Terms shown for review

- Week-about care, school pickup on the reviewed changeover weekday; holiday fallback 15:15 at an agreed place.
- Changes by written agreement and the reviewed 48/72-hour notice value.
- Child calls the other parent Wednesday/Sunday at 18:00.
- Equal school holidays; other parent has first half in even years.
- Sample Christmas 2026: other parent Christmas Eve 17:00 to Christmas Day 14:00; current parent then until Boxing Day 17:00.
- Interstate travel: 14 days' written notice and itinerary. Overseas: other parent's written consent.
- Both parents can contact school/doctors; share reports and health updates within seven days.
- Written, child-focused communication; no messages through the child.
- Year overview also mentions two hours with the other parent on the child's birthday.

## Actual calendar calculation and gaps

The prototype fixes November 2026 and derives its week anchor from the first matching changeover weekday in days 2–8. Ownership alternates every seven days, including dates before that anchor. An agreed swap flips the owner of one day. Pending swaps do not flip ownership. Handovers are derived whenever adjacent owners differ: normal school-pickup transitions at 15:15, swap transitions at 17:00. Handovers are hidden if no document is applied. Calls and month totals are projections, not separate user-entered events.

The month table counts nights, weekend days, normal pickup changeovers and calls while away. The year table is descriptive sample text; it does not prove that holidays/Christmas/birthday overrides have been applied to a real dated care projection. School events, public holidays and medical appointments are fixed fictional samples. Travel short notice compares a text date against a fixed November threshold.

## Implementation constraints

Use an explicit reviewed anchor date, anchor parent, family timezone and changeover time. Overnight ownership and care at a particular instant are different queries; do not change “with now” at midnight for an afternoon handover. Derive calendar dates in the family timezone rather than dividing UTC durations by 24 hours, especially across DST. Never invent school-term dates or holiday overrides. Capture specific reviewed date ranges before applying special-day priority.

Applying a reviewed version must atomically replace the applied reference; reference-only storage never changes care. Preserve prior versions. Carry the exact applied rule version into checks/projections so a stale review can be recognized. Generate handovers from final care ownership after explicit overrides/agreed swaps. Do not let ordinary event edits rewrite generated handovers.

Tests must establish: no applied plan gives no invented care; 48 versus 72-hour replacement changes checks; Monday versus Friday changes handovers; reference-only and cancellation preserve the old schedule; anchor/year/month/DST boundaries; pending/declined swaps do not change care; only recipient agreement changes it; duplicate/conflicting agreement has one effect; totals and handovers agree with the final care projection.
