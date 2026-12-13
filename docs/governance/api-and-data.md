# Shared API and data governance design

Status: **proposed implementation contract**. Routes, fields, tables and states
are design candidates, not additions to the current
[OpenAPI](../../api/openapi.yaml). Implement one complete tested slice at a time,
update the canonical contract, and regenerate Go and TypeScript clients. Country
folders ([India](india/api-and-data.md), [New Zealand](new-zealand/api-and-data.md))
add only their own deltas.

## Implemented declaration foundation

Use [governance declarations v1](../specs/governance-declarations-v1.md) for the
first implemented subset and its exact differences from these broader candidates:
caller-private care declarations, no cross-member comparison/disclosure, explicit
review-required/no-authority flags and bounded current-catalogue validation.
Existing countries are geographic options, not activated legal coverage. Native
onboarding, shared child/matter context, authority review, rights requests and
legal-source activation remain future slices. No proposed route becomes live
merely because it appears in this table.

## Ownership and architecture

Keep the [modular monolith direction](../architecture/repository-layout.md): one
composed HTTP API with domain-owned Go code in `services/api`, shared PostgreSQL
transactions and the existing durable outbox. Use local package calls, not HTTP
between new folders. No new paid policy provider, workflow engine or backup plan
is required.

| Owner | Authoritative records and decisions | Consumers |
| --- | --- | --- |
| Identity | Verified subjects, sessions, account-private residence, personal notice receipts | Onboarding, personal support, authorisation |
| Family | Parent and child relationships, membership instances, declared care contexts, authority-review state | Every family read, command, invitation, disclosure and worker |
| Safety policy | Reviewed contact and disclosure restrictions, temporary protective decisions | Family, messaging, calendar, discovery, files, notifications, support |
| Governance content | Reviewed legal-source catalogue, scope and effective windows, capability packs | Guidance, onboarding, review generation |
| Existing domain owners | Messages, plan versions, care and swaps, health, files and their recoverable commands | Authorised projections, exports, delivery |
| Privacy and operations | Rights requests, preservation decisions, incidents, processor inventory | Restricted support workflows, retention execution |

These are responsibilities, not six services. The family authority model is not
another name for `identity.groups.owner_id`. Evolve the group and membership
adapters without silently promoting generic collaborators to parents.

```mermaid
flowchart LR
  Adult[Verified adult] --> Setup[Private residence and care declaration]
  Setup --> Family[Family authority and safety review]
  Sources[Reviewed legal sources and capability packs] --> Policy[Current scoped decision]
  Family --> Policy
  Policy --> Domain[Message / care / document / file owner]
  Domain --> Tx[(Effect + audit + command result + outbox)]
  Tx --> Worker[Reauthorise before notification or disclosure]
  Worker --> Recipient[Currently authorised recipient]
```

## Candidate API surface

All personal and family routes need a verified personal session. Family scope is
resolved server-side and checked against the exact resource, child, current
membership and reviewed capability. Body fields never grant roles. No legal
review record is globally searchable.

| Candidate route | Purpose and authority | Mutation and recovery contract |
| --- | --- | --- |
| `GET /api/v1/onboarding` | Own completion state and safe active-family context; excludes the other adult's residence | Explicit missing, review and unsupported reasons; no invented defaults |
| `GET /api/v1/location-options` | Versioned country and subdivision labels with capability coverage; no personal data | Bounded, cacheable; catalogue version sent in writes |
| `PUT /api/v1/profile/residence` | Verified adult sets own residence only | Normalised pair, expected revision, stable command identity, account-scoped replay |
| `POST /api/v1/families` | Create a private family candidate; no automatic second parent or authority | Atomic candidate, membership and setup result |
| `POST /api/v1/families/{familyId}/invitations` | Invitation under authority and contact policy | Verified recipient, bounded lifetime and rate, outbox delivery |
| `POST /api/v1/family-invitations/{invitationId}/accept` | Exact invited adult accepts | Does not confirm plan, care or legal status |
| `GET /api/v1/families/{familyId}/care-contexts` | Current shared declaration and review state per child | No parent-private residence or evidence |
| `POST /api/v1/families/{familyId}/care-context-proposals` | Propose or change location, including several or uncertain places | Expected version, affected children, explicit declaration |
| `POST /api/v1/care-context-proposals/{proposalId}/responses` | Other participant confirms or disputes | Exact recipient, current version, restriction checks, immutable response |
| `GET /api/v1/families/{familyId}/capabilities` | Safe projection of allowed actions, reason codes, policy version | Advisory only; execution reauthorises |
| `GET /api/v1/guidance` | Reviewed topic and jurisdiction content with source, effective and review metadata | Bounded catalogue; stale content explicit; no raw child or provider prompt |
| `POST /api/v1/access-review-requests` | Own scoped safety, authority or access concern | Restricted evidence channel; no direct parent removal or automatic respondent notice |
| `GET /api/v1/access-review-requests/{requestId}` | Submitter's safe status | Never exposes allegations or protected location to the respondent |
| `POST /api/v1/access-reviews/{reviewId}/decisions` | Trained reviewer commits an approved scoped decision | Role and purpose, version check, immutable decision, appeal window, atomic effect |
| `POST /api/v1/privacy/requests` | Own access, correction, deletion or complaint request | Identity verification, bounded scope, safe receipt; not an automatic full export or erasure |
| `POST /api/v1/exports` | Authorised scoped record export | Reauthorise queued work and download; redact third-party and restricted content; expire delivery |

Do not build privileged reviewer endpoints until reviewer identity, separation of
duties, retention, evidence handling and appeal policy exist. No public endpoint
accepts `actorId`, `verifiedParent`, `legalGuardian`, `isCompliant` or
`authority=approved` as authority. Client capability caches, provider callbacks
and old invitations are not permission.

## Candidate data records

| Record | Necessary fields and invariants | Privacy and lifecycle |
| --- | --- | --- |
| Adult residence | Account FK; ISO country; subdivision or explicit not-applicable value; catalogue version; self-declared status; effective time; revision | Private projection only. No address, GPS or directory exposure. History needs an approved purpose and window. |
| Care context | Family and child FKs; country and subdivision declarations; declaring adult; review state; effective interval; version; supersedes reference | Scoped to the family. Self-declared location is never shown as verified court jurisdiction. |
| Parent authority | Family, child, account; topic scope; claimed versus reviewed status; evidence reference; dates; reviewer and decision reference; revision | Membership and authority are separate. No global `is_parent` boolean. |
| Membership instance | Family and account FKs; non-reusable instance ID; state; effective and revoked times | Rejoining creates a new instance; old grants do not revive. |
| Restriction | Protected scope; allowed and prohibited capabilities; evidence and review state; effective, review and expiry times | Evidence needs narrower access than the capability projection. |
| Consent and notice receipt | Person; purpose and data category; notice version; affirmative act; granted and withdrawn times; scope | Terms, optional processing, Moments and joint decisions are separate. Withdrawal has prospective effect. |
| Source and policy version | Source ID and URL; instrument, provision, version; content hash; scope; commencement and effective interval; reviewer; review-by; status | No user data. No automatic activation from a fetched page or model output. |
| Command result | Actor, scope, command identity; request fingerprint; original result; committed time | Committed with the effect. Logs never hold the key or payload. |
| Review and appeal | Restricted case scope; concern category; evidence reference; action history; role; deadline; appeal outcome | No generic group read. Minimise free text. |
| Audit and preservation | Actor, decision, capability, scope; version and time; restricted reason; preservation basis, scope, expiry | Separate from operational telemetry. Do not copy legal documents into events. |

Use database constraints for valid pairs, foreign keys, version and state
invariants, and uniqueness. Use timezone-aware instants and an explicit IANA
timezone per family schedule. A country or region does not determine a unique
timezone. Never compute legal deadlines from a device offset.

## Validation and safe responses

- Require country and subdivision for both contexts; validate the pair and
  catalogue version server-side. Reject unknown codes, mismatched subdivisions,
  conflicting not-applicable values, control text, overlong input, extra
  authority fields and unsupported transitions.
- Bind account, family, child and resource references to current verified scope
  before lookup or disclosure. Keep strict JSON, duplicate-field, UTF-8, nesting
  and body-size controls.
- Reason codes: `setup_required`, `jurisdiction_unsupported`,
  `jurisdiction_review_required`, `authority_review_required`,
  `contact_restricted`, `policy_unavailable`, `stale_version`,
  `command_conflict`, `outcome_unknown`. Define the HTTP mapping in OpenAPI when
  implemented. Foreign resources stay unavailable without confirming existence.
  A response never includes a raw order or allegation.
- Bootstrap allowlists are explicit: setup, catalogue, profile and rights
  requests, safe help, session recovery. No general prefix bypass.
- A residence or location change never reassigns care, edits messages, changes
  billing, removes a parent or switches a legal document version.

## Atomicity, concurrency and disclosure

Use one PostgreSQL transaction for authority and version checks, the domain
effect, the immutable audit record, the stable command result and the outbox
intent. Lock membership, restriction and version rows in a consistent order and
define whether a read linearises before or after a concurrent revocation. A cached
policy result is not an execution check.

Same scoped key and same body returns the original committed result; a changed
body conflicts. A lost response after commit stays unknown until the original
result is recovered. A proposal racing a restriction, removal, supersession or
document replacement rechecks or fails safely. Never issue a second consequential
command because the first timed out.

Workers carry minimum entity references and version metadata, not family
records. Reauthorise before executing and before disclosure; suppress or
quarantine stale work. At-least-once outbox delivery still needs recipient-level
deduplication and unknown-send recovery; do not claim exactly-once sends.

File, signature and export links are leases. Check scope before issuing and
record the maximum exposure window. Current signed file links last ten minutes and
can outlive revocation until expiry; closing that gap needs a deliberate
delivery design, not an inaccurate UI promise.

## Legal content and provider boundary

No comprehensive government "compliance API" was verified for any country here.
Government sites provide authoritative material, not permission to scrape, rehost
or call an API. No court, child-support, police, school, health or legal-provider
credential or integration is created by these documents.

Start with a repository-controlled source and content registry. Each guidance
item has jurisdiction, topic and entity scope, citations, version, reviewer and
validity window. A future provider adapter additionally needs official API
documentation, lawful purpose, approved credentials, processor, residency and
retention approval, bounded requests and verified failure behaviour. Never send
real family data to discover a provider's capabilities.

Lifecycle: `draft -> source_checked -> legally_reviewed ->
product_security_reviewed -> approved -> active -> suspended/superseded`. Missing
approval does not count as active. A source update creates a candidate diff, not
a permission change. Keep historical versions bound to recorded decisions. If a
pack expires, say so and link safe official information; never fabricate a legal
answer or invalidate existing orders.

## Rollout and migration boundaries

1. Add nullable, incomplete-state storage without guessing existing values;
   preserve migration checksums and restricted DB roles.
2. Add canonical bootstrap, options and residence contracts with tested
   persistence; support old and new mobile versions through the declared window.
3. Deliver family authority, safety and care-context review; do not reuse owner
   removal as legal review.
4. Gate regional capabilities server-side; require explicit setup on existing
   accounts with safe recovery. Old clients get actionable `setup_required`, not
   fabricated defaults.
5. Activate each reviewed country pack only after its release gates and native
   acceptance. Keep unsupported features visibly unavailable.

This plan does not approve a live migration, production rollout, data deletion or
account removal. Follow the [database workflow](../database.md): checksummed
forward-only SQL migrations applied by the migration role, isolated PostgreSQL
integration tests, and the existing approval boundaries.
