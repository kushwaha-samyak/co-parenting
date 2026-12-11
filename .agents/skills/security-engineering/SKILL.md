---
name: security-engineering
description: Use for authentication, authorization, tenancy, secrets, tokens, input or uploads, crypto, dependencies, CI permissions, CVEs, or internet-facing changes.
---

# Security engineering

Applies to application and pipeline security. Infrastructure posture (mTLS, workload identity, egress, image provenance) is cloud-engineering; this skill is what the code must do.

## Threat model in a paragraph

Before a security-relevant change, name three things: what is worth stealing (assets), who might try (unauthenticated internet, authenticated user of another tenant, compromised dependency, insider), and where the trust boundary is. **Every crossing of a trust boundary validates and authorizes.** Data that entered the system validated is not trusted forever — re-check at the boundary it crosses next.

## Secure defaults and limited exposure

Enable secure behavior by default: deny unspecified permissions, keep private
resources private, and disable unused endpoints, debug interfaces and sample
accounts. Restrict runtime and CI identities to the needed actions/resources;
require deliberate authorized changes to loosen controls. Do not add services,
packages or permissions without an actual requirement.

Treat zero trust as verification at each access boundary, including internal
traffic; network location or an earlier check is not lasting authority. Use
independent layers (authorization, datastore scope, safe output and audit) so
one faulty control does not expose the whole system. Preserve server checks
when UI controls or feature flags change.

## Authorization is per object, not per route

Authentication asks who you are; authorization asks whether *this* principal may act on *this* object. Route-level middleware answers neither.

- **IDOR is the bug that actually happens.** Every lookup is scoped by the principal: `WHERE id = $1 AND tenant_id = $2`, never `WHERE id = $1` followed by a hopeful comparison. Scope in the query, not after it.
- Return **404, not 403**, for objects the principal may not see — a 403 confirms the object exists.
- Default deny. New endpoint, new field, new admin action: unauthorized unless a rule permits it. Fail closed — if the authz check errors, the answer is no.
- Server-side enforcement only. A hidden button, a disabled field, and a client-side role check are UX, not security.
- Derive acting identity and effective authority from verified credentials and
  current policy. Submitted user/tenant/role/price values may describe a requested
  target or authorized edit, but never grant authority or override a protected
  server-owned value. Authorize that target and change explicitly.
- Guard the state transition, not just the entity: who may move an order from `pending` to `paid` is a different question from who may read it.

## Input, output, and injection

- Validate at the boundary with a schema: type, range, length, format and legal
  combinations. Use allowlists where practical. Permit documented harmless
  normalization consistently, but reject ambiguous or lossy coercion, unexpected
  authority-bearing fields and invalid states. Client validation is only UX.
- Parameterised queries only, no exceptions and no clever string building. Same discipline for shell (`exec` with an argv array, never a composed command string), for templates, and for URLs you construct from user data.
- Encode at the sink, not at the source: HTML-escape for HTML, JSON-encode for JSON. Store raw, escape on output.
- **SSRF:** any URL supplied by a user and fetched by the server needs an allowlist of hosts and a block on link-local and private ranges — cloud metadata endpoints are the target.
- Bound everything you parse: max body size, max JSON depth, max array length, decompression limits, a timeout on every parse. Unbounded input is a denial-of-service primitive.
- Uploads: validate content by sniffing, not by extension; store outside the web root with a generated name; serve from a separate origin with `Content-Disposition` and a restrictive `Content-Type`.

## Secrets

- Never in Git, logs, error messages, URLs, analytics, or a frontend bundle. `NEXT_PUBLIC_` and anything reachable in the browser is public by definition.
- Use managed secret stores and workload identity where available, with scoped
  access, short-lived credentials and a tested rotation/revocation path. Do not
  introduce new embedded secrets or require a code edit for normal rotation.
- Redact by construction and verify the actual logging/serialization paths.
  A redacted String()/repr alone does not protect JSON, structured logs,
  exception reports or screenshots. Avoid recording the secret at all.
- Treat an exposed secret as compromised. Report the exposure without repeating
  the value, and revoke/rotate through the authorized incident procedure. Obtain
  any required specific approval; never silently rotate production credentials
  or rely on rewriting history as containment.

## Tokens, sessions, and crypto

- Verify signature **and** `iss`, `aud`, `exp`, and algorithm against an expected value; never trust `alg` from the token header. Reject `none`.
- Short-lived access tokens, rotating refresh tokens, and a revocation path that actually works. "Log out everywhere" must be implementable.
- Cookies: `HttpOnly`, `Secure`, `SameSite=Lax` or stricter, scoped path. Anti-CSRF for cookie-authenticated state changes.
- Passwords: argon2id (or bcrypt), never a general-purpose hash. Constant-time comparison for secrets and tokens.
- Use the standard library or a vetted one; AEAD (AES-GCM, ChaCha20-Poly1305) for encryption, CSPRNG for anything unguessable. **No hand-rolled crypto, no ECB, no reused nonce, no `math/rand` for tokens.**
- Apply bounded throttling and abuse detection to authentication/recovery;
  avoid unlimited guessing and attacker-triggered permanent account lockout.
- Use the established identity provider and appropriate MFA/step-up policy for
  risk-sensitive actions. Reuse a still-valid assurance/session when policy
  permits; do not repeatedly challenge every navigation or silently weaken MFA.
  Test expiry, revocation, recovery and account/tenant switching.

## Supply chain and CI

- Lockfile committed, dependencies pinned, automated update PRs reviewed rather than merged blind. A transitive dependency is still your code.
- No `curl | sh`, no unpinned third-party GitHub Actions (pin to a commit SHA), no build step that fetches an unverified artefact.
- CI tokens are least-privilege and short-lived; a workflow triggered by an outside contributor must never see a secret. Scan for committed secrets before push, not after.

## Data handling

- Log the event, never the payload: no passwords, tokens, card data, PII, or full request bodies. Log identifiers you can join on instead.
- Audit privileged and destructive actions — who, what, when, from where, and the before/after — in an append-only store the actor cannot edit.
- Return stable error codes and safe, actionable messages. Avoid disclosing
  private object existence or internals. Diagnostic logs must also be sanitized;
  an internal destination is not permission to record sensitive payloads.
- Encrypt sensitive fields at rest where the threat model calls for it, and know who holds the key. Deletion means deletion, including backups' retention window — say what that window is.

## Privacy and lifecycle

Collect and disclose only fields needed for the task and authorized recipient.
Specify purpose, retention and access for personal data, including events,
exports, support tooling and test fixtures. Restrict sensitive reads and file
release as well as writes; reauthorize at disclosure. Use synthetic test data,
not copied production personal data.

Protect sensitive traffic with authenticated TLS and appropriate encryption at
rest; identify key ownership, access, recovery and approved rotation. Encryption
does not replace access control or minimization. Check encrypted backups and
retention/erasure obligations rather than assuming a row deletion removes copies.

Across development, rollout, operation and retirement, inventory exposed assets
and dependencies, assess vulnerability advisories, verify pinned update PRs and
remove obsolete authority when authorized. Use cloud-engineering for rollout,
key infrastructure and retirement mechanics. Do not run intrusive scans or
change live resources merely because this skill was loaded.

## Before finishing

For each changed protected operation, identify the verified principal, exact
resource scope, permitted transition and safe dependency-failure behavior. Use
risk-based-testing to cover missing authentication, insufficient permission,
foreign tenant/object access and relevant revocation/input failures. Public
endpoints need their own documented abuse/privacy contract, not invented tenant
requirements. Confirm no secret, real token or production dump entered the diff.
Report unrelated vulnerabilities without silently broadening scope. Passing
checks for one slice is not proof of complete security or regulatory compliance.
