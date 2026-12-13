# India onboarding, family authority and access changes

Status: confirmed location requirements with **proposed** implementation
journeys. Read the [business contracts](../../business-rules.md) and
[law and jurisdictions](law-and-jurisdictions.md). Nothing here is claimed as
deployed.

## Collect two different contexts

| Context | Required values | Purpose and audience |
| --- | --- | --- |
| Adult residence | Country, and state or union territory when the country is India | The adult's declared usual residence for personal regional notices and support. Account-private; never shown to the other parent, directory, invitations or notification payloads. |
| Family care location | Country, and state or union territory where the child usually lives, plus a path for several or disputed places | Starting context for family guidance and policy review. Shared only with currently authorised participants. It must not reveal a protected address or establish a court's jurisdiction. |

Use plain labels: "Where do you usually live?" and "Where does your child usually
live?" State that this is a declaration, not legal verification. Do **not** ask
at signup for a street address, PIN code, GPS permission, IP geolocation,
Aadhaar or other national ID, passport, citizenship, immigration status,
religion, caste or community. Do not substitute identity-provider locale, device
region or server region.

Country and state must be chosen explicitly. India is not silently the default.
Store ISO 3166-2 codes (for example `IN-MH`) from a versioned server-owned
catalogue; show names. For a country with no relevant subdivision, require an
explicit catalogue value "No state or region applies" with a type; never store an
empty string as completed onboarding.

The supported India set is the 28 states and 8 union territories in
[law and jurisdictions](law-and-jurisdictions.md#states-and-union-territories).
A child usually living outside India, or in a disputed area, needs an honest
unsupported or review path. Adult residence can be overseas without revoking
collaboration. Offering India guidance is a supported-product decision, not a
ruling on a court's jurisdiction. Do not invent a citizenship or residency
entitlement.

Show "More than one place / unsure" for children in different places and route
to review. A shared context can be `review_required`; neither parent wins a
dispute by selecting a state first.

## First adult's journey

1. **Authenticate.** Verify the provider subject and session, create a private
   account. Sign-in grants no family or child data. Keep Help, Quick exit,
   sign-out and safe retry reachable throughout.
2. **Residence.** Require explicit country and state. Explain that the other
   parent will not see it. Validate the pair server-side and keep input on
   failure.
3. **Privacy notice and terms.** Present the notice in English and in the user's
   chosen language from the languages the app supports. Record terms acceptance
   separately from optional processing. Do not assert that both parents agreed or
   that this adult may provide every kind of child data.
4. **Family setup.** Create a private family candidate and declare the care
   location. Collect minimum child details only when needed; signup does not need
   a child's full legal name, date of birth or documents. "No order", "order
   exists" and "unsure" are context declarations, not prompts to upload orders.
5. **Parental consent for child data.** Because the DPDP Rules require verifiable
   parental consent for processing a child's data from 13 May 2027, record who
   gave consent, for which child, which purpose, and under which notice version.
   Do not claim consent verified by a method that is not approved. [I11](sources.md#i11)
6. **Safety check.** Explain that protection or contact restrictions may limit
   invitations or messages. Offer a private report channel. Do not require
   confronting the other parent to reach safety help.
7. **Authority and invitation.** Apply the approved parent-authority policy, then
   allow a bounded invitation only when contact is allowed. An invitation does
   not prove parentage or grant access before acceptance. Avoid global
   discoverability by default.
8. **Confirm the outcome.** Persist allowed declarations and review state, then
   reopen the server result. Distinguish "your details saved", "family setup
   pending" and "collaboration available". Never say "legally verified family".

Completion needs persisted residence and either an explicit care-location
declaration or a persisted review-required exception. Full collaboration also
needs current membership, approved authority and safety state, and capability
policy. A review-required case may use personal setup and help but gets no
substantive regional legal conclusions or unauthorised family data.

## Invited adult's journey

Authenticate independently; accounts are never shared. Verify the invitation
targets that verified identity. Require the adult's own residence even if the
other parent finished theirs. Show only invitation details the recipient may
safely see: not the inviter's residence, a protected location, a child's health
record or order contents.

Explicit acceptance creates the membership instance only after current
invitation, expiry, revocation, contact and authority checks. It does not mean
agreement to a schedule, plan, upload, Moments sharing or any legal
characterisation. The second adult reviews the declared care location;
disagreement records `review_required`. The group creator or owner flag is never
proof of superior parental rights.

A generic workspace invitation must not silently become parent membership. If the
implementation cannot tell these apart, keep real-family collaboration
unavailable until the authority increment exists.

## Current permission decision

Every disclosure and command establishes:

```text
verified personal session
  -> current family membership instance
  -> child/matter/resource scope
  -> reviewed authority for this decision or disclosure
  -> current contact restrictions and relevant consent
  -> supported policy/capability and personal entitlement
  -> expected version + approved command identity
```

No link in this chain may come from a request field, UI choice, AI output,
identity-provider email match or earlier membership. If a required check is
unknown, refuse the operation. Foreign objects get the same safe "unavailable"
response. Notifications, workers, exports and signed-file release make the same
current checks.

| Operation | Required authority | Inadequate substitute |
| --- | --- | --- |
| Edit own residence | Verified account owner; valid catalogue values | Group owner editing the other adult's profile |
| Propose or change care location | Current family participant; versioned review | Latest profile location or unilateral legal claim |
| Send message or invitation | Current membership and a permitted contact channel | Known email; pending invite; expired protection review |
| Decide a swap | The exact other authorised parent, on the current plan version | Any group member; the requester; a subscription |
| Apply a custody or parenting document | Authorised reviewer under approved policy; current version and safety check | Extracted text; scan; later timestamp alone |
| Read child health information | Current authority, scope, consent or legal basis | Biological-parent claim; payment alone |
| Share a Moment | Current two-parent product consent plus safety and privacy checks | Membership or a generic upload |
| Grant professional or support access | Approved purpose, scope, expiry and authority | Inviting as another parent; support job title |
| Remove or restrict a parent | Approved access-review policy with a recorded decision; immediate protective restriction only through the safety path | Workspace owner; claimed abandonment; moving state or country |

"Two-parent consent" for a feature is a product safety rule, not a claim that
every legal decision needs two parents. Where an order or guardian changes the
decision scope, require an approved supported flow. Do not invent consent by
silently dropping an absent parent.

## Residence and location changes

**Adult moves or travels.** Travel is not a change of usual residence. Let the
adult edit their own declaration with an effective date; keep only necessary
history under the approved retention schedule. Never notify the other parent of
the private state. Do not change schedules, authority, orders or account status
as a side effect. Return a scoped review state rather than a permanent removal.

**Child relocates (within or outside India).** Create a versioned proposal tied
to the current context and the relevant child. Record a reason category and
evidence only where necessary, recheck restrictions, and never send a prohibited
invitation "to obtain agreement". A qualified review settles legal uncertainty.
Commit an approved change with audit and command result atomically. Old versions
stay with historical records. This workflow is never legal permission to
relocate or travel.

**Parents disagree.** Retain each necessary declaration with restricted access,
mark the shared context disputed, freeze affected legal recommendations, and keep
independently authorised safe functions running. Never rank parents or disclose
one parent's private allegation to the other.

## Departure, disputes and removal

| Event | Permitted product effect | Must not imply |
| --- | --- | --- |
| Adult stops using the app | No synthetic consent; keep records only under the schedule | Abandonment or waiver of rights |
| Adult leaves a generic workspace | Revoke that membership's grants | End of parental responsibility |
| Adult asks to leave family collaboration | Confirm scope; keep own rights-request path; apply reviewed exit policy | Waiver, loss of standing or plan changes |
| Other adult alleges abandonment | Private review request; assess immediate safety | Proof, or permission to erase access |
| Protection or restraining order received | Temporary protective restriction while a human reviews scope | A final finding against either adult |
| Reviewed access decision takes effect | Revoke exactly the permitted capabilities; notify by safe channels | Erasure of legal history |
| Order changes or appeal succeeds | Review evidence; restore only approved capabilities | Revival of old shares |

Review lifecycle: `requested -> triaged -> evidence_review -> decision recorded
-> effective -> appealed/reviewed`. A temporary protective restriction has its own
scope, reviewer, deadline and basis and never becomes an unexplained ban.
Product, security and legal owners must approve the criteria, decision makers,
target times, notification exceptions and appeal path before shipping it. No
staff identity or reviewed service is assumed to exist today. Revoke access,
refresh capability state, and cancel or reauthorise pending jobs. The ten-minute
signed-link window stays visible: a fresh deny cannot recall a file already
downloaded. Account deletion, record retention and access removal are separate
operations with separate approval.

## Interrupted and existing-account journeys

- Missing fields on an existing account mean `setup_required`, not an automatic
  India location or ineligibility.
- Partial setup persists completed permissible fields and never counts as
  authority. A second device reads actual server state.
- A timeout after submit is an unknown outcome; retry the same approved command,
  never a new invitation or change.
- Switching family or account cancels old requests and clears sensitive caches.
- Show explicit loading, invalid pair, unsupported country, disputed location,
  stale version, revoked invitation, denied access, outage and retry states.
- iOS and Android each pass real selection, keyboard, accessibility, language
  switch, persist and reopen, invite and disagreement, and revoked-scope journeys.
