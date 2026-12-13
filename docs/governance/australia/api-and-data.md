# API and data governance design

Status: **proposed implementation contract**. Routes, field names, tables and
states below are design candidates, not additions to the current
[OpenAPI](../../../api/openapi.yaml). Implement one complete tested slice at a
time, update that canonical contract, and regenerate Go/TypeScript clients.

## Ownership and architecture

Keep the [modular monolith direction](../../architecture/repository-layout.md):
one composed HTTP API with domain-owned Go code, current module `services/api`,
shared PostgreSQL transactions and existing durable outbox infrastructure. Use
local package calls, not HTTP between new folders. No new paid policy provider,
external workflow engine or backup plan is required for this design.

| Owner | Authoritative records/decisions | Consumers |
| --- | --- | --- |
| Identity | Verified subjects, sessions, account-private residence and personal notice receipts | Onboarding, personal support, authorisation composition |
| Family | Parent/child/matter relationships, current membership instances, declared care contexts and authority-review state | Every family read, command, invitation, disclosure and worker |
| Safety policy | Reviewed contact/disclosure restrictions and temporary protective decisions | Family, messaging, calendar, discovery, files, notifications, support |
| Governance content | Reviewed legal-source catalogue, scope/effective windows and capability packs | Guidance, onboarding, domain concern/review generation |
| Existing domain owners | Messages, plan versions, care/swaps, health, files and their immutable/recoverable commands | Authorised UI/API projections, exports and delivery |
| Privacy/operations | Rights requests, scoped preservation decisions, incidents and approved processor inventory | Restricted support workflows and retention execution |

These are responsibilities, not instructions to create six services or a generic
policy framework. The family authority model is not just another name for
`identity.groups.owner_id`. Evolve the current group/membership adapters without
silently promoting generic collaborators to parents.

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

All personal/family routes require a verified personal session. Family scope is
resolved server-side and checked against the exact resource, child/matter,
current membership and reviewed capability. Body fields never grant roles.
Bootstrap reads disclose only authorised setup data; no legal review record is
globally searchable. Route naming must be reconciled with the existing contract
when each slice is implemented.

| Candidate route | Purpose and authority | Mutation/recovery contract |
| --- | --- | --- |
| `GET /api/v1/onboarding` | Own completion state plus safe active-family context; exclude other adult residence | Explicit missing/review/unsupported reasons; no invented defaults |
| `GET /api/v1/location-options` | Versioned supported country/subdivision labels and capability coverage; no personal data | Bounded/cacheable metadata only; catalogue version in writes |
| `PUT /api/v1/profile/residence` | Verified adult sets own residence only | Normalised country/subdivision pair, expected revision and stable command identity; account-scoped replay |
| `POST /api/v1/families` | Create a private family candidate; no automatic second-parent or legal-authority grant | Atomic candidate/membership/setup result; original command replay |
| `POST /api/v1/families/{familyId}/invitations` | Invitation under approved parent-authority and contact policy | Verified intended recipient, bounded lifetime/rate, outbox delivery and acceptance/revocation serialization |
| `POST /api/v1/family-invitations/{invitationId}/accept` | Exact invited verified adult explicitly accepts | Does not confirm plan/care/legal status; current restrictions and membership-instance rules apply |
| `GET /api/v1/families/{familyId}/care-contexts` | Current authorised shared declaration/review state per child/matter | No parent-private residence/evidence; return only allowed projection |
| `POST /api/v1/families/{familyId}/care-context-proposals` | Propose initial or changed jurisdiction, including multiple/uncertain context | Expected context version, affected children/matter and explicit declaration; no automatic legal approval |
| `POST /api/v1/care-context-proposals/{proposalId}/responses` | Permitted other participant confirms or disputes the declaration | Exact recipient, current version, restricted-contact checks; immutable response |
| `GET /api/v1/families/{familyId}/capabilities` | Safe projection of allowed actions, review state, reason codes and policy version | Advisory to UI only; execution independently reauthorises |
| `GET /api/v1/guidance` | Reviewed topic/jurisdiction content with source/effective/review metadata | Bounded catalogue; unsupported/stale content explicit; no raw child/provider prompt |
| `POST /api/v1/access-review-requests` | Own scoped safety/authority/access concern | Restricted evidence channel; no direct parent removal or automatic respondent notification |
| `GET /api/v1/access-review-requests/{requestId}` | Submitter's safe case status or separately authorised reviewer projection | Do not expose allegations, protected location or review evidence to the respondent by default |
| `POST /api/v1/access-reviews/{reviewId}/decisions` | Separately authorised trained reviewer commits approved scoped decision | Staff role and purpose, evidence/version check, immutable decision, review/appeal window and atomic effect |
| `POST /api/v1/privacy/requests` | Own access/correction/deletion/complaint request; representative requests reviewed separately | Identity verification, bounded scope, safe receipt and case tracking; request is not automatic full export/erasure |
| `POST /api/v1/exports` | Request an authorised scoped record export | Reauthorise queued work and download; redact third-party/restricted content, expire delivery and preserve provenance |

Do not implement privileged reviewer endpoints until reviewer identity,
separation of duties, retention, evidence handling and appeal policy exist.
No public endpoint accepts `actorId`, `verifiedParent`, `legalGuardian`,
`isCompliant` or `authority=approved` as trusted authority. Client capability
caches, provider callbacks and previously issued invitations are not permission.

Development implementation: the [reviewed child-profile slice](../../specs/reviewed-child-access-v1.md)
defines these safeguards, both parents' independent explicit consent, a 48-hour
request deadline, immutable scoped review decisions and independent appeals.
Roles start empty; qualified real-data operating/strong-auth, evidence, retention
and residency approval remain required before real appointments/use. This does
not approve migration 0013 or general parent-removal/care authority endpoints.

## Candidate data records

| Record | Necessary fields and invariants | Privacy/lifecycle |
| --- | --- | --- |
| Adult residence | Own account FK; ISO country; subdivision or explicit catalogue-backed not-applicable value; catalogue version; self-declared status; effective time; revision | Private projection only. No address, GPS or public directory exposure. Historical retention needs approved purpose/window. |
| Care context | Family + child/matter FKs; country/subdivision declaration(s); declaring adult; review state; effective interval; version; supersedes reference | Scope within family; retain necessary historical context. Self-declared location must never be represented as verified court jurisdiction. |
| Parent authority | Family/child/account relationship; topic/capability scope; claimed vs reviewed status; evidence reference; operative dates; reviewer/decision reference; revision | A membership and an authority are separate records. Do not use a permanent global `is_parent` boolean to authorise all child data. |
| Membership instance | Family/account FKs; non-reusable generation/instance ID; membership state; effective/revoked times | Rejoining creates a new instance; old file/consent grants do not revive. |
| Restriction | Protected resource/person scope; allowed/prohibited contact/disclosure capabilities; evidence and review state; effective/review/expiry times; revision | Evidence and protected identities require narrower access than the safe capability projection. |
| Consent/notice receipt | Person; purpose/data category; policy/notice version; affirmative act; granted/withdrawn times; relevant scope | Terms, optional processing, Moments sharing and joint decisions are different concepts. Preserve only necessary proof; withdrawal has scoped prospective effects. |
| Source/policy version | Source ID/URL; instrument/provision/compilation; content hash; territorial/entity/topic scope; commencement and effective interval; reviewer; review-by; status | No user data. No automatic production activation from a fetched page or model output. |
| Command result | Actor + scope + command identity; request fingerprint; original result/reference; committed time | Commit with effect; sensitive response retention/replay window requires explicit approval. Routine logs must not contain the key/payload. |
| Review/appeal | Restricted case scope; concern category; evidence reference; triage/action/decision history; assigned role; review deadline; appeal outcome | No generic group read access. Minimise free text and restrict operational support access. |
| Audit/preservation | Actor/decision/capability/scope references; version/time; restricted reason category; preservation basis/scope/review/expiry | Separate access-controlled audit from operational telemetry. Do not store copies of every legal document in every event. |

Use database constraints for valid complete pairs, foreign keys, version/state
invariants and uniqueness. Use timezone-aware instants and explicit IANA family
timezones for schedules. A country/state does not determine a unique timezone:
NSW includes exceptional zones and Australian daylight-saving rules vary.
Store civil effective dates with explicit jurisdiction/time interpretation;
never calculate legal deadlines from a device offset alone.

## Validation and safe responses

- Require country and subdivision for both contexts; validate their combination
  and version against server-owned options. Reject unknown country codes,
  mismatched subdivisions, conflicting `not_applicable` values, control text,
  overlong input, undeclared extra authority fields and unsupported transitions.
- Bind account/family/child/resource references to current verified scope before
  lookup or disclosure. Keep existing strict JSON, duplicate-field, UTF-8,
  nesting and body-size controls; do not accept unrestricted legal-document JSON.
- Proposed reason codes: `setup_required`, `jurisdiction_unsupported`,
  `jurisdiction_review_required`, `authority_review_required`,
  `contact_restricted`, `policy_unavailable`, `stale_version`,
  `command_conflict`, `outcome_unknown`. Define exact HTTP mapping in OpenAPI
  when implemented. Foreign resources remain unavailable without confirming
  their existence. A public response must not include the raw order/allegation.
- Server bootstrap allowlists must be explicit: setup, catalogue, personal
  profile/rights requests, safe help and session recovery. Do not add a general
  prefix bypass that exposes discovery, files or arbitrary family routes.
- A residence/jurisdiction change must not implicitly reassign care, alter
  messages, change billing, remove a parent or switch legal document versions.

## Atomicity, concurrent changes and disclosure

Use the same PostgreSQL transaction for current authority/version checks,
domain effect, immutable audit/record, stable command result and outbox intent.
Lock the relevant membership/restriction/version rows in a consistent order;
define whether a read/disclosure linearises before or after a concurrent
revocation. A policy result from yesterday's cache is not an execution check.

Same scoped key + same approved body returns the original committed result;
changed body conflicts. Response loss after commit remains unknown until original
result recovery. A jurisdiction proposal racing a restriction, membership
removal, policy supersession or document replacement must recheck or fail safely.
Never make a second consequential command because the first timed out.

Workers carry minimum entity references and version/intent metadata, not full
family records. Reauthorise before executing and before disclosure; stale work
is suppressed/quarantined under a documented recovery contract. Do not let an
old reminder, email, push or export reveal information after access changed.
Existing at-least-once outbox delivery still needs recipient/provider-level
deduplication and unknown-send recovery. Do not claim exactly-once external sends.

File/signature/export links are leases, not perpetual authorisation. Check scope
again before issuance and record the maximum exposure window. Current signed
file links last ten minutes and can survive revocation until expiry; solving
that gap requires a deliberate delivery design, not an inaccurate UI promise.

## Legal content and provider boundary

No comprehensive government “compliance API” was verified. Government websites
and registers provide authoritative material, not automatic permission to scrape,
rehost or call a supported API. No court, child-support, police, school, health
or legal-provider credential/integration is created by these documents.

Start with an explicit repository-controlled source/content registry. Each
guidance item/policy pack must have jurisdiction/topic/entity scope, authoritative
citations, compilation/commencement, reviewer and validity/review windows. A
future provider adapter additionally needs official API documentation, lawful
purpose, approved credentials/contract, processor/residency/retention approval,
bounded requests and verified failure behaviour. Never send real family data
just to discover a provider's capabilities.

Candidate lifecycle: `draft -> source_checked -> legally_reviewed ->
product_security_reviewed -> approved -> active -> suspended/superseded`.
Missing signatures/approval do not count as active. Assign the human roles
before exposing legal recommendations. A source update creates a candidate
diff/review, not a permission change. Keep historical content versions bound to
recorded decisions. If a pack expires, explain the unavailable guidance and
link safe official information; do not fabricate a legal answer or invalidate
the family's existing court orders.

## Rollout and migration boundaries

1. Add nullable/incomplete-state storage without guessing existing values;
   preserve applied migration checksums and restricted DB-role access.
2. Add canonical bootstrap/options/residence contracts and tested persistence;
   support old/new mobile versions during the declared rollout window.
3. Deliver real family authority/safety and care-context declarations/review;
   distinguish generic workspaces and do not reuse owner removal as legal review.
4. Gate regional capabilities server-side; require explicit setup on existing
   accounts, with safe recovery/support. Old clients must get actionable
   `setup_required` behaviour rather than seeing fabricated Australian defaults.
5. Activate each reviewed regional pack only after the relevant release gates
   and native acceptance. Keep unsupported features visibly unavailable.

This plan does not approve a live schema migration, production rollout, data
deletion or account removal. Use forward-only repository-owned migrations,
isolated PostgreSQL testing and the existing named approval boundaries when
implementation occurs. Application code, migrations and OpenAPI are unchanged
by this research task.
