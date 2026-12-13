# Calendar integration and timed reminders

Initial research/design review: 13 December 2026. The initial proposal below is
retained as research evidence. A same-day [implementation follow-up](calendar-delivery.md)
now implements the creation/export/invitation/reminder path locally, using the
Google **primary calendar** and `calendar.events.owned` instead of app-created
calendar provisioning. The owner additionally authorised explicit reviewed parent
group invitations. Real provider/device acceptance remains unverified; see
[implementation evidence](../verification/2026-12-13-calendar-delivery.md).

The owner confirmed: events must be visible in Google Calendar and Apple Calendar
without duplicates, including while Common Ground is closed. Android emulators
must not run; use iOS simulator checks and report remaining platform/device gaps.

## Recommended user outcome

Use one Google-backed calendar per connected parent, displayed by both Google
Calendar and Apple Calendar. Common Ground remains the authority for shared
family events. Its server exports each authorised event once to the parent's
Google calendar. Apple Calendar displays that same Google calendar through the
phone's Google account integration. No second iCloud event is created.

After one-time connection and phone setup, creating an event in Common Ground
queues its export automatically. The server continues while Common Ground is
closed. Google/Apple Calendar can display the saved event independently of Common
Ground. Propagation depends on Google, the phone's calendar refresh and network;
an offline calendar app can show only what it previously downloaded.

This requires the parent to connect Google Calendar explicitly, and on iOS add
that Google account in system Calendar settings, enable calendar sync, and show
the Common Ground calendar. Our app cannot silently configure Apple's account
settings. Google documents this supported setup [here][google-apple].

Each parent connects their own account. Do not add the other parent as an
attendee, share a provider calendar, or generate invitation emails automatically.
Seeing a family event in Common Ground does not authorise access to someone
else's personal calendar. Two parents may each have a personal projection of the
same authorised family event; that differs from duplicating it within one account.

## What exists in this repository

| Boundary | Observed source | Missing for this outcome |
| --- | --- | --- |
| Event entry | [EventScreen](../../apps/mobile/src/features/calendar/EventScreen.tsx) → preview/save with stable command identity | Connection settings, export status and reminder preferences |
| Authorised HTTP | [Canonical OpenAPI](../../api/openapi.yaml), `GET/POST /api/v1/events`, `POST /api/v1/event-checks` | Connection, export and reminder contracts; ordinary event update/cancel routes |
| Authoritative commit | [Calendar domain](../../services/api/internal/family/events.go), [PostgreSQL adapter](../../services/api/internal/family/postgres_calendar.go) | Scoped destination mappings and reminder state |
| Durable delivery | [Existing outbox/workflows](durable-workflows.md) → idempotent workspace activity | Google adapter, separate destination checkpoints, due-time notification delivery |
| In-app bell | [Notification design](notifications.md); active/foreground activity reads | OS notifications, device tokens, notification permission and delivery receipts |
| Today | [Today design](today-overview.md) displays saved upcoming events, including kind `Reminder` | A Reminder event is currently a record, not a scheduled phone alarm |
| Google sign-in | [Identity design](google-mobile-auth.md): Cognito federation, `openid email profile` | Calendar OAuth consent and a server-held Google refresh token |
| Native SDK | [Mobile package](../../apps/mobile/package.json): Expo `~57.0.34` | Neither `expo-calendar` nor `expo-notifications` is installed |

Source inspection establishes these boundaries, not a fresh live deployment
check. Some historical atlas cards still describe older local-only states.
Current contracts and dated delivery evidence take precedence.

## Options and limits

| Approach | Common Ground closed | Fit |
| --- | --- | --- |
| Server → Google Calendar; Apple Calendar displays Google | Server can create events; phone refresh is independent | Recommended for the confirmed requirement; one provider event |
| iOS EventKit → selected iCloud calendar | Previously saved events remain visible; new writes need iOS execution | Optional future Apple-only journey; not the recommended Google export path |
| Server → iCloud account | Potential independent delivery, subject to supported integration/auth capability | Separate feasibility work; unnecessary for the confirmed outcome |
| Private subscribed ICS feed | Calendar apps fetch independently on their refresh schedule | Read-only alternative with stale/revocation/URL-retention concerns; unsuitable as the main timely-reminder mechanism |
| Present the native Add Event form | Only after a per-event user interaction | Manual export, so does not satisfy automatic export |

Apple Calendar is a client, not synonymous with iCloud storage. Google Calendar
on Android also does not provide an EventKit bridge into iCloud. Android supports
the recommended Google server path without native calendar permission.

Apple's [EventKit guidance][apple-eventkit] distinguishes per-event editor,
write-only and full-access permission. Write-only cannot supply the read/reconcile
contract needed for managed updates and duplicate recovery. Full access is broad
and needs a justified, explicit permission journey. A successful device save is
not acknowledgement of upload to iCloud. iOS background execution is discretionary;
[Expo Background Task][expo-background] cannot guarantee a new EventKit write
while the app is terminated and is unavailable on iOS simulators.

Do not assume Apple has no third-party account authorisation. Apple now documents
[supported third-party iCloud access][apple-third-party] as well as
[app-specific passwords][apple-passwords]. Those support pages do not establish
a publicly available integration/registration path for Common Ground. Neither
Sign in with Apple nor CloudKit is evidence of permission to write Calendar.
Do not collect an Apple password or promise server iCloud delivery from this
review. Apple sign-in remaining deferred does not prevent displaying Google
events in Apple Calendar.

## Proposed connection and save journey

1. Parent opens Calendar connections, sees the data/destination disclosure and
   connects Google Calendar separately from signing in. Bind the OAuth attempt
   to the authenticated account, exact callback, state and PKCE where applicable.
   Show the Google account selected; never link accounts by matching email alone.
2. Prefer an app-created secondary calendar named Common Ground using
   `calendar.app.created`. Google's [scope catalogue][google-scopes] and
   [calendar creation method][google-calendars] support this narrower scope.
   Writing into an existing primary calendar would require a different reviewed
   scope. Verify endpoint coverage and consent/verification requirements before
   release; existing identity consent is insufficient.
3. Use Google's [offline-access flow][google-oauth] so the backend can continue
   after the phone closes. Protect refresh tokens with managed encryption and
   narrow access; never place client secrets or refresh tokens in mobile config,
   logs, queue messages or redirect URLs. Persist single-use OAuth state with a
   short expiry; bound refresh concurrency and handle revoked grants.
4. iOS setup explains adding the same Google account to Apple Calendar and
   selecting the exported calendar. Provide a connection test/readback and
   recovery guidance if the calendar is hidden. Do not report Apple visibility
   merely because Google accepted a write.
5. Parent chooses automatic export for new authorised events and their reminder
   preferences. Existing-event backfill must be an explicit bounded choice; do
   not silently copy all historical family content into a new provider.
6. A save commits the domain event, command result and delivery intent atomically.
   Return “Saved in Common Ground; calendar sync pending.” Provider outages must
   not destroy the event or turn a committed save into an invitation to create it
   again. Retrying the save uses the original command key and payload.
7. Worker rechecks current account/family authority, contact restrictions, enabled
   destination and consent before disclosure. Google accepts the event; persist
   the returned provider identity and destination acknowledgement. Show “Added
   to Google Calendar”; Apple display remains subject to account setup/refresh.
8. On notification tap, launch the owning screen and fetch through current app
   authorisation. Sign-out/account change must not open another parent's cached
   event. Disconnect stops pending exports; it does not certify erasure of copies
   already in Google, Apple, notifications or backups.

```mermaid
flowchart TD
  A[Parent saves authorised event] --> B[Calendar transaction]
  B --> C[(Event, original result and outbox reference)]
  C --> D[Existing durable delivery, extended with scoped effects]
  D --> E[Google adapter: one mapped provider event]
  E --> F[Google Calendar app]
  E --> G[Apple Calendar with Google account enabled]
  D --> H[Separate due reminder and device delivery]
  H --> I[Common Ground OS notification]
  I --> J[Open app and authorise fresh event read]
```

Keep this in the existing modular Go API/delivery structure. Do not create a
new microservice, scheduler fleet or paid development provider. The current
worker role cannot read family event content; add only an explicitly authorised
minimal export projection and token capability, not broad family-table access.
Existing activity confirmation must not falsely confirm calendar or push delivery;
each effect needs its own durable checkpoint and bounded retry budget.

## Event mapping and duplicate prevention

- Map `(connection generation, family membership generation, app event ID)` to
  provider calendar/event ID and exported revision. Reconnect and multiple phones
  must reconcile the same destination rather than create another copy. Calendar
  provisioning itself needs reconciliation after a lost create response.
- Use a stable valid Google event ID per destination, complying with Google's
  [base32hex constraints][google-events]. On timeout after possible acceptance,
  look up that ID before retrying; on conflict compare the owned mapping. Never
  generate a fresh ID merely because a provider response was lost.
- Serialize or version-check changes per event/destination. A delayed old update
  must not overwrite a newer one or recreate a cancelled event. Distinguish
  pending, acknowledged, retryable failure, reconnect required and unknown outcome.
- Current `endDate` is inclusive; Google all-day `end.date` is exclusive. For
  example, travel 20–22 December exports start 20 December, end 23 December.
  Use local-date arithmetic in the event timezone across DST, not UTC plus 24h.
- Current timed events have a start time but no end time/duration. Add an explicit
  end/duration contract and visible editable default before timed export. Do not
  silently invent an hour-long appointment. All-day reminders need a chosen local
  reminder time, not an accidental UTC midnight alarm.
- Export the minimum fields disclosed to the parent. Proposed default: generic
  title, date/time and an app link; detailed titles/location require clear choice.
  Do not automatically export child identifiers, health notes, itinerary,
  parenting documents, consent evidence or private messages. A calendar already
  shared outside the app can disclose its contents to those recipients.
- Initial sync direction is app → provider. Provider edits/deletion must not
  alter care, consent or family events. Do not silently overwrite user edits;
  choose and communicate a reconciliation policy before managed update release.
  Future inbound Google sync needs incremental tokens, `410` recovery, expiring
  watch renewal and verified channel binding. Google's [change webhooks][google-push]
  are server signals, not reminder pushes to phones.
- Ordinary event edit/cancel and recurrence are not currently public commands.
  Implement their authoritative contract before claiming complete lifecycle sync.
  Generated handovers remain care projections; only reviewed rules/agreed swaps
  can change care. Exporting them later needs stable occurrence identities and a
  bounded horizon tied to applied plan/override versions.

## Reminders and automatic scheduling

Google event alarms and Common Ground notifications are independent. Google's
[reminder API][google-reminders] can set a bounded reminder override; a Google
alarm does not create a Common Ground notification. Apple and Google may both
alert for the same event when both apps' alerts are enabled. Explain this and
offer independent app/provider reminder preferences; one event does not guarantee
one alert across separately configured apps.

Use `expo-notifications` for the app's OS notifications, not Apple Reminders task
access. Request notification permission at use; configure Android channels before
its permission flow. Avoid exact-alarm permission unless an approved requirement
needs it. Native configuration/dependencies require a rebuilt development binary.
The existing SNS FIFO topic is application transport, not an APNs/FCM setup.
Choose and verify a push adapter using existing authorised resources.

Due reminders need account/device registration, encrypted token storage,
per-parent offsets/preferences, event revision, timezone-aware due instant,
cancel/reschedule rules and an expiry after which a late reminder is discarded.
Keep push text generic and reauthorise detail on open. A server due worker can
send when the app is closed, including for an event created by the other parent;
local-only scheduling cannot cover events the phone has never fetched. Reuse the
existing durable due-work capability, with scoped authority checks at execution.
APNs/FCM acceptance is not proof the person saw an alert: notification settings,
Focus, offline devices and OS restrictions affect delivery. Sign-out unregisters
the device binding and cancels app-owned local reminders where possible; already
delivered OS notifications are an explicit residual disclosure boundary.

Use local scheduling only with an explicit reconciliation and deduplication
contract; sending local and remote alerts for the same due event creates another
duplicate path. A locally scheduled alarm can fire while the app is closed, but
changes from another phone cannot reliably cancel it until this phone receives
and processes the change. Neither channel guarantees exact-time delivery.

Interpret automatic scheduling initially as exporting the parent's saved event
and scheduling its chosen reminder. Finding free slots requires separate,
optional [Google free/busy scope][google-freebusy] and availability rules. Suggest
slots for review; never automatically move care, agree a swap, infer travel
consent or commit an assistant's proposal. Recurrence and school-email auto-add
remain separately defined work, not implied by enabling calendar export.

## Delivery sequence and acceptance

1. Define OpenAPI/source contracts for connection/status/disconnect, explicit
   timed-event duration and reminder choices. Generate consumers when implemented;
   do not add speculative routes to OpenAPI in this research change. Decide
   token/mapping/replay retention, export disclosure, reconnect and external-edit
   policy. Use existing AU/privacy release gates for real family data.
2. TDD the Google OAuth and one-event export slice: isolated PostgreSQL effect +
   outbox atomicity, provider test server, scoped mappings and destination status.
   Prove missing/foreign/revoked authority, lost responses, concurrent replay,
   crash after provider acceptance, expired tokens and `429` bounded retry.
3. Implement authoritative edit/cancel before promising ongoing managed sync;
   test stale updates/cancellation, all-day inclusive conversion, DST gaps/folds,
   timezone changes and current permission revocation while work is queued.
4. Add timed Common Ground reminders/device registration, denied-permission
   recovery, expired-token cleanup, sign-out/account switching, duplicate/late
   delivery handling and notification tap reauthorisation.
5. Use a synthetic calendar and the iOS simulator for supported foreground flows.
   Force-close Common Ground, create an authorised event through a second client,
   then verify one Google provider record and the same event in Apple Calendar.
   Verify a due Common Ground notification independently. Record actual latency,
   OS/build/account setup and provider/device readbacks; mocks are insufficient.
6. **Do not run an Android emulator.** Run Android static/build/component checks
   when implementing. Record Android runtime as unverified unless a permitted
   physical device is used. Expo SDK 57 labels calendar APIs device-only, and
   iOS background-task testing requires a physical device. Simulator results
   cannot establish real iCloud propagation, all push credential paths, background
   scheduling, device lock/reboot, or Android notification behaviour.

Research validation and remaining gaps are recorded in
[the dated review](../verification/2026-12-13-calendar-integration-review.md).

## Official sources checked on 13 December 2026

- [Google events in Apple Calendar][google-apple]
- [Google Calendar scopes][google-scopes], [secondary calendar creation][google-calendars]
- [Google server OAuth/offline access][google-oauth]
- [Google event creation][google-create], [event fields and ID/end/reminder rules][google-events]
- [Google reminders][google-reminders], [incremental sync][google-sync], [change webhooks][google-push]
- [Google free/busy authorisation][google-freebusy]
- [Apple EventKit access levels][apple-eventkit]
- [Apple supported third-party iCloud authorisation][apple-third-party], [app-specific passwords][apple-passwords]
- Expo SDK 57: [Calendar][expo-calendar], [Notifications][expo-notifications], [Background Task][expo-background]

[google-apple]: https://support.google.com/calendar/answer/99358?hl=en&co=GENIE.Platform%3DiOS
[google-scopes]: https://developers.google.com/workspace/calendar/api/auth
[google-calendars]: https://developers.google.com/workspace/calendar/api/v3/reference/calendars/insert
[google-oauth]: https://developers.google.com/identity/protocols/oauth2/web-server#offline
[google-create]: https://developers.google.com/workspace/calendar/api/guides/create-events
[google-events]: https://developers.google.com/workspace/calendar/api/v3/reference/events
[google-reminders]: https://developers.google.com/workspace/calendar/api/concepts/reminders
[google-sync]: https://developers.google.com/workspace/calendar/api/guides/sync
[google-push]: https://developers.google.com/workspace/calendar/api/guides/push
[google-freebusy]: https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query
[apple-eventkit]: https://developer.apple.com/documentation/eventkit/accessing-calendar-using-eventkit-and-eventkitui
[apple-third-party]: https://support.apple.com/en-au/121539
[apple-passwords]: https://support.apple.com/en-au/102654
[expo-calendar]: https://docs.expo.dev/versions/v57.0.0/sdk/calendar/
[expo-notifications]: https://docs.expo.dev/versions/v57.0.0/sdk/notifications/
[expo-background]: https://docs.expo.dev/versions/v57.0.0/sdk/background-task/
