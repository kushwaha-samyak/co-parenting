# Privacy, records, safety and operating governance

Status: development requirements/proposed operating controls, with legal
applicability and retention periods still subject to the named review gates.
Read [privacy/security boundaries](../../architecture/privacy-security.md),
[business contracts](../../business-rules.md) and [legal research](law-and-jurisdictions.md).
This reference adds no surveillance or automated consequential decisions.

## Privacy accountability and lawful purposes

Identify the operating legal entity, data controller/APP entity status, relevant
establishments and actual services before launch. Assess Commonwealth Privacy
Act coverage, health-service/data exceptions, state health/privacy laws,
government contracts and overseas recipients. The app adopts data-minimisation,
security, rights and transparency requirements as product controls while
applicability is assessed; it must not market unresolved coverage as certified
legal compliance. [P01](sources.md#p01).

Create a reviewed privacy impact assessment covering family violence, child
data, contact discovery, location declarations, shared records, private wellbeing,
AI/voice, files/exports and support access. Record purpose and legal basis for
each processing/disclosure. A parent's registration cannot supply the other
adult's consent, the child's blanket consent, or permission to disregard an
order. Optional consent must be separate, understandable, specific and capable
of withdrawal; essential service processing must use an accurately assessed
basis rather than a coerced optional checkbox.

The collection notice explains who collects, purposes, required/optional fields,
consequences of not providing them, usual recipients, overseas handling where
applicable, access/correction and complaint routes. A country/state declaration
must explain its personal versus family scope. Do not promise location secrecy
while displaying the same personal value to the other parent elsewhere.

## Data inventory and disclosure matrix

| Category | Collection/purpose | Default access/disclosure | Retention decision needed |
| --- | --- | --- | --- |
| Adult residence | Country/subdivision only; regional personal guidance/notices | Account owner and specifically authorised reviewed support function; no other-parent/directory projection | Current declaration; minimal justified history; deletion/correction treatment |
| Family care context | Country/subdivision or multi/uncertain declaration per child/matter | Current permitted family participants; restriction-aware safe projection | Current and necessary historical decision context |
| Child identity | Minimum nickname/reference and necessary age information for a delivered feature | Current permitted child-specific authority | Avoid full DOB/legal identity until justified; assess capacity and representative rights |
| Identity/session | Verified subject/contact and secure credentials | Account owner; identity processing; no credential sharing | Session lifetime, revocation, device-loss and deletion limits |
| Messages and approved care decisions | Immutable authored records and required provenance | Currently authorised participants; restricted exports where lawful | Evidence value, legal obligations and preservation must be balanced with minimisation; no invented permanent-retention rule |
| Court/protection/plan documents | Only necessary sources for a specific reviewed purpose | Owner-private initially; separately reviewed recipient/access scopes | Operative and superseded versions; legal restrictions, holds and necessary retention |
| Health/prescription/dose information | Record prescribed information under current product scope | Child-specific authority, legal basis and personal entitlement; no diagnostic AI | Jurisdiction/service-specific health retention and access rules; not one national duration |
| Moments/media | Only after required two-parent product consent and sanitisation | Explicit approved audience; controlled download/privacy settings | Consent withdrawal, shared copies, derivatives and metadata |
| Private wellbeing/drafts | Personal reflection/draft-first assistance | Account-private; never automatically shared with other parent or used to rank them | Prefer transient processing; explicit approved provider/recovery retention |
| Voice/imports | Only approved dictation or lawfully authorised imported material | Purpose-scoped processing; provider disclosure only after approval | Raw audio/email, transcription, attachments and temporary copies need separate windows |
| Audit/support/incident data | Minimum proof of authorised decisions and operational handling | Restricted role/purpose; never generic group access | Specific review, expiry and legal-preservation requirements |
| Telemetry/queues/exports/backups | Operationally necessary minimum metadata/references | Existing approved operators/processors only | Include retries, dead letters, download leases, replicas and backup expiry |

Do not use private drafts, support reports, location, late responses, dose logs
or payment data to score/rank parents or infer fitness. No read receipts,
location monitoring, hidden contact attempts or child accounts. Stripping EXIF
from approved Moments is distinct from retaining immutable original legal files.

## Parent and child access rights

Privacy access, family collaboration and entitlement are separate decisions.
Under the APP framework, access/correction rights have conditions and exceptions;
a request for one's information is not automatic access to every other person's
information in the same file. APP 12 distinguishes the 30-day agency response
rule from an organisation's reasonable-period standard. Do not invent a universal
30-day statutory deadline for every private-app rights request.
[P01](sources.md#p01).

The rights-request workflow verifies the requester without routine government-ID
collection, identifies scope and applicable deadline, checks representation,
child capacity/authority and safety, redacts third-party information, records
any lawful refusal/alternative and delivers securely. Provide complaint and
review paths and the relevant regulator where applicable. Do not charge an
unreviewed fee or reveal a protected location to fulfil another person's request.

For shared records, preserve the original authored fact and append a correction
where the record contract requires history. Separate contested opinion,
inaccurate account/profile data and a legally restricted disclosure; “immutable”
must not become an excuse to ignore applicable correction/access obligations.
An approved legal process may require a different handling decision; record it
with scope and restricted evidence instead of silently rewriting a sent message.

## Retention, deletion and preservation

APP 11.2 requires reasonable destruction/de-identification steps when covered
information is no longer needed, subject to the provision's conditions and legal
retention exceptions. Immutability, auditability and hashing do not by themselves
authorise indefinite retention. [P01](sources.md#p01).

Before real-data release approve a schedule **per category and applicable law**:
purpose/basis, retention trigger/duration, primary/derived copies, access owner,
deletion/de-identification method, exceptions and user-facing explanation. Do not
copy clinical “7 years/age 25” rules into every family message or health note;
health-record applicability and required periods must be separately sourced.
No numeric legal retention period is approved by this research.

Distinguish:

1. **Hide/remove from an app library:** changes visibility; it may retain bytes.
2. **Leave/revoke membership:** ends current app permissions, not parenthood or
   another participant's record rights.
3. **Delete personal account:** identity/service lifecycle, with assessed record
   retention, shared authorship, rights requests and holds.
4. **Erase/de-identify data:** a verified lifecycle across primary stores,
   indexes, source files, derived previews, imports, queues, temporary devices,
   providers and expiry of relevant backup copies.
5. **Preserve for a lawful purpose:** a scoped documented hold with basis,
   authorised requester, review/expiry, access limits and release procedure.

Do not let a co-parent create a permanent legal hold merely by selecting “court
case”, delete someone else's immutable history, or use a deletion request to
rewrite evidence. Verify any compulsory process and data scope before disclosure
or preservation; restrict and record privileged support handling. Never promise
immediate certified erasure when issued links, downloads, backups or legal
obligations prevent it. Existing infrastructure backups remain separately owned;
this work neither adds nor disables backup plans.

## Safe contact, consent and evidence

Protection restrictions must apply to more than messaging: directory visibility,
invitations, profile/photo disclosure, presence signals, calendar locations,
school material, files, notification previews, account recovery, exports and
support responses. A member must not infer a protected person's new country/state
from a region-specific alert or legal-content suggestion.

Handle safety concerns privately, with minimal necessary evidence and approved
triage. Do not notify the alleged unsafe adult automatically; notification itself
can be prohibited or dangerous. Provide a safe complaint/appeal path without
requiring direct co-parent contact. A temporary protective decision is distinct
from a final access/legal finding. Apply [the access lifecycle](onboarding-and-authority.md#departure-responsibility-disputes-and-removal).

Court/protection documents require provenance, relevant dates, scope and reviewed
interpretation. OCR/AI extraction yields candidates, not an authenticated order
or authority. Allow evidence disputes and supersession without erasing prior
versions. A hash proves a particular byte sequence has not changed relative to
the retained reference; it does not prove the original document was genuine,
complete, legally operative, served or admissible in a proceeding.

Do not publish identifying family-proceeding material through public pages,
social sharing or a public AI demonstration. Restricted export/court-use requests
need their own reviewed authority and disclosure purpose; generic file sharing
does not settle Part XIVB restrictions. [F01](sources.md#f01).

## Technology-facilitated abuse and child safeguarding

Apply eSafety's Safety by Design approach to foreseeable misuse: repeated
invitations, account discovery, coercive consent requests, malicious document
uploads, location inference, health-data misuse, weaponised exports and support
impersonation. Rate limits, bounded search, opt-in discoverability and private
reporting are product controls. They do not diagnose abuse or replace legal
classification. [P04](sources.md#p04), [P05](sources.md#p05).

Have reviewed instructions for immediate danger, threats and child-protection
concerns. Keep emergency assistance accessible, with location-appropriate
official resources; do not promise the app is monitored continuously or is an
emergency service. Do not add unverified telephone numbers to policy packs.
Check current official contact details at implementation/release and assign an
owner for keeping them current.

Reporting laws differ by role, harm, age, jurisdiction and exceptions; NT's
potentially broader duties are a specific unresolved review item. A trained
human must identify the applicable duty and safe reporting route. Do not require
co-parent agreement to meet a statutory reporting duty. AI may flag a concern
for an approved review path, never autonomously report, make a legal finding or
decide access removal. If the operation cannot meet its reporting/safety duties,
keep the affected real-data service unavailable.

## Processors, residency and AI

Australian hosting for sensitive real-family processing is a **product release
requirement**, not a claim that all private Australian apps are universally
required by one law to host every byte in Australia. APP 8/related accountability,
state/contractual rules and international transfers need feature-specific
assessment. [P01](sources.md#p01).

Inventory storage, replicas, backups, logs, CDN/signing, identity, email, push,
analytics, OCR, transcription, AI, support and subprocessors; include remote
support access and metadata. A region-labelled model endpoint does not prove
every processor/subprocessor, control plane, retention or human-access path is
Australian. Approve purpose, data categories, processing locations, contracts,
training use, retention/deletion, incident notification and audit evidence before
real family disclosure. Model-provider consent is not blanket approval for
court/protection/health information.

Current AWS development is in Mumbai. Synthetic family fixtures and developer
identity data must be distinguished; developer emails/names are still personal
data. Do not backfill real child/family data there. These documents approve no
live region move, provider connection or migration. The assistant remains
draft-first, and no legal-source model output becomes production policy.

## Incident response and privileged operations

Proposed operating sequence: detect -> contain scoped exposure -> preserve
necessary restricted evidence -> assess affected people/data and applicable
law -> decide and make required notifications -> remediate -> review. Name an
incident owner, privacy decision maker, security responder and safe communications
owner before launch; absence of those roles is a release blocker.

Under the covered federal NDB scheme, assess suspected eligible breaches
reasonably and expeditiously and take all reasonable steps to complete that
assessment within **30 days** under s 26WH. This is not permission to wait 30
days to contain a breach or a universal notification deadline. Where the
notification obligations arise, ss 26WK–26WL require the applicable steps as
soon as practicable, subject to the statutory scheme/exceptions. Other state,
health or contractual obligations may differ. [P01](sources.md#p01),
[QLD02](sources.md#qld02), [WA06](sources.md#wa06).

Notifications must avoid creating additional family-violence risk. Verify safe
contact channels and disclose only what is needed; no shared email list of
affected parents. Coordinate processor notices and any required regulator
notifications through reviewed instructions, without letting an internal approval
process excuse a statutory delay. Do not let a model decide whether notification
is legally required.

Operational logs follow the existing allowlist: method/registered route/status,
duration, request ID and safe static error metadata. Exclude personal
identifiers, locations, case narratives, tokens, documents, command bodies,
searches and signed URLs. An access-controlled legal/audit record is separate
from routine telemetry and needs its own minimum-data/retention policy.

Support access requires a verified staff role, specific case/purpose, limited
scope, expiry, audit and review. Prefer redacted metadata over document access.
No blanket “support admin can read all families” role or account impersonation.
Credential rotation, production rollout, live deletion/migration and other
hard-to-recover operations keep the repository's named approval requirements.
