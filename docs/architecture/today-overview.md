# Today: authenticated workspace overview — 12 December 2026

The home screen is a live overview of the signed-in account's selected workspace.
It uses existing authorised APIs and persisted records. No dashboard fixture,
message-unread inference, sample care arrangement or fake notification is shipped.
The development environment remains authenticated; local auth-off is not the
acceptance target for this journey.

## Screen and ownership

`apps/mobile/src/app/(tabs)/index.tsx` delegates to the feature-owned
`TodayScreen`. Shared Screen/Button, existing TodayCare and the calendar date/time
helpers retain their responsibilities. The pure `overview.ts` selects/deduplicates
upcoming records and reviewable attention; it does not create domain authority.

| Section | Source and rule |
| --- | --- |
| Date and workspace | Verified AccountContext; reviewed-plan timezone when available, device timezone otherwise. Never infer a reviewed plan. |
| Needs your attention | Account-scoped pending/unexpired invitations and care requests addressed to the exact verified user. Requests cover the next 14 days and are fetched only for two current members; workspace membership is not itself new product consent. |
| Coming up | Existing monthly event reads for the current/14-day horizon months, merged by record ID; first three remaining/ongoing events within 14 days. Includes real Reminder records. |
| Care at a glance | Reviewed library plus current care projection. Document IDs must match. Hosted labels use authorised membership/owner mapping, not prototype names. |
| Build your routine | When no plan is applied, explain review/apply and connect a co-parent through the existing invitation journey. No inferred care or handovers. |
| Quick actions | Existing message, calendar, document and workspace journeys; no unsupported AI or school actions. |

GET sources: `/api/v1/documents`, `/care-calendar`, `/events`, `/swaps`,
`/invitations`, and `/groups/{id}/members`, all under `/api/v1` as applicable.
The existing API client attaches the current access token/workspace and rejects
obsolete account responses. Domain writers and canonical OpenAPI are unchanged.
This is in-app attention; it does not introduce push scheduling or read tracking.

## Dates, refresh and failure

Event time is interpreted in the event's saved timezone. All-day events remain
visible on their day; ongoing multi-day records remain visible after their start;
finished single-day timed events disappear. The horizon crosses month/year
boundaries, deduplicates overlapping month results and keeps the first three in
stable date/time/ID order. A date-only event is never guessed to be a UTC instant.

Queries are scoped to account/workspace and the screen remounts on scope change,
hiding previous data immediately. Existing mutation-prefix invalidation still
refreshes the overview. Navigation focus, foreground handling, periodic event/
attention refresh and pull-to-refresh reconcile server state. No sensitive cache
or pending-write persistence is added by this read overview.

Sections distinguish pending, empty and unavailable. A failed source never becomes
an empty success. Available invitations survive a care-request outage. Membership
failure does not invent a co-parent or allow a synthetic parent in hosted mode.
Care mismatch suppresses the stale projection. Help and Quick exit remain fixed
above the scrollable content; quick actions and enlarged text can scroll without
hiding controls behind the tab bar.

## Acceptance

Behavior/component tests cover first login, actual reminders/invitations, exact
recipient filtering, partial outage/retry, scoped switching, missing identity,
expired invitations, timezone/year boundaries, ongoing events and hosted care
labels. Native/runtime evidence and commands belong in the dated
[verification record](../verification/today-overview-2026-12-12.md).

## Prototype-led simplification — 14 December 2026

The current local change follows the retained prototype's compact navigation and
quick-action hierarchy. Today places everyday actions before status cards and
shows a direct family-setup entry only for an unconnected signed-in adult. Empty
attention state is one line; outages and pending decisions remain explicit.
Family opens a tools hub; family connection/invitation management remains owned
by `/groups`. Personal files, shared family files and parenting documents keep
separate destinations and existing server authorisation.

The welcome screen now uses a visible Google action label and a shorter hero.
The care calendar uses compact date cells, with text labels, shape markers and
accessible day descriptions for overnight parents. Hosted care and event forms
resolve parent labels from the authorised roster using the existing care-slot
projection; demo names remain confined to synthetic local mode. Calendar
settings are near the top; event review describes connection-dependent export
and reminders instead of claiming push is disconnected.

These are presentation/navigation changes. They add no feature entitlement,
consent, shared access, calendar authority or provider delivery guarantee. See
[dated verification](../verification/mobile-simplification-2026-12-14.md) for the
exact commands, emulator scope and remaining Google sign-in acceptance gap.

The 14 December refinement compacts Calendar into two toolbar rows and places
labelled Help/Exit controls beside each page title. Authenticated profile and
notifications remain in the brand row. This preserves safety callbacks and
minimum touch targets while removing the separate full-width safety-button row.

## Prototype home alignment — 15 December 2026

Today now follows the retained prototype's home order and compact cards, limited
to MVP 1 (issue #40): current care or a plan prompt, quick actions, attention,
then the next three events. This supersedes the four-action layout above.

- Six everyday actions lead to delivered journeys: message, event, swap, care
  calendar, parenting plan and family. **More actions** adds files, invitations
  and calendar settings for signed-in adults only, plus support.
- The attention card is hidden only after every source succeeds with no items.
  Loading and failed sources stay visible.
- Event rows open their own day in Calendar, replacing a day chosen there
  earlier. A timezone is shown when it differs from the family timezone.
- `SafetyActions` uses the prototype's labelled help button and round Quick exit
  wherever it is shown. Signed-in adults still reach it from the profile menu.

Conversation analysis, voice, school email, Moments, insights and progress belong
to later releases and are not shown. Threads and server read state are not
delivered (#32); see the account menu section below for device-only unread messages. See
[dated verification](../verification/today-mockup-alignment-2026-12-15.md).

## "Clear blue" restyle — 15 December 2026

Today's look and section order now follow the owner-selected "Clear blue" mockup.
This supersedes the order and six visible actions in the section above; data
sources, authorisation and failure rules are unchanged.

- Order: care card, attention, quick actions, next three events. The care card
  leads with the next handover. It is blue when the child is with the viewer and
  coral otherwise; the text always says who has care, so colour is never the only
  signal. With no remaining handover in the month, none is implied.
- Message, Event and Swap stay visible; **More actions** holds the rest.
- "You're all caught up" appears only after every attention source succeeds empty.
- `Icon` keeps Android symbols inside their box at enlarged system text sizes.
- The app keeps its original system font; a trial bundled font was removed.

See [dated verification](../verification/today-clear-blue-2026-12-15.md).

## Week plan, themes and profile settings — 15 December 2026

- **This week's plan** shows Monday to Sunday and lists each parent's days, from
  the applied plan's overnight parent only. A week crossing months reads both.
  Missing, failed or replaced-plan days stay unassigned. No totals are shown, so
  parents are not compared.
- "Mum" and "Dad" are the adult's own choice (`/parent-titles`), never inferred.
  Until chosen, or when both match, it uses "Your days" and the co-parent's name.
- **Profile settings** (`/settings`) holds account details, Parenting approach,
  Mum and Dad, and App theme. Parenting documents moved here from My family.
- **Parenting approach** is Co-parenting or Parallel parenting, then Parenting
  plan, Parenting orders and Mediation result (`/documents?kind=`). It changes no
  care, message or access rule.
- Approach and names are stored per account, and theme per device, in
  SecureStore. They are not sent to the server and remain after sign-out.
- Uploads use the existing private file flow and need a signed-in account. The
  type is a visible name prefix ("Parenting orders - …"), so renaming a file
  removes it from that list. A stored type would need an API and database change.
- Themes (`src/ui/theme.tsx`) recolour the app through CSS variables. Safety
  colours, the welcome screen and the Quick exit cover are not themed.

See [dated verification](../verification/profile-settings-week-plan-2026-12-15.md).

## Account menu — 15 December 2026

- A "…" button replaces the header's photo button. It opens a menu headed by the
  adult's saved profile name and photo, or the verified email when no name is
  available.
- It offers **Account settings** (`/settings`, formerly Profile settings),
  **Contact us** (`/contact`), **About** (`/about`), **Help & support**
  (`/support`), Sign out, then Quick exit at the bottom.
- Page headers no longer show Help and Quick exit, including in the local preview.
  Emergency help is in Support, from its tab or the menu. Setup screens keep their
  direct controls.
- Location and policies moved into Account settings. Family and files are reached
  from the Co-parenting tab, renamed from My family. Today's **More actions** no
  longer repeats settings, support or that tab.
- Without an applied plan, Today shows no "Whose week is it?" prompt. The week card
  says where to add a plan. The care card still appears once a plan is applied.
- Contact us opens the adult's own email app; the app sends nothing itself.
- About shows the app version. Privacy and Terms links appear only in hosted
  builds, because the local API does not serve them.
- The auth-off preview shows the same menu as "Local preview", with no Sign out.

- Unread co-parent messages now lead Today's attention items, then invitations and
  care requests with the latest request's sender and day. "You're all caught up"
  shows only when all of these, including messages, loaded and are empty.
- "Read" means Messages was opened on this device. The time is kept in SecureStore
  per account and family (`features/messages/readMarker.ts`), never sent to the
  server or shown to the co-parent. Another device can still show it as new.
  Today shows the sender, subject and time, not the message text.
- Messages shows unread ones above the composer before marking them read. If read
  status is unavailable, the latest message is shown without being called new.

See [dated verification](../verification/account-menu-2026-12-15.md).
