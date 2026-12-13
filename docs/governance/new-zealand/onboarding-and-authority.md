# New Zealand onboarding, family authority and access changes

Status: confirmed location requirements with **proposed** journeys. Read the
[business contracts](../../business-rules.md) and
[law and jurisdictions](law-and-jurisdictions.md). Nothing here is claimed as
deployed.

## Collect two different contexts

| Context | Required values | Purpose and audience |
| --- | --- | --- |
| Adult residence | Country, and region when the country is New Zealand | The adult's declared usual residence for personal notices and support. Account-private; never shown to the other parent, directory, invitations or notification payloads. |
| Family care location | Country, and region where the child usually lives, plus a path for several or disputed places | Starting context for guidance and policy review. Shared only with current authorised participants. It never reveals a protected address or establishes court jurisdiction. |

Use plain labels: "Where do you usually live?" and "Where does your child usually
live?" Say it is a declaration, not legal verification. Do **not** ask at signup
for a street address, postcode, GPS, IP geolocation, passport, driver licence or
IRD number, immigration status, ethnicity, iwi or religion. Do not substitute
identity-provider locale, device region or server region.

Country and region are chosen explicitly. New Zealand is never a silent default.
Store ISO 3166-2 codes (for example `NZ-AUK`) from a versioned catalogue and show
names with macrons intact (for example Manawatū-Whanganui). Store all names as
UTF-8 and never strip macrons. A country with no relevant subdivision gets an
explicit "No state or region applies" value, never an empty string.

The supported set is the 16 regions and the Chatham Islands Territory in
[law and jurisdictions](law-and-jurisdictions.md#regions-and-territories). Tokelau,
Cook Islands, Niue and a child usually living overseas need an honest
unsupported or review path. Adult residence can be overseas without revoking
collaboration. Do not invent a citizenship or residency entitlement. "More than
one place / unsure" routes to review; neither parent wins by selecting first.

## First adult's journey

1. **Authenticate.** Verify the provider subject and session, create a private
   account. Sign-in grants no family or child data. Help, Quick exit and sign-out
   stay reachable throughout.
2. **Residence.** Require explicit country and region. Explain the other parent
   will not see it. Validate the pair server-side and keep input on failure.
3. **Privacy and terms.** Show the privacy statement and terms. Record acceptance
   separately from optional processing. When information is collected from
   someone other than the person it is about, such as a parent entering the other
   parent's or a child's details, the notice duty in IPP 3A means the operator
   must tell that person how their data was obtained. [N07](sources.md#n07)
4. **Family setup.** Create a private family candidate and declare the care
   location. Collect minimum child details only when needed. "No order", "order
   exists" and "unsure" are declarations, not prompts to upload orders.
5. **Safety check.** Explain that protection orders or safety orders may limit
   invitations and messages. Offer a private report channel. Do not require
   confronting the other parent to reach safety help.
6. **Authority and invitation.** Apply the approved authority policy, then allow a
   bounded invitation only when contact is allowed. An invitation does not prove
   guardianship or grant access before acceptance. No global discoverability by
   default.
7. **Confirm the outcome.** Persist the allowed declarations and review state, then
   reopen the server result. Distinguish "your details saved", "family setup
   pending" and "collaboration available". Never say "legally verified".

A review-required case may use personal setup and help but gets no substantive
legal conclusions or unauthorised family data.

## Invited adult's journey

Authenticate independently. Verify the invitation targets that verified identity.
Require the adult's own residence. Show only what the recipient may safely see,
never the inviter's residence, a protected location, health records or order
contents. Acceptance creates the membership instance only after current
invitation, expiry, revocation, contact and authority checks. It does not mean
agreement to a schedule, plan, upload or legal characterisation. Disagreement
about the care location records `review_required`. The group owner flag never
proves superior rights.

The invited adult is told, in the invitation or at first sign-in, what the
inviting parent entered about them, in line with IPP 3A. A generic workspace
invitation must not silently become guardian membership; if the code cannot
tell them apart, keep real-family collaboration unavailable.

## Current permission decision

```text
verified personal session
  -> current family membership instance
  -> child/matter/resource scope
  -> reviewed authority for this decision or disclosure
  -> current contact restrictions and relevant consent
  -> supported policy/capability and personal entitlement
  -> expected version + approved command identity
```

No link comes from a request field, UI choice, AI output, email match or earlier
membership. Unknown means refuse. Notifications, workers, exports and file release
make the same checks.

| Operation | Required authority | Inadequate substitute |
| --- | --- | --- |
| Edit own residence | Verified account owner | Group owner editing the other adult |
| Propose or change care location | Current participant; versioned review | Latest profile location or unilateral claim |
| Send message or invitation | Current membership; permitted contact channel | Known email; pending invite |
| Decide a swap | The exact other authorised parent, on the current plan version | Any member; subscription |
| Apply a parenting order or agreement | Authorised reviewer under approved policy | Extracted text; scan; timestamp |
| Important decision (education, health, residence, name) | Guardian authority for that child and topic | Day-to-day carer status alone |
| Read child health information | Current authority, scope, legal basis | Parent claim; payment |
| Share a Moment | Current two-parent product consent plus safety checks | Membership; generic upload |
| Remove or restrict a guardian | Approved access-review decision; protective restriction only via the safety path | Workspace owner; claimed abandonment; moving overseas |

"Two-parent consent" for a feature is a product safety rule, not a claim that
every legal decision needs both guardians. Do not invent consent by silently
dropping an absent guardian.

## Location changes

**Adult moves or travels.** Travel is not a change of usual residence. The adult
edits their own declaration with an effective date; history is kept only under the
approved schedule. Never notify the other parent of the private region. No change
to schedules, authority or orders as a side effect.

**Child relocates, or a parent proposes moving overseas.** Create a versioned
proposal tied to the current context. Recheck restrictions and never send a
prohibited invitation to obtain agreement. A qualified review resolves legal
uncertainty. The proposal is never legal permission, passport consent or a Hague
outcome. Old versions stay with history.

**Parents disagree.** Keep each declaration with restricted access, mark the
context disputed, freeze affected recommendations, keep independently authorised
safe functions running. Never rank parents.

## Departure, disputes and removal

| Event | Permitted product effect | Must not imply |
| --- | --- | --- |
| Adult stops using the app | No synthetic consent; retain only under the schedule | Abandonment or waiver |
| Adult leaves a generic workspace | Revoke that membership's grants | End of guardianship |
| Adult asks to leave collaboration | Confirm scope; keep own rights path; apply reviewed exit policy | Waiver or plan change |
| Other adult alleges abandonment | Private review request; assess immediate safety | Proof, or permission to erase access |
| Protection or safety order reported | Temporary scoped restriction pending human review | A final finding |
| Reviewed decision takes effect | Revoke exactly the permitted capabilities; notify safely | Erasure of history |
| Order changes or appeal succeeds | Review evidence; restore only approved capabilities | Revival of old shares |

Review lifecycle: `requested -> triaged -> evidence_review -> decision recorded
-> effective -> appealed/reviewed`. Temporary restrictions carry scope, reviewer,
deadline and basis. Product, security and legal owners approve criteria, decision
makers, times and appeal before shipping. No reviewer identity or service is
assumed. The ten-minute signed-link window stays visible. Account deletion,
retention and access removal are separate operations with separate approval.

## Interrupted and existing-account journeys

- Missing fields mean `setup_required`, never a New Zealand default.
- Partial setup persists permissible fields and never counts as authority.
- A timeout after submit is unknown; retry the same command.
- Switching accounts cancels old requests and clears sensitive caches.
- Show loading, invalid pair, unsupported country, disputed location, stale
  version, revoked invitation, denied access, outage and retry states.
- iOS and Android each pass real selection, keyboard, screen reader, persist and
  reopen, invitation and disagreement, and revoked-scope journeys.
