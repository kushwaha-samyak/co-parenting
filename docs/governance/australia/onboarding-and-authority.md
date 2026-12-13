# Onboarding, family authority and access changes

Status: confirmed location requirements with **proposed** implementation journeys.
Read the [business contracts](../../business-rules.md) and
[jurisdiction research](law-and-jurisdictions.md). None of these new controls is
claimed as deployed by this documentation task.

## Collect two different contexts

| Context | Required values | Purpose and permitted audience |
| --- | --- | --- |
| Adult residence | Country and state/territory or the country's equivalent subdivision | The adult's declared usual residence for personal regional notices and support. Account-private; never automatically disclose it to the other parent, directory, invitations or notification payloads. |
| Family care jurisdiction | Country and state/territory where the child usually lives, plus a review path for multiple/disputed places | Initial context for family guidance and applicable-policy review. Shared only with currently authorised family participants; it must not reveal a protected address or automatically establish the court's jurisdiction. |

Use normal human labels: “Where do you usually live?” and “Where does your child
usually live?” Explain the separate purposes. State that this is a declaration,
not legal verification. Ask no street address, postcode, GPS permission, travel
tracking, IP geolocation, citizenship, passport or immigration status at signup.
Do not substitute identity-provider locale, device region or server region.

Country/state must be explicitly selected; neither Australia nor a state is
silently accepted as a default. Canonical storage should use ISO country and
subdivision identifiers from a versioned server-owned catalogue. The UI displays
names, not raw codes. For countries without the relevant subdivision, require an
explicit “No state/region applies” catalogue value with a reason/type; do not
force a fabricated state or treat an empty string as completed onboarding.

Initial reviewed Australian subdivision set:

| Code | Display name |
| --- | --- |
| AU-NSW | New South Wales |
| AU-VIC | Victoria |
| AU-QLD | Queensland |
| AU-WA | Western Australia |
| AU-SA | South Australia |
| AU-TAS | Tasmania |
| AU-ACT | Australian Capital Territory |
| AU-NT | Northern Territory |

External territories and a child usually living outside Australia need an honest
unsupported/review path, not a forced mapping to one of these eight. Adult
residence can be overseas without automatically revoking collaboration. The
availability of AU family guidance is a supported-product decision, not a ruling
on statutory jurisdiction. The exact AU-connection/admission policy remains a
review gate; do not invent an Australian citizenship/residency entitlement.

Children in different jurisdictions need child/matter-specific contexts. Show
“More than one place / unsure” and route to review. The shared context can be
`review_required`; neither parent wins a dispute by being first to select a
state. Do not turn an unresolved legal choice into acceptance of invented facts.

## First adult's journey

1. **Authenticate:** verify the provider subject and session; create a private
   account. Sign-in alone grants no family/child data access. Keep Help, Quick
   exit, sign-out and safe retry reachable throughout onboarding.
2. **Residence:** require explicit country/state selection. Explain that the
   other parent will not see personal residence through this field. Validate the
   country/subdivision pair server-side and retain safe input on failure.
3. **Privacy and terms:** present the current relevant notices. Record terms
   acceptance separately from optional data processing/sharing consent. Signup
   must not assert that both parents have agreed to anything or that the adult
   has authority to provide every kind of child data.
4. **Family setup:** create a private family candidate and declare care
   country/state. Collect minimum child details only when needed for that
   journey; ordinary signup does not need a child's full legal identity or DOB.
   “No order”, “order exists”, “unsure” are evidence-context declarations, not
   prompts to upload every legal document immediately.
5. **Safety check:** explain that protection/contact restrictions may limit
   invitations or communications. Supply a private review/report channel. Do
   not require confronting the other parent to access safety help.
6. **Authority and invitation:** apply the approved parent-authority onboarding
   policy, then permit a bounded invitation only when contact is allowed. An
   invitation does not establish parentage or grant access before acceptance.
   Avoid global discoverability by default; current directory behaviour is a
   [release gap](../../architecture/privacy-security.md#remaining-release-gates).
7. **Confirm outcome:** persist the allowed declarations and versioned review
   state. Reopen the actual server result. Clearly distinguish “your details
   saved”, “family setup pending” and “collaboration available”. Never say
   “legally verified family” from self-declaration.

Completion requires persisted residence and an explicit care-context declaration
or persisted review-required exception. Full shared collaboration additionally
requires current membership, the approved authority/safety state and capability
policy. A review-required case may have access to personal setup/help; it must
not receive substantive regional legal conclusions or unauthorised family data.

## Invited adult's journey

Authenticate independently; do not share accounts. Verify the invitation targets
that verified identity under the existing email/subject binding. Require the
adult's own residence even if the other parent already completed theirs. Show
only invitation information the recipient may safely receive; do not reveal the
inviter's private residence, protected location, child medical records or order
contents before lawful membership/disclosure.

Explicit acceptance creates the appropriate membership instance only after
current invitation, expiry, revocation, contact and authority checks. It does not
mean agreement to the schedule, parenting plan, uploaded documents, optional
Moments sharing or legal characterisation of the family. The second adult reviews
the declared care context. Agreement can confirm that shared declaration;
disagreement records `review_required` and limits affected guidance/actions.
Do not use the group's creator/owner flag as proof of superior parental rights.

An accepted generic workspace invitation must not silently become parent
membership. If the implementation cannot distinguish those domains, keep
real-family collaboration unavailable until the authority increment exists.

## Current permission decision

Every disclosure and command must establish:

```text
verified personal session
  -> current family membership instance
  -> child/matter/resource scope
  -> reviewed authority for this decision or disclosure
  -> current contact restrictions and relevant consent
  -> supported policy/capability and personal entitlement
  -> expected version + approved command identity
```

No term in this chain is supplied as trusted authority by a request field, UI
choice, AI output, identity-provider email match or previous membership. Refuse
the affected operation if a required check is unknown/unavailable. Use safe
unavailable responses for foreign objects. Notifications, workers, exports and
signed-file release must make the same current checks.

| Operation | Required authority | Inadequate substitute |
| --- | --- | --- |
| Edit own residence | Verified account owner; valid catalogue values | Group owner editing the other adult's profile |
| Propose/change care context | Current relevant family participant; versioned review process | Most recent profile location, GPS or unilateral legal assertion |
| Send message/invitation | Current authorised membership and permitted contact channel | Email address known; pending invite; expired protection review |
| Decide a swap | Exact other authorised parent and current plan/version | Any group member; requester; account subscription |
| Apply a parenting document | Authorised reviewer/action under approved policy; current version and safety check | Extracted text, uploaded scan, later timestamp alone |
| Read child health information | Current relevant authority, scope, consent/legal basis, entitlement | Biological-parent claim; Advanced payment alone |
| Share a Moment | Current two-parent product consent plus safety/privacy requirements | Membership or generic source-file upload |
| Grant a professional/support access | Approved purpose, scope, expiry and authority | Invite as another parent; internal support job title |
| Remove/restrict a family parent | Approved access-review policy and recorded decision; immediate protective restriction only through the approved safety path | Generic workspace owner, claimed abandonment or country change |

“Two-parent consent” for a product feature is a product safety rule, not a claim
that every legal decision always requires two parents. Where an order or lawful
representative changes the decision scope, require an approved supported flow;
do not invent consent by silently dropping an absent parent.

## Residence and jurisdiction changes

**Adult moves or travels:** travel is not necessarily a change in usual residence.
Let an adult edit their own declaration with a clear effective date; retain only
necessary history under the approved retention schedule. Do not notify the other
parent of the private country/state. Do not alter care schedules, authority,
orders, shared jurisdiction or account status as a side effect. If a new location
changes applicable processing/contract rules, return a scoped review state and
safe recovery rather than automatic permanent removal.

**Child relocates or shared context changes:** create a versioned proposal tied
to the current context and relevant child/matter. Record the reason category and
supporting evidence only where necessary. Recheck current restrictions; do not
send prohibited invitations to “obtain agreement”. A qualified review resolves
legal uncertainty. Commit an approved change with its audit and command result
atomically. Keep old rules/version for historical records; do not reinterpret
past messages using new law. Never treat this workflow as legal permission to
relocate. [F09](sources.md#f09).

**Parents disagree:** retain each necessary declaration with restricted access;
mark the shared context disputed. Freeze the affected legal recommendations or
consequential change. Continue only independently authorised safe functions.
Never rank parents, select a winner by group ownership, or disclose one parent's
private allegation to the other automatically.

## Departure, responsibility disputes and removal

These are distinct transitions with different effects:

| Event | Permitted product effect | Must not imply |
| --- | --- | --- |
| Adult stops using the app | No synthetic consent; retain records only under the approved schedule | Abandonment, waiver of legal rights or changed care |
| Adult leaves a generic workspace | Revoke that membership's current grants under the workspace contract | End of parental responsibility or deletion of the other adult's records |
| Adult requests to leave family collaboration | Confirm scope; preserve own rights-request/recovery path; apply reviewed exit policy | Waiver of responsibilities, court standing or automatic plan changes |
| Other adult alleges abandonment or renunciation | Receive a private review request and assess any immediate safety need | Proof of the allegation or permission for the reporter to erase access |
| Protection concern/order received | Apply approved temporary protective restrictions while human review checks evidence and scope | A final legal finding against either adult |
| Reviewed access decision becomes effective | Revoke exactly the permitted memberships/capabilities and notify only through safe permitted channels | Erasure of legal history, discharged support or universal legal incapacity |
| Authority/order changes or appeal succeeds | Review current evidence and restore only explicitly approved capabilities/new grants | Revival of all old file shares or blind rollback of intervening records |

Proposed review lifecycle: `requested -> triaged -> evidence_review -> decision
recorded -> effective -> appealed/reviewed`. A protective temporary restriction
has its own scope, reviewer, review deadline and lawful basis; it cannot become
an indefinite unexplained ban. Product/security/legal owners must approve the
criteria, decision makers, target times, notification exceptions and appeal path
before shipping the workflow. No staff identity or reviewed service is assumed
to exist today. Unsupported cases remain explicitly unavailable.

Revoke active access, refresh capability/session state and cancel or reauthorise
pending disclosure jobs. Server checks protect against old tokens and stale
mobile screens. Keep the existing signed-link maximum-lifetime limitation
visible; a fresh deny cannot recall a file already downloaded or a still-valid
issued URL. Account deletion, record retention and family access removal are
separate operations with separate evidence and authorisation.

## Interrupted and existing-account journeys

- Missing fields on an existing account mean `setup_required`, not an automatic
  Australian location or legal ineligibility. Require completion through an
  upgrade path, without fabricating values or erasing lawful access rights.
- Partial setup persists completed permissible fields; incomplete state never
  counts as collaboration authority. A second device/relogin reads actual state.
- A timeout after submit is an unknown outcome. Recover/retry the same approved
  command; never create a new invitation, review or jurisdiction change blindly.
- Account/family switching cancels or ignores old requests and clears sensitive
  caches. Reevaluate onboarding for the selected family and the current adult.
- Show explicit loading, invalid pair, unsupported country, disputed jurisdiction,
  stale version, revoked invitation, denied access, service outage and retry
  states. Help/Quick exit and safe account recovery remain reachable.
- Both iOS and Android must pass the real selection, keyboard, accessibility,
  persist/reopen, invite/disagreement and revoked-scope journeys separately.
