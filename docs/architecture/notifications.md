# In-app notification bell — 12 December 2026

The shared mobile header places Notifications immediately before the account
photo. It reads delivered changes for the authenticated selected workspace using
existing `GET /api/v1/activity`; it never subscribes a phone directly to SNS or
ships AWS credentials in the app.

Delivery remains the existing PostgreSQL transaction/outbox → relay → encrypted
SNS FIFO → SQS FIFO → starter → Standard workflow → idempotent activity projection.
See [durable workflows](durable-workflows.md). The canonical contract is unchanged.
Current events include sent messages, reviewed/applied documents, calendar events,
care requests/decisions, membership changes, invitations and completed files.
Profile edits and unimplemented domains are not silently claimed as supported.

The bell polls the authorised feed while active and refreshes on open/foreground.
The panel shows bounded paginated metadata with readable labels and links to the
owning screen. It does not display bodies, child data or raw entity/actor IDs.
A write can precede its notification because delivery is eventual. The application
must remain usable if notifications or seen-state storage is unavailable.

A dot means at least one fetched item is new on this device. An explicit action
marks only fetched items as seen. SecureStore retains up to 500 recently marked
event IDs under a SHA-256 key of account/workspace; no notification payload or
token is stored in this preference. Seen state is shared by mounted headers via
the query cache, persists across restarts, and is isolated on account/workspace
switch. It is device-local, not a server-wide read receipt. Older IDs outside the
retained set may appear new when revisited. IDs are compared as exact strings;
late delivery of a lower event ID is not incorrectly swallowed by a watermark.

The feed and preference errors have separate recovery. Failed initial/refresh
reads do not fabricate an empty inbox, failed older-page reads retain available
items, and failed marker writes leave items new. Unknown future event kinds get
a safe generic label. Membership is rechecked by the server on every feed page.

This increment is an in-app inbox. It does not register APNs/FCM tokens, request
OS notification permission or deliver lock-screen pushes. Those need a separate
consented device-registration and push-adapter contract; SNS transport alone does
not make them implemented.

Tests and real native/AWS delivery observations are recorded in
[Today verification](../verification/today-overview-2026-12-12.md).
