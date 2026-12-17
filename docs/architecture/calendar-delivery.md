# Calendar export, parent invitations and app reminders

## Event date and time pickers — 17 December 2026

Issue #160 replaces exact-format event inputs with feature-owned, in-app
date, clock and elapsed-duration pickers. The timezone picker it also added was
removed the same day: the applied plan supplies the event timezone, which the
review shows but the form does not ask for. The calendar supplies the initial
date. Date-only values stay `YYYY-MM-DD`; clock values stay `HH:MM` in that
IANA timezone. No conversion through the device timezone is introduced.
All-day selection clears both clock and duration. Timed duration remains an
integer from 1 to 1440 elapsed minutes, including across daylight-saving changes.
The existing unambiguous-wall-time check rejects skipped and repeated clock
times before server review. Travel return choices before departure are disabled;
moving departure past return adjusts return and immediately explains the change.

Every date in the app now uses the same shared calendar (`src/ui/DateField.tsx`):
event and trip dates, itinerary stops, care requests, signed and care start dates,
special care periods and the reviewer's access expiry. Where a date needs a time,
`src/ui/TimeField.tsx` collects it separately. An unset date or time reads "not
chosen" and is never filled in by default. Itinerary stop dates are optional, can
be cleared, and are limited to the trip and the stop order. The formats sent to
the API are unchanged, and the server still checks them.

Picker state is transient and discarded on Cancel/native Back. Safety actions,
semantic selection/disabled labels and scrollable, unconstrained-height controls
remain available. The existing verified-scope client, authoritative event review,
command identity and unknown-save recovery remain the owners of data access and
writes. No API/schema, dependency, native configuration or persistent draft
changes are needed. [Dated evidence](../verification/event-pickers-2026-12-17.md)
distinguishes implementation from platform acceptance.

## Month navigation — 17 December 2026

Calendar's month/year heading opens a theme-aware month picker. Parents choose
a month and year, browse years in groups of twelve (1900–2200), and confirm
with Show month. Confirmation selects that month's first day and uses the
existing scoped calendar/event queries. Cancellation and native Back preserve
the previous selected date; reopening resets abandoned choices. Help and Quick
exit remain available inside the picker. Previous/next month and Today retain
their existing behavior. No API, persistence or care-rule contract changes.
See [dated verification](../verification/calendar-month-picker-2026-12-17.md).

Source implementation: 13 December 2026, for [issue #89](https://github.com/kushwaha-samyak/co-parenting/issues/89), with the necessary connection/reminder capabilities from #88, #41 and #51.
Development API/worker deployment was verified on 14 December 2026.
[Deployment evidence](../verification/2026-12-14-calendar-development-deployment.md)
supersedes the initial activation status below; real Google/Apple visibility and
physical-phone push remain separate acceptance.
See [dated evidence](../verification/2026-12-13-calendar-delivery.md).

## User journey and ownership

Calendar → **Calendar connections and reminders** configures the currently named
group. Google permission is separate from app sign-in. The parent reviews the
external disclosure, selects a Google account in its consent screen, then grants
owned-event access. New shared events are automatically exported to that account's
**primary calendar**. Apple Calendar displays the same Google calendar after the
parent enables that Google account/calendar in iPhone settings. There is one
provider event, independent of Common Ground remaining open. Calendar app refresh,
network and offline caches control when it becomes visible.

The original research proposed an app-created secondary calendar. The implemented
increment selects primary plus `calendar.events.owned`: Google calendar creation
has no caller-chosen calendar ID, and an ambiguous provisioning result cannot be
reconciled using only `calendar.app.created`. Avoiding a second calendar or adding
list-wide scopes takes precedence over speculative provisioning. The connection
screen explains the owned-events scope and that Common Ground uses it only for
its exports. Historical events are not silently backfilled.

Both current group parents can reopen the same saved app event. **Send a calendar
invitation** is an explicit event choice when exactly two parents are current and
the creator's Google connection is active. The editor/review names the other
parent and exact verified email. Save binds their user ID, email and membership
instance plus the creator's membership instance. Only the creator exports an
organizer event, with the one reviewed attendee; the recipient's personal export
is suppressed. Recipient calendar settings can require invitation acceptance.
RSVP never changes care, records travel consent or grants app membership. Another
parent's personal calendar is never read or silently connected.

Without an invitation, each independently connected parent receives their own
personal projection; each is one event displayed by Google and Apple clients.
This is separate from accidentally copying an invited event a second time.

New timed events expose an editable duration, in elapsed minutes; all-day events
have no duration. Legacy timed records without duration cannot be exported by
inventing one and need review. Inclusive all-day ends map to Google's exclusive
end date using date arithmetic. Existing care/written-record rules remain in the
calendar domain; provider operations cannot update them. This increment delivers
creation/export/invitation/reminder, not new event edit/cancel/recurrence commands,
inbound sync, free/busy slot finding or care automation. The broader original
acceptance of #89 therefore remains open.

## Contract and authority

[Canonical OpenAPI](../../api/openapi.yaml) owns these hosted operations:

- `GET/PUT/DELETE /api/v1/calendar-connection`: personal status, reminder/privacy
  preferences and local disconnect for the current group.
- `POST /api/v1/calendar-connection/authorizations` and `/authorizations/complete`:
  confirmed consent start and authenticated code completion.
- `PUT/DELETE /api/v1/notification-devices/{installationId}`: the account's phone
  registration and removal. A phone can serve every currently authorised group
  where that account has enabled reminders; changing active group does not remove
  its other group reminders. Switching accounts requires possession of the same
  opaque push token to rebind an existing installation; another account cannot
  seize a known installation ID with a different token.
- `GET /api/v1/calendar-exports`: the parent's latest 50 export states, without
  credentials or event titles. Connection status separately counts uncertain or
  failed app reminders.

Every protected route requires verified identity/current membership. The existing
restricted `family_setup` capability gate remains intact. A new connection resets
Google consent/reminder opt-in when its membership generation changes. Queued jobs
also bind the generation; leaving/rejoining cannot revive an old disclosure.

Only exact public `GET /calendar/callback` additionally passes hosted sign-in.
It accepts bounded, single-valued state/code, sets no-store/no-referrer headers,
and redirects only to `commonground://calendar-connect`. It neither exchanges a
code nor authorises data access. Completion checks authenticated user/group,
current membership, expiring one-use random state, claim ownership and PKCE.
Duplicate completion returns the original safe status. Auth codes/verifiers/tokens
are never logged or stored as mobile drafts. Interrupted or unknown completion
requires a fresh consent attempt; it cannot send family data by itself.

## Persistence and delivery

Migration **0014_calendar_connections.sql** is additive and was applied to the
dedicated development database after the owner’s named approval on 14 December
2026. The live ledger, canonical checksum and runtime grants were verified. It extends event duration/invitation facts and
adds `calendar_link.connections`, `.devices` and `.jobs`. Event effects enqueue
in the same SQL transaction as the event, original command result and existing
outbox. Replaying a save creates neither a second event nor another job.

Tokens use AES-256-GCM with a random nonce and scoped additional authenticated
data. Google tokens/verifiers bind a connection ID; push tokens bind user and
installation. The vault key/client credential stays in the existing Secrets
Manager boundary, not source, queue payloads, app config or telemetry. Devices
expire after 30 days and are refreshed on authorised foreground use. Disconnect
clears the local Google credential and pending exports; it does not erase provider
copies, revoke an entire multi-group Google grant, or stop separately enabled app
reminders. The UI explains removing permission in Google Account settings too.

The existing delivery Lambda's dispatch invocation additionally runs calendar
jobs when configured. No new scheduler, paid development service, subscription,
container/service split or backup is introduced. Jobs use bounded claim leases,
per-connection serialization and eight-attempt budgets. The worker cannot read
calendar/user/device/credential tables broadly. Fixed-search-path security-definer
functions release only the current job's authorised minimal projection or update
its credential/target. Source title is excluded unless the parent chose title
export; notes, child IDs, itinerary and documents never enter the projection.

Before disclosure, recheck current member generations, allowed group kind,
connection/device consent, the reviewed recipient and their unchanged email. A
stable SHA-256 hex Google event ID derives from connection/event identity. Lookup
before insertion, and again after conflict, reconciles a lost accepted response.
External modifications are never overwritten. A reconnect cancels outstanding
exports rather than sending them into a possibly different Google account.

States are `pending`, `leased`, `done`, `attention`, `failed`, `skipped`.
`done` means provider acknowledgement, not a viewed alert or verified Apple
refresh. Transient provider failures retry with bounded backoff; invalid duration,
external edits, revoked grant and unknown push outcomes require attention. No
provider failure destroys the saved app event.

## App reminders

Google/Apple calendar alarms are independently configured by those apps. This
increment disables inherited Google alarms on exported records and provides
separate Common Ground reminders, avoiding an implicit second alarm source.
Users may enable calendar-app alerts themselves; two calendar apps can each alert
for the same single event.

The parent saves a reminder offset (off, at time, 15/30/60 minutes or one day
before), all-day local time, and optional quiet hours, then explicitly enables
notifications on a phone. Choices apply to **new** events and do not silently
reschedule an already queued reminder when its offset is edited. Disabling app
reminders cancels outstanding jobs. Quiet hours are checked at execution in the
event timezone; a reminder deferred beyond event time + 15 minutes is discarded.
A phone must be registered before event creation. Existing-event reminder
backfill/rescheduling is not claimed by this increment.

`expo-notifications` registers a token for the existing Expo project. Server Expo
push calls contain only generic text, an opaque event ID and a route to an
**authorised fresh calendar read**. Foreground and cold-start taps use the same
route, deduplicated within that runtime. Android creates its channel before the
permission request and has no app-added exact-alarm permission. No Apple Reminders
or native calendar-read permission is requested.

A push provider lacks a safe create-reconciliation contract. The worker records
`attention/push_unknown` **before sending**, then records accepted/rejected
outcomes. A crash or lost response is not silently replayed into duplicate alerts;
an uncertain send is visible in connection status. APNs/FCM/Expo acceptance is
not evidence of display/read, and this increment does not track parental RSVP or
notification attention. A normal online sign-out attempts device removal before
ending the session. Offline sign-out, previously accepted OS notifications, Focus,
network loss and OS scheduling remain explicit residual boundaries.

## Development activation and remaining acceptance

The API/delivery Lambdas optionally consume `CALENDAR_SECRET_ARN` and `BASE_URL`.
With no ARN, the existing app/API/delivery continue and new connection routes show
an explicit unavailable state. A configured secret must contain:

- `clientId`, `clientSecret`, root `client_id`/`client_secret`, or Google’s downloaded
  `web.client_id`/`web.client_secret` object: the existing Google web OAuth client, with Calendar
  API enabled and the exact HTTPS callback registered;
- `vaultKey`: immutable base64-encoded 32 random bytes used only for this token
  vault (do not replace it after credentials have been written);
- optional `expoAccessToken` when the existing Expo project uses push security.

Use the existing approved credential secret rather than creating a paid secret
or subscription. Preserve its existing identity credentials. The infrastructure
owner must grant only API/delivery reads of that exact secret and set the two
environment variables; keep that wiring in
`tesserix/aws-foundation/products/co-parenting/development`. The existing delivery Lambda has a 45-second timeout; calendar dispatch is capped
at 20 seconds and defers unstarted effects, preserving time for existing work.
Verify provider egress before activation.
The existing OAuth audience is External / In production. The owned-event scope
and calendar callback are configured; Google marks the sensitive scope unverified
for public use. Android FCM V1 credentials, the native client and restricted
package/certificate/API bindings have been verified. Physical push receipt remains
unverified, and iPhone signing/APNs awaits the owner's Apple Developer team/account
choice. Rebuilt Android and iOS Simulator artifacts and their source/signature
checks are recorded in the deployment evidence.

The owner approved migration 0014 and development deployment on 14 December 2026.
Using verified profile `tesserix-development`, account `737498657979`,
**ap-south-1**, the task initialized the vault key in the existing Google secret,
preserved its Google `web` credentials, deployed tested API/worker artifacts and
applied the reviewed two-IAM/two-Lambda configuration plan. Read-only live schema,
artifact hashes, auth boundary and a subsequent no-change Terraform plan passed.
The owning development module now defaults calendar runtime wiring to enabled.
No production rollout, new paid service, credential rotation or Android emulator
was used. Secret values were not printed, committed or recorded.

Google Calendar API is enabled in `co-parenting-517401`. After the owner’s action-time confirmation, the owned-events scope and exact
calendar callback were saved and read back in the Google console. Both existing
Cognito callbacks were preserved. Google marks this sensitive scope unverified;
public verification remains pending. Users still grant access individually. Native store distribution, physical APNs/FCM delivery
and real Google/Apple event visibility are not established by deployment. The owner separately authorized source commits, pushes and delivery PRs; final
publication/CI evidence is recorded in the deployment report.

Android emulators are prohibited by the owner. iOS simulator checks cover only
supported app flows. Real Google creation/readback, Google displayed by Apple
Calendar while Common Ground is closed, recipient invitation acceptance and real
phone push/background behaviour remain separate release acceptance.

## Android connection clarity and provider acceptance — 15 December 2026

Connection settings now prioritise the current Google status and explicit
Connect action. Apple setup, reminder/privacy choices and connection management
are expandable sections. Disclosure remains visible before consent; generic
titles remain the default. OAuth return dismisses back to the existing connection
screen, retaining the original verified state/code completion owner instead of
asking for another navigation step. Pending export states refresh every five
seconds while the app is active and stop polling when no exports are pending.
The server's existing enabled minute relay remains the delivery clock; this is
not an instantaneous sync guarantee or a new background-mobile dependency.

A synthetic app-created event was independently displayed once in Google
Calendar web on Android while Common Ground was force-stopped. Google branding
was verified and published for the existing development OAuth project. Sensitive
calendar-access verification still requires a demo video. Apple visibility,
second-parent invitations and physical push remain separate acceptance.
See [15 December evidence](../verification/calendar-connection-2026-12-15.md).


## In-app acceptance increment — 15 December 2026 (development deployed)

The current mobile editor uses `invitationMode: app`. The recipient reviews the
ordinary event in Calendar → Invitations, or on its calendar date after a generic
push tap, then accepts/declines inside Common Ground. The creator's own export can
start at save. Recipient export and timed reminders wait for acceptance. Each
parent connects their own Google account; Apple Calendar displays that same
account's event. App mode sends no Google attendee and asks for no recipient email.
Older clients using omitted/`calendar` mode retain the reviewed attendee contract.

The family module owns `GET /api/v1/event-invitations` (latest 50 addressed events)
and `POST /api/v1/events/{eventId}/invitation-decision`. Decisions require the
expected invitation version and stable idempotency key. Scoped command replay,
response and effects commit in one household transaction. Terminal choices cannot
switch. Expiry uses elapsed timed duration or local next-day midnight for all-day
ends, including DST. Both current captured membership generations are rechecked
before reads, decisions and worker disclosure. Removing/rejoining cannot revive
an old invitation. No care/travel authority or restricted family capability is
created. Foreign/self responses are unavailable.

Additive migration `0015_event_invitations.sql` stores captured invitation state,
version and expiry, with application read and decision-column-only grants. Triggered
jobs separate immediate discreet `invite` notices from timed `push` reminders.
The existing worker handles both using its generic payload and uncertain-send
checkpoint. Acceptance queues the recipient's personal export/reminder exactly
once under job uniqueness. First connection includes up to 50 accepted future
invitations; reconnect cannot resurrect existing skipped/done jobs. Preferences
still do not reschedule ordinary historical reminders. Disabling timed reminders
does not disable already opted-in invitation notices; unregistering the device
blocks both at disclosure.

Rollout order is migration/least-privilege verification → delivery worker → API →
Android client. The new mobile UI must not ship against the old API. The owner approved the live migration and development rollout on 15 December 2026. On failure, stop before API/client
activation and roll forward with a new migration; do not remove retained responses
or replay uncertain external effects. No new scheduler/service or paid capability
is needed. [Dated verification](../verification/event-invitations-2026-12-15.md)
records local results and remaining two-person/native/provider acceptance.
