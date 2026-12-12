---
name: security-guardrails
description: Apply before every Common Ground API, worker, mobile data-flow or delivery change to enforce privacy-safe diagnostics, scoped authority, secure storage and no-cost development defaults.
---

# Common Ground development security guardrails

Use this skill during implementation and review, before exposing data or adding
instrumentation. Apply it to the changed boundary; a small edit does not need a
full-system audit. Combine with [security engineering](../security-engineering/SKILL.md)
and the affected stack/testing skill. The [privacy/security contract](../../../docs/architecture/privacy-security.md)
owns allowed diagnostics, storage behavior and current release gaps; do not
invent a second permission/consent policy here.

## Establish the boundary before coding

Trace caller → verified identity → authorized account/workspace/object → domain
operation → persistence/provider → authorized disclosure. Name the sensitive data
and required permission. UI selection, local actor headers, previous membership,
provider content and AI output never grant hosted authority. Default-deny new
routes and fields; documented public endpoints need bounded, minimal responses
and an explicit abuse/privacy contract. Keep the canonical OpenAPI authoritative.
Return personal fields only when the documented journey needs them and the current
audience is authorized. Use explicit response DTOs; never serialize a whole
principal/database/provider object or echo submitted data in errors.

## Keep personal data out of diagnostics

Log operational events using the contract's field allowlist. Exclude personal
names/emails/IDs, child details, messages, filenames/searches, raw paths/queries,
IP/device identifiers, bodies, headers, cookies, tokens and signed URLs. Hashed
account IDs are still pseudonymous data, not routine log fields.

Never log an exception, panic value, database/provider error string, request dump,
SDK debug trace or environment. Use fixed error codes/messages, registered route
templates and server-generated request IDs. HTTP panic recovery and Lambda
`observability.SafeLambda` must preserve failure/unknown outcome without leaking
partial output. Check native/dependency logging too; JS console silence is not
proof of safe Android/iOS diagnostics. Do not introduce telemetry/SaaS by default.

## Enforce the operation, not just the screen

Recheck current membership, ownership, grants, consent/contact restrictions and
entitlement before reads, writes, background effects and file release. Parameterize
SQL, scope lookups and return unavailable for foreign objects. Bound inputs,
files, nesting, timeouts, concurrency and retries. Preserve strict schema/duplicate
field handling. Validate uploads by content; an immutable source is not an
approved sanitized Moments export. Bind idempotency to actor, workspace and exact
approved payload; lost responses never authorize a new command identity.

## Minimize device and provider retention

Use protected device storage for credentials and approved recovery only. Do not
persist sensitive caches/drafts in plaintext. Use `PrivateImage` for private
photos/previews. Scope queries and asynchronous completions to the current account
and workspace through body decoding. Define retention and cleanup of owned picker
copies, temporary files, old caches and pending commands; do not delete original
user files or claim backup erasure. Verify sign-out, revocation and native
background/snapshot behavior separately on iOS and Android.

## Development cost and backup policy

Development must add no paid services, subscriptions, telemetry vendors, cloud
scanners, backup plans, scheduled snapshots or app-owned backup copies. Prefer
local tests, disposable databases and existing tools; do not trigger hosted
builds or chargeable runtime/provider calls merely to satisfy a check. Local
recovery of uncommitted source and normal primary application persistence are
distinct from cloud/data backups.

Existing shared infrastructure can serve other products. Do not disable its
backups, delete snapshots, stop shared services or rotate shared credentials as a
shortcut. Record the exact owning resource/repository and affected users first;
hard-to-recover live actions retain their named approval requirement. Do not
claim zero existing spend from a no-new-cost change.

## Verify before handoff

Reproduce a confirmed leak/denial failure with synthetic markers, then prove the
fix through the actual response/logging/storage boundary. Exercise missing and
foreign identity, revoked scope, malformed/oversized input, unknown outcomes and
late account switches as applicable. Run focused tests and the shared gate in
[the harness](../../../docs/agent-harness.md), including real isolated SQL where
needed. Validate skill/docs links for instruction-only work. Report actual
commands, native/runtime gaps and remaining release blockers; passing tests do
not establish regulatory compliance or authorize publication/deployment.
