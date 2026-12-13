# Privacy and security boundaries

Source review and local hardening: 13 December 2026. This document records the
implemented controls and remaining acceptance gaps; it is not a production
security certification. See the [dated review](../verification/privacy-security-2026-12-13.md)
for observed checks and the [business rules](../business-rules.md) for product authority.

The [Australian governance reference](../governance/australia/README.md) adds the
13 December federal/all-state research and planned jurisdiction/authority,
privacy/records and operating controls. Its review gates complement the current
implementation gaps below; the proposed controls are not deployed by that
documentation increment.

## Assets and trust boundaries

Messages, child/family information, care plans, health/wellbeing content, file
bytes/metadata, names/emails, credentials and signed URLs are sensitive. Threats
include unauthenticated requests, another authenticated account or former member,
provider/imported content, dependency diagnostics, log readers and lost/shared
devices. Network location, a previous login, UI state or AI output never grants
continuing authority. Each read, command, worker and disclosure must use its
current authorized scope. Generic workspaces are not an approved substitute for
protected-contact or exactly-two-parent policy.

## Diagnostic contract

Application logs record operational events with an allowlist of fields:

| Event | Permitted fields beyond JSON time/level/message |
| --- | --- |
| Request completion | Standard HTTP method or `OTHER`, registered route template, status, duration, server-generated request ID |
| Unmapped request failure | Registered route template, server-generated request ID, static Go error type, PostgreSQL SQLSTATE |
| Recovered HTTP panic | Registered route template and server-generated request ID |
| Lambda failure/panic | Static operation name; the runtime's own request identity provides invocation correlation |
| Outbox health | Static service label and aggregate pending/failed/age metrics |

Never log request/response bodies, raw paths or query strings, submitted headers,
IP addresses, user/workspace/child identifiers, email/name/file/search values,
command payloads, tokens/cookies, signed URLs, exception text, panic values or
raw database/provider errors. Hashing an account ID does not make it appropriate
for routine logs. Do not dump environments, SDK requests or native exceptions.

The HTTP composition root uses payload-free panic recovery instead of Gin's
request/stack dump. Unsupported method strings become `OTHER`. Unknown errors
already map to fixed public messages, with safe type/SQLSTATE diagnostics.
All five Lambda entry points wrap their handler in `observability.SafeLambda`:
errors and panics produce a fixed failure, clear partial output and emit a
structured event. Failed/unknown writes remain failures; callers retain their
original command identity. Worker initialization uses JSON slog too.

The mobile client discards raw network/parser exception details and rejects
responses when account/workspace scope changes while decoding either successful
or failed JSON. It performs no application console logging or persistent query
cache logging. This does not control every OS/provider/framework diagnostic;
platform dependency failures require native verification and bounded log review.
The pinned Expo Image Android patch replaces raw failure/cause/cache-key
diagnostics with static events and forces source builds so a precompiled artifact
cannot bypass the patch. Its real Kotlin callback is covered by a local
Robolectric test; installed devices need a rebuilt binary.

## Identity, input and disclosure

Hosted access verifies the configured Cognito issuer, signature, expiry,
client/token use and verified provider subject/email, then resolves current
membership. Browser sessions use Secure/HttpOnly/SameSite cookies and an Origin
check on unsafe cookie-authenticated requests. PKCE/state/nonce bind browser
sign-in; native sign-in uses authorization code/PKCE. Local actor headers work
only in the explicitly loopback synthetic server and are removed at hosted ingress.

HTTP input has schema, size, UTF-8, duplicate-key and nesting checks. SQL uses
parameters and domain-owned scopes, commands and restricted roles. Messages and
reviewed versions remain immutable. File grants bind current membership
instances; owner-only sharing and a second check after signing protect release.
Opaque foreign objects return unavailable responses. Hosted responses use
`no-store`, `nosniff`, `no-referrer` and a restrictive browser CSP.

Profile photos are account-private and uploads are decoded/re-encoded to remove
metadata. Generic file uploads preserve immutable source bytes: this is not a
claim of EXIF stripping, malware scanning or Moments consent. Parent-name search
currently exposes a bounded global directory to authenticated users; see the
remaining product/privacy decision below.

## Mobile storage

Tokens and approved unresolved sends use SecureStore. New session writes now
explicitly use iOS `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, matching message recovery;
existing credentials receive that protection when next saved/refreshed. Android
uses Keystore-backed encrypted preferences and the SecureStore backup exclusion.
Unsent editing drafts and query data remain in memory. Session/workspace changes
clear query data, and late transport completion cannot populate a replacement
scope. Gallery queries and signed-image leases also include the account ID.

`PrivateImage` owns the no-cache rule for gallery thumbnails and both profile
photo renderers. It forces Expo Image `cachePolicy="none"`; callers cannot opt
into the native shared disk/memory cache. This prevents new image caching; it
is not verified erasure of caches created by an earlier binary. Deliberate
Open/Download uses an external browser and can leave user-controlled copies/history.

Quick exit hides the app and clears queries; it cannot erase OS history or
copies. Automatic app-switcher/screenshot protection, prior image-cache cleanup,
picker/profile-manipulation temporary-file cleanup, old-credential migration and
backup/uninstall behavior need separate iOS/Android lifecycle acceptance. Do not
claim that app sandboxing alone establishes an approved retention policy.

## Remaining release gates

| Priority | Gap | Owner and required outcome |
| --- | --- | --- |
| High | Development is in AWS `ap-south-1` (Mumbai), outside Australia | Platform/product: keep real family/child/wellbeing content out; approve and verify an AU production processing/residency plan. Real developer identity metadata is still personal data even with synthetic domain fixtures. |
| High | Global parent-name discovery lacks an opt-in visibility/contact policy and per-account search abuse control | Product/security: decide discoverability, protected-contact handling and anti-enumeration limits before real-family release. The existing exact-email/name search is not silently redesigned in this review. |
| High | Protected-contact, exact parent authority and broader consent/retention policies are incomplete | Product/security: enforce approved rules server-side across writes, reads, workers and files before exposing those journeys. |
| High | Native persistence/snapshots and old device caches are not fully verified | Mobile: test both platforms, remove only owned transient copies, define retry retention, protect background snapshots and verify upgrade/cache lifecycle without claiming certified erasure. |
| Medium | Gateway throttling is a shared 5 requests/s, burst 10; mobile admission is not a security rate limit | Platform/security: verify per-principal auth/discovery/invitation abuse controls and incident monitoring. |
| Medium | Full message history and aggregate writes load household records without a paginated/bounded record window | API: define pagination, quotas and workload limits before real-data scale; per-request byte limits do not bound retained history. |
| Medium | Native refresh tokens have a 3650-day absolute validity with rotation | Identity/security: approve duration, revocation/device-loss behavior and step-up policy for real-data use. No live credential rotation or session invalidation is performed here. |
| Medium | Log/export/backup/database-detail and dependency diagnostics span other owners | Platform/security: verify safe database error detail, telemetry/tracing settings, bounded retention/access and provider logging. One-day development CloudWatch retention does not prevent an initial leak. |

Live settings and bounded log samples are read-only evidence, not deployment
acceptance for these source changes. Production rollout, deletion, rotation and
live migrations retain their specific authorization requirements.

## Development cost and backups

Owner instruction, 13 December 2026: no new paid development services, backup
plans, scheduled snapshots or app-owned backup copies. Use local/free checks and
existing resources. This review creates no cloud resources, triggers no hosted
build and changes no cloud configuration. It does not claim zero existing spend.
The shared RDS instance currently has seven-day automated backups; they serve
other products and are owned in `tesserix/aws-foundation`. Disabling that shared
policy or deleting existing snapshots is a separate named, hard-to-recover action.
The owning development Terraform also declares file-bucket versioning enabled;
this review leaves that existing source/live ownership boundary unchanged.
Primary application storage and local source recovery are not backup services.
The repository [security guardrails](../../.agents/skills/security-guardrails/SKILL.md)
apply during feature development, not only a pre-release audit.
