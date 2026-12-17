# Business contracts

Family is the relationship boundary; each parent has a separate account and tier. Children have no login. Roles apply equally to both parents. No location monitoring, read surveillance or parent ranking.

1. Every message including its subject is checked; only abuse/threats block sending. Harsh, provocative, plan/legal concerns warn with reasons and allow explicit confirmation. Sender identity comes from the session, never request fields.
2. Re-check suggested text. Drop negative sentences and explain omissions. Avoid dangling references and invented factual details. A neutral fallback must itself pass checks. Exact applied notice hours must appear in plan warnings; absence of a plan must never imply one exists.
3. Sent messages/attachments are immutable; preserve timestamps, previous hash and message hash. Imports are labelled read-only and never confused with app-origin messages. Hash chains detect modification but alone do not establish court admissibility.
4. Documents retain versions. Only one reviewed document is applied. Applying rules atomically changes generated care/handovers; reference-only documents do not. Do not infer a schedule before review.
5. Swaps start requested. Only the other family parent may agree or decline. A request alone never changes care; an agreed swap does, with regenerated handovers and an immutable written record. Notice warnings do not fabricate consent.
6. Events: School, Reminder, Health, Travel, Activities, Handover, Other. Generated handovers cannot be casually edited as ordinary events. Travel rules come from the applied document, with itinerary/consent review.
7. School items are extracted into reviewable candidates; explicit mode controls automatic addition. Keep provenance, prevent duplicate ingestion, support a real compensating undo and remove raw email according to an approved retention policy.
8. Moments require both parents' agreement. Strip location metadata and apply agreed face/privacy/download controls before disclosure, including the API/file boundary.
9. Only health records, visit outcomes, prescriptions, medications and dose logs require Advanced. Health calendar appointments remain Essentials. Tier is per account; a trial is 14 days. Record prescribed dosing only; never recommend doses. Health records lock after 24 hours; corrections retain history. Dose commands must deduplicate across both homes.
10. Assistant/voice actions produce reviewable drafts before any permanent operation. Analysis requires consent and lawful import authority. Protected mode must enforce configured contact restrictions server-side. Help and Quick exit remain reachable everywhere: signed-in pages offer Quick exit at the bottom of the persistent "…" account menu, and Help through the Support tab and that menu's Help & support (changed 15 December 2026); setup and account-free screens retain direct controls; quick exit cannot promise deletion of OS/app history.
11. AU-first, country/state-aware information, minimum child data, Australian residency for future hosted sensitive processing. Local fixtures must be synthetic. No cloud integrations or real billing are implied by local development.

All consequential writes use stable command identity and persist the result with the effect. Same command/same body returns the original result; same command/different body conflicts. Lost response does not authorize a new command. Family scope, input bounds, allowed state transition and current entitlement are rechecked on the server.

## Australian jurisdiction and family authority — 13 December 2026

Confirmed product requirements. The [first scoped API slice](specs/governance-declarations-v1.md)
implements private residence and membership-bound private care declarations;
full native onboarding, shared jurisdiction and reviewed authority remain pending. The
[Australian governance reference](governance/australia/README.md) supplies the
research, proposed end-to-end/API design and explicit legal/release review gates.

- Require each adult's declared country and state/territory of usual residence,
  separately from the family's declared care country and state/territory where
  the child usually lives. Support an explicit review path for multiple,
  uncertain or disputed care contexts; never fabricate location or a legal
  jurisdiction to complete signup. Collect no precise address or GPS location
  for ordinary onboarding. Personal residence is account-private by default.
- Initial care guidance is AU-first with all six states and two territories
  considered separately. Overseas adult residence does not itself remove
  parental responsibility, legal standing or app access. Actual app admission,
  cross-border scope and complex cases require the approved support policy;
  residence, citizenship, family jurisdiction and hosting region are distinct.
- Child profiles collect a preferred name only: no child login, birth year or date
  of birth. For the development profile-access review, both current declared
  parents independently consent to the versioned policy using their own verified
  accounts before the case enters the staff queue. Every request/renewal/appeal
  expires 48 hours after creation; a fresh request requires both consents again.
  A distinct appointed reviewer and approver, neither parent, decide only an
  expiring child-profile grant. Requests, appeals and expiry alone never change
  an existing grant, parent membership or care. In-app status notifications carry
  references, not child details or evidence. See the [scoped review contract](specs/reviewed-child-access-v1.md).
- Self-declared location, an accepted workspace invitation or workspace ownership
  does not establish parentage, decision authority, lawful contact or verified
  legal jurisdiction. Recheck approved child/resource-specific authority and
  restrictions before reads, writes, files, exports, notifications and workers.
- Equal treatment in the app is not a presumption of equal parenting time or
  equal legal decision-making. Preserve relevant reviewed order/authority scope.
  An adult's departure, inactivity, alleged abandonment, non-payment or claimed
  renunciation must not automatically trigger parent removal or declare legal
  responsibilities ended. Family access restriction/removal needs an approved
  scoped safety/review process with recovery and appeal; generic workspace-owner
  administration is not that process.
- Distinguish coordination records, drafts, agreements, parenting plans and court
  orders. Do not claim that app usage/confirmation automatically creates a court
  order, enforceable agreement, travel permission or guaranteed admissible
  evidence. Regional legal recommendations require reviewed, versioned sources
  and explicit applicability; unavailable or disputed policy is not permission.

## Mobile signup and development notices — 13 December 2026

The hosted iOS/Android journey requires explicit, separate privacy-notice
acknowledgement and development-terms acceptance, own residence country/state,
then a separate private care declaration for the selected workspace before
rendering normal navigation. Existing accounts complete missing setup too.
No GPS, street address or automatic location inference is introduced. Country
and AU state options come from the authorised catalogue; foreign regions are
self-declared. Uncertain/disputed care stays incomplete with safe help, sign-out
and support contact available, rather than a fabricated jurisdiction.

Acceptance binds the exact server-owned immutable notice version/content hash,
verified account and server timestamp; no preselected checkbox or device-only
boolean counts. Changed content requires fresh review. This acknowledgement is
not optional-processing consent, verified parental authority, approval to process
real-family data or a new global access policy on legacy APIs. Public notices and
the mobile review use one canonical source; the development preview explains its
Mumbai hosting and current retention/rights limitations. See the
[API slice](specs/governance-declarations-v1.md) and
[dated mobile evidence](verification/mobile-onboarding-2026-12-13.md).

## Local calendar delivery — 11 December 2026

Ordinary events retain all seven prototype kinds and reviewed travel fields. Dates use the explicit family timezone; a blank time means all-day. Travel end dates are inclusive. Event records never change care, including user-entered Handover notes. Applied travel notice/itinerary/consent requirements produce review concerns, not permission to travel. A save binds to the reviewed applied document ID.

A care swap explicitly covers 17:00 on the selected day until 17:00 the following day in the family timezone, changing that overnight owner to the other parent. The other parent of the requester is the sole decision recipient. Requests and decisions each commit an immutable written message and command result atomically with their state. Pending/declined requests preserve care. Agreement requires the expected version, unchanged applied plan and a future interval. Overlapping pending/agreed requests are rejected. Final agreed intervals take priority over reviewed overrides and survive subsequent plan replacement. The care projection produces only actual ownership transitions; source rules are retained.

The local JSON backend implements these commands. A backend without calendar persistence returns explicit `503 calendar_unavailable`; no write is simulated. The hosted PostgreSQL adapter now owns calendar records, original results and written messages in the same transaction; deployment acceptance is recorded separately. Verified subjects are retained; swaps require exactly two current workspace members and bind the exact recipient. Local auth off selects synthetic actors and cannot disable server authentication on a hosted API.

## Private file sharing — 12 December 2026

Personal uploads remain owner-private even while a family is selected. Choosing
Family docket explicitly uploads into that family and automatically shares ready,
verified files with its current parents, including a parent who joins later.
Personal files can also be explicitly shared to a family. No further approval or
permission toggles apply. Family access grants view/download; the source owner
retains rename/removal. This file-specific exception grants no child-profile or
legal authority and does not implement Moments consent/release.

Legacy record-area grants retain membership-instance checks. All family file
access rechecks current membership. Signed read URLs last ten minutes; issued
leases and downloaded copies cannot be recalled. File bytes remain immutable.
App-library removal is not certified erasure of retained bytes or backups. See
[the sharing contract](architecture/private-file-sharing.md) and
[family docket specification](specs/family-docket-files-v1.md).


## Restricted family setup — approved development boundary, 13 December 2026

The owner approved a separate setup with exactly two declared parent accounts.
One live pending invitation is supported; pending/wrong/expired/revoked invitations
grant no access. Existing generic workspaces do not become families. Filling two
slots proves neither parentage nor legal/contact authority. Child/care capabilities
remain unavailable until reviewed, and neither declared parent can be removed
through generic workspace administration. Personal setup, Help, Quick exit and
return to the private workspace remain available. This product decision does not
waive qualified review, real-data retention or residency gates. Implementation and
deployment evidence: [restricted setup](specs/restricted-family-setup-v1.md).


## Event details and travel preparation — source increment, 16 December 2026

Selecting a shared event in the calendar opens its details. The screen reads the
same authorised month as the calendar; a missing, foreign or unconfirmable event
shows no details. The invited parent can answer an invitation there.

A trip is Domestic (an Australian state or territory) or International (a
country, with an optional region). A domestic trip is treated as interstate
unless the parent says it stays in the home state, so the applied document's
interstate notice and itinerary checks are not skipped by default. The home state
is not inferred from residence.

A trip has 1 to 12 ordered stops, so it can cover several cities or countries.
Each stop records its country, region and city, with optional arrival and leaving
dates, transport and accommodation. Known dates must run in order within the
trip. An international trip needs a stop outside Australia; a domestic trip needs
a state or territory for every stop. The destination is a one-line summary of the
stops. Stops are visible to both parents, are not sent to connected calendars and
never clear a review concern. Booking codes are discouraged in the form.

Country, region and city are chosen from lists, and each choice narrows the next.
Region and city names come from a free public list (countriesnow.space) read by the
Common Ground API, never by the phone. The provider receives no family or parent
details and no typed text; a city lookup sends only a listed country and region
name from the server. Lists are cached in memory for a day. They are suggestions,
not a verified catalogue, so a missing name or failed lookup can always be typed.
The provider is free, has no service guarantee and sometimes refuses requests
because its limit is shared by all its users.
Events use the family timezone automatically; the form does not ask for it.

The travel checklist is saved with the event and visible to both parents. Steps
are fixed, and overseas steps are rejected on other trips. A ticked step is a
coordination aid only: it never clears a review concern or records consent.
Migration `0016_event_details.sql` is additive and has not been applied to the
hosted database. Apply it before deploying an API that reads it.

Either parent can attach up to ten of their own files to a shared event, while
adding it or later from its details. A file uploads privately; attaching it is the
explicit act that shares it, read-only, with the event's current members, and the
app says so first. One tap opens an attachment, and access is checked again each
time. Repeating an attach request never renews a share its owner has stopped. The
owner stops access from My records; leases and downloaded copies cannot be
recalled. Attachments need a signed-in account and are not sent to connected
calendars.

## External event delivery — source increment, 13 December 2026

A parent can opt into new-event export for their current authorised group, with
separate Google consent. One primary Google event can be displayed by Google
Calendar and Apple Calendar independently of Common Ground being open. Neither
calendar display nor provider acknowledgement changes authoritative app records.
The other parent's personal calendar is not read. Both parents can view the same
shared app event; a calendar invitation additionally requires explicit review of
the exact other current parent and verified email. It binds both membership
instances and suppresses the recipient's duplicate personal export. Calendar RSVP
never grants care/travel consent or group access. Restricted family setup remains
blocked by its existing capability gate.

Timed event export needs an explicit elapsed duration; inclusive all-day ends are
converted to exclusive provider ends. Generic title/date-time export is the
privacy default; sensitive notes and child/document identifiers are excluded.
App reminder preferences apply to new events, independently of calendar-app
alarms. Unknown provider outcomes do not undo the saved event. Unknown push sends
are not replayed automatically into duplicate alerts. Source implementation is
not live delivery evidence; see [calendar delivery](architecture/calendar-delivery.md).


## In-app ordinary event invitations — source increment, 15 December 2026

The mobile event editor offers **Share with [current other member]** for the
existing authorised two-member collaboration scope. This does not establish a
parental role or bypass restricted family setup. The addressed recipient accepts
or declines in Common Ground. Pending/declined invitations create no recipient
calendar export or timed reminder. Acceptance atomically records the response and
queues one personal export and the recipient's configured future reminder for
registered phones. Each person grants their own Google consent. Accepted future
invitations can export on the recipient's first connection; ordinary history is
not backfilled. No Google attendee is added for this mode, avoiding a second RSVP
and duplicate personal copy. Apple Calendar displays the same Google event.

Responses bind the exact event, recipient and both captured membership instances.
Pending invitations expire at timed event end or the exclusive local all-day end.
Terminal responses cannot switch. Same command/body replays the original result;
changed body conflicts. A lost response retries the same choice and command.
A discreet invitation push uses existing device opt-in, independently of timed
reminder preferences. Neither acceptance nor decline changes care, travel consent,
group membership or written records. Older clients retain the reviewed Google
attendee invitation contract above. See [verification](verification/event-invitations-2026-12-15.md)
for the distinction between source, isolated tests and live acceptance.
