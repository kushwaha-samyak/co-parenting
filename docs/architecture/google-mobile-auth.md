# Google mobile identity and profile photos

Design and implementation: 11 December 2026. Complements atlas domains 03 (identity), 12 (contracts), and 13 (delivery). Apple remains deferred at the user's request; its icon has been removed. Google is the only visible and supported sign-in provider.

The native app uses the dedicated public Cognito mobile client `1j9v5gp3c2s1lurvgodf25quu9`, authorization code flow with PKCE, and callback `commonground://auth`. It requests `openid email profile` and explicitly selects Google. Google OAuth project `co-parenting-517401` uses its existing web client to federate into the development Cognito domain. Native apps do not receive a Google client secret. Continuing with Google signs in an existing identity or registers a new private workspace through the existing verified-Google pre-signup policy. Password signup is rejected; accounts are not linked merely because addresses match.

Google Cloud branding contains the existing public development `/about` and `/privacy` links and `tesserix.app` domain. The console showed **In production** after the owner approved publication. This publishes the OAuth consent configuration; it does not promote the API or mobile app to production. The current gcloud default project is unrelated and must never be used for this app implicitly.

Cognito verifies Google identity. The API verifies Cognito token issuer, signature, client, use, expiry, and verified userInfo subject/email before resolving the current database user and membership. Only trusted userInfo supplies the display name and Google picture. Client actor headers and submitted ownership fields never supply authority. Documentation keeps its separate two-developer restriction.

Credentials stay in Expo SecureStore. Refresh is single-flight and starts before access-token expiry, on active use and on return to foreground. Rotated credentials are saved before use. A 401 refreshes and retries once; a 403 preserves the valid session. Network/time-out refresh failures preserve credentials for retry. `invalid_grant` or a repeated access-token rejection requires sign-in. Sign-out clears local credentials and attempts remote revocation. Generations prevent late refresh or response completion from restoring or replaying another account's session. Refresh tokens rotate with 60 seconds of retry grace, and expire at most 3650 days after the original sign-in; rotation does not extend that absolute expiry. Revocation, provider policy, expiry, or loss of secure storage can require earlier sign-in.

`GET /api/v1/profile` and `PUT /api/v1/profile` are private account operations, independent of the selected group. The server derives the user from the authenticated principal. New profiles default to the validated Google image when available. Users can choose Google, an upload, or no photo. Custom photos do not change the Google account. Photos are intentionally visible only in the account's own profile in this release, with no new group-wide disclosure.

The mobile system image picker permits cancellation without mutation and resizes a selection to 512 pixels wide before uploading JPEG. Upload input is bounded to 512 KiB and 2048 pixels per side on the API. The server decodes JPEG/PNG and re-encodes JPEG, stripping metadata and rejecting disguised files, unsupported formats and excessive dimensions. It never fetches a user-supplied remote URL. Google images require HTTPS on a Googleusercontent subdomain, without credentials or custom ports. The server returns inline custom JPEG only through the authenticated private profile endpoint, with no public storage object or URL.

Migration `0006_profile_photos.sql` adds `identity.profile_photos`, keyed by the verified user with a foreign key and source/data size constraints. The runtime may read/insert and change photo columns, but cannot transfer ownership, delete rows, or perform DDL. Photo choice is loaded from PostgreSQL on subsequent sessions/devices. This forward migration does not modify existing records. Recovery is roll-forward; there is no automated down migration or live drop. Native photo modules require a fresh native binary, not an OTA-only update.

Development acceptance and actual commands are tracked in [the verification record](../verification/google-mobile-2026-12-11.md). Implementation and local test success do not by themselves prove real-provider login or live migration acceptance.

## Account controls on signed-in screens

> Superseded on 15 December 2026 by the ["…" account menu](today-overview.md#account-menu--15-december-2026); kept as the original record.

The shared safe-area header has a top-right profile icon. Tapping it opens a dismissible account dropdown with the server-verified email and active workspace, links to Your profile and Workspaces and files, and Sign out. The account controls no longer sit above the safe area or consume the home screen. Help and Quick exit remain visible in the header. The local unauthenticated prototype has no account menu.

The menu reuses the verified session context and existing sign-out/cache-clear operation. Profile details and photo editing still use the existing authenticated `/api/v1/profile` contract; this presentation change adds no API or persistence behavior. Today uses a short introduction before care and messaging. Component tests cover disclosure, dismissal, navigation and sign out. Native acceptance is recorded in [the home header verification](../verification/home-header-2026-12-11.md).

## Connecting two parents for messaging

Each parent signs in separately. Messages shows the verified sending email and the active workspace’s other members, without synthetic actor switching. An account alone sees Connect your co-parent, leading to the existing invitation/acceptance flow in Workspaces and files. Both accounts must select the same shared workspace. The connection can be refreshed after acceptance; the conversation supports pull-to-refresh. All current workspace members can read the record, so every other member is disclosed rather than claiming private one-to-one delivery. Sender authority and membership remain server-derived; no message or invitation API schema changes were made. [Verification and the deferred two-account acceptance checklist](../verification/co-parent-connection-2026-12-11.md) distinguish component checks from real-account testing.

## Header profile photo

The shared account-menu button displays the current account’s saved photo from `GET /api/v1/profile`. It uses the same account-scoped query and cache update as Your profile, so Google/upload/removal changes propagate immediately. The photo remains visible only to the signed-in account, with no group-wide disclosure. Missing/loading/failed images use the existing person icon without blocking the menu. Account changes use separate query keys and reset the image view to prevent a previous account’s photo appearing while the next loads. The API and persisted photo format are unchanged.

## E01-01 and profile navigation — 12 December 2026

Session restoration waits for serialized secure storage and rechecks account generation. Failed deletion or a still-readable credential blocks restoration; the sign-out gate offers an explicit local-removal retry and never invents confirmed remote revocation. Removal requires delete followed by absent-value read-back in the same persistence operation. Signup never links accounts by matching email; pre-created developer accounts require their pinned Google subject. Profile uses a compact, accessible 44-point back icon beside the title. [Session evidence](../verification/session-recovery-2026-12-12.md) and [native navigation evidence](../verification/profile-navigation-2026-12-12.md) distinguish exact artifacts and remaining acceptance.

## Editable name and stable account identity — deployed 12 December 2026

The deployed development API adds authenticated `PATCH /api/v1/profile` with a name-only body, and a read-only `userId` on profile responses. The ID is the existing Cognito-issued unique subject persisted as `identity.users.id`; signup creates it automatically. Name edits, verified email changes and later logins retain that key. A display name is not unique and supplies no authorization. The server derives the target user solely from the verified principal and rejects submitted identity fields.

Migration `0010_profile_display_name.sql` adds a nullable preferred profile name with bounded length/control-character constraints and column-only runtime update permission for preferred_name. Existing users retain their provider name until they choose a custom name. Provider refresh, photo edits and workspace switching do not overwrite the custom name. The shared iOS/Android profile exposes Edit name, save/cancel, preserved input on failure and the read-only user ID. Names remain private profile data in this increment. No new customer-number scheme or email-based identity linking is introduced. Migration 0010 was applied under named owner approval; all eleven migration checksums and narrow runtime permissions were verified in AWS development. Both native platforms passed save with the keyboard open, cold reopen and real Google re-login while retaining their user IDs. Original visible names were restored. See [release evidence](../verification/profile-name-aws-2026-12-12.md) for exact source and remaining MVP gaps.

The same released increment bounds in-process API admission to two active requests and at most 16 waiting per device. Existing deadlines and AbortSignal cancel queued work; captured account/workspace checks run again before dispatch. It does not persist commands or add an offline queue. This addresses the observed development Lambda concurrency throttling without changing cloud concurrency or the database connection budget. The profile journey passed separately on iOS and Android; complete native file-sharing acceptance is recorded separately.

Migration 0010 uses `preferred_name` as the private user-selected profile preference. The separate parent-directory increment's 0009 owns Google-refreshed `display_name`; it remains untouched by this editor. A provider/directory refresh cannot overwrite the preference, and a custom private profile name is not silently disclosed through the directory. A SQL regression overwrites the separate provider-name column and verifies the chosen profile name and immutable user ID survive.

## Privacy hardening — 13 December 2026

New SecureStore session writes explicitly use device-only, when-unlocked iOS accessibility. Both profile renderers use the shared `PrivateImage` no-cache policy. Transport rechecks scope after JSON decoding and replaces native network/parser error details with fixed retry messages. These are local source changes; native upgrades, old caches and runtime acceptance remain separate. See [privacy boundaries](privacy-security.md).

## Required setup and policy acknowledgement — 13 December 2026

After verified Google sign-in, the shared `HostedGate` mounts an account/workspace
keyed setup gate before normal routing. Separate server queries load current
policy content/own receipt and own declarations. Explicit privacy/terms choices,
residence country/state and a separate care declaration are required; no GPS or
address permission is added. Existing accounts and newly selected workspaces
complete missing setup. A mandatory gate at the navigator also covers deep links.
Unavailable checks do not render app content, and policy/location review remains
available from Account settings after completion. Help, Quick exit, workspace
recovery and sign-out remain available during incomplete setup.

The existing client supplies verified credentials, scope checks, bounded admission,
cancellation and safe errors. Stable in-memory commands freeze reviewed choices
after an unknown outcome; explicit retry uses the same key/body. GET readback
controls progression/restart recovery. No sensitive local persistence or offline
queue is added. Public `/privacy` and `/terms` render the same immutable server
notice content accepted at `/api/v1/profile/policy-acceptance`. Existing immutable
receipts persist account/version/content fingerprint/time; no schema migration.
See [the API spec](../specs/governance-declarations-v1.md) and
[build/release evidence](../verification/mobile-onboarding-2026-12-13.md).
No simulator/emulator acceptance is claimed; the owner explicitly deferred it.


## Shared roster names — 13 December 2026 increment

The current-member roster projects the verified provider's existing directory
name through optional User.name. It never exposes the private preferred profile
name, residence or photo. Members and shared sender/recipient labels use that
authorised name; missing names are unavailable or fall back to an already
authorised email, never a raw account ID. Generic removal confirms the reviewed
name/email/workspace and keeps the original ID as its target. Restricted families
retain the no-removal and no-child/care-authority boundary.
[Verification](../verification/2026-12-13-member-names.md) distinguishes source/SQL
acceptance from native runtime and qualified real-data review.

## Focused family setup and invitation flow — 13 December 2026

Family & workspaces now prioritises active context, incoming invitations with
explicit refresh, and Create a family. Workspace/staff options are secondary.
Feature-owned creation and invitation steps preserve exact command recovery;
server-confirmed creation/acceptance exposes Continue, then a reviewed context
switch. This changes no verified identity or server authorization. The
[dated #25 evidence](../verification/2026-12-13-issue-25-simple-family-ux.md)
records automated checks and the owner's explicit deferral of on-device testing.


## Setup navigation revalidation — 14 December 2026

The setup gate uses verified declaration/policy query results and account/workspace
keys. Initial missing data shows a check in progress; background revalidation
keeps the routed subtree mounted while existing complete data is available.
A failed read still blocks the subtree with recovery actions. This prevents
opening the location/policy review from repeatedly destroying its own navigation
stack when it mounts another observer. Location rows display current selections
and missing-field guidance; separate residence and care declarations, explicit
policy choices and stable retry commands remain unchanged. See the
[dated native evidence](../verification/mobile-simplification-2026-12-14.md#authenticated-victoria-testing-and-setup-recovery).


## Account pages and tap recovery — 15 December 2026

Signed-in account sheets use compact shared safety controls, dismiss the form
keyboard before opening and retain action taps in the sheet scroll view. Profile
edits have explicit pending/confirmed/error feedback; photo choices and technical
IDs are optional disclosures. Location review uses the ordinary signed-in Screen
and optional accepted-policy reader, while initial mandatory setup retains its
full explicit consent gate. The gallery preserves only current-scope previous
results during sorting/refiltering and remounts its library on identity/workspace
changes. See [dated page review](../verification/profile-pages-2026-12-15.md).
