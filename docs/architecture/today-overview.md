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
