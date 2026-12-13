# Australian governance reference

Research baseline: **13 December 2026**. Coverage: Commonwealth, New South Wales,
Victoria, Queensland, Western Australia, South Australia, Tasmania, Australian
Capital Territory and Northern Territory. This is a development reference, not
a legal opinion, compliance certification or evidence of deployed controls.

## How API developers use this reference

1. Read the [business contracts](../../business-rules.md) and the relevant
   [jurisdiction research](law-and-jurisdictions.md).
2. Trace the journey in [onboarding and authority](onboarding-and-authority.md),
   including denial, disagreement, overseas residence and recovery.
3. Use the [API and data design](api-and-data.md) for implementation planning.
   Its endpoint names and schemas are **proposed**, not implemented contracts.
   Change [OpenAPI](../../../api/openapi.yaml) with the implementation and generate
   consumers; do not advertise these proposed routes as available.
4. Apply [privacy, records and safety](privacy-records-and-safety.md) and prove
   the relevant [acceptance scenarios and release gates](delivery-and-assurance.md).
5. Follow citations to the [source register](sources.md) and check the provision,
   compilation, commencement, scope and exceptions before encoding a legal rule.
   A retrieved index is not proof that a provision is in force or applicable.

Use the existing modular Go API under `services/api`. These domains do not each
need a process, image, datastore or external API. No new paid service, legal-data
subscription, court integration or cloud backup is authorised by this reference.

## Decision status and precedence

| Label | Meaning | What developers may conclude |
| --- | --- | --- |
| Confirmed requirement | Owner's instructions in this task | Mandatory adult residence country/state and separate family care country/state; AU-first care coverage; no street address needed for signup |
| Sourced finding | Identified official text or guidance, with retrieval evidence | A research input; scope, dates, exceptions and individual circumstances still matter |
| Product requirement | Safety/engineering rule in the canonical business contracts | Implement the described control; it does not establish a person's legal status |
| Proposed design | API/model/workflow recommended here | Implement only as a complete tested slice with canonical contracts; no runtime availability implied |
| Review gate | Unresolved applicability, policy or professional decision | Keep the affected capability unavailable or informational; do not guess the answer |

Legislation and operative court/protection orders have legal authority; this
document does not decide their construction or conflicts. Product requirements
govern app behaviour and must not claim to override law. For repository facts,
current code/OpenAPI and dated verification take precedence over historical
diagrams. Resolve a policy conflict explicitly rather than creating silent
permissions. Assigned owner roles below are responsibilities to fill, not a
claim that named staff or a legal review service already exist.

## Essential conclusions

- An Australian state selection is **not** a complete choice-of-law decision.
  Parenting law, protection orders, health/privacy, recording and provider
  obligations can have different connecting factors. Record those contexts
  separately. See [jurisdiction research](law-and-jurisdictions.md).
- Equal treatment of the two adults in the app does not establish equal time,
  equal legal decision-making, parentage or permission to contact. The former
  federal presumption of equal shared parental responsibility was removed in
  2024. [F01](sources.md#f01), [F04](sources.md#f04).
- Moving overseas, inactivity, an assertion of abandonment, non-payment, or
  leaving the app must not automatically terminate parental responsibility,
  legal standing or account access. Australian proceedings have connection tests
  beyond one adult's current residence. Financial obligations can also continue
  across borders. [F01](sources.md#f01), [F10](sources.md#f10).
- The app supports coordination and records. It must distinguish a draft,
  in-app agreement, parenting plan and court order. An in-app confirmation is
  not a court order or an assurance of enforceability. Parenting plans can have
  legal significance; do not describe them as having no legal effect.
  [F01](sources.md#f01), [F02](sources.md#f02), [F03](sources.md#f03).
- Residence is private account information. The family's care jurisdiction is a
  separate declared context. Neither is GPS, citizenship, an immigration check,
  proof of parentage or permission to disclose a protected location.
- Default-deny disclosure and consequential actions when current authority cannot
  be established. Keep safe help, sign-out, recovery and approved personal
  rights-request channels available; a dispute must not become a coercive lockout.

## Governance API foundation — 13 December 2026

The [scoped declaration specification](../../specs/governance-declarations-v1.md)
and [dated evidence](../../verification/2026-12-13-governance-api.md) describe the
first implemented API slice. It saves private adult residence and private
membership-bound care declarations. It does not share/compare declarations,
verify parental authority, enable legal guidance or complete native signup.
The historical review below remains dated evidence; use the implementation
reference for later delivered behaviour.

## Current implementation gaps

Source review of `origin/main` at `0f576da`, with earlier review of `130c5d8`:

| Current evidence | Gap against this reference |
| --- | --- |
| Native Google welcome/sign-in and verified sessions exist | No mandatory residence/care-jurisdiction onboarding was found |
| `Profile` contains account identity, display name and photo fields | No residence or legal-jurisdiction fields in current OpenAPI |
| Generic group invitation acceptance and current membership exist | Group membership does not establish parentage, parental responsibility or lawful contact |
| `identity.Store.Remove` permits the group owner to remove another member | This is generic sharing administration; it must not become the final authority for removing a family parent |
| File access rechecks membership instances and grants | Already-issued signed links can last ten minutes; immediate revocation is not established |
| Country-aware guidance is a planned product requirement | No verified legal-source catalogue, approved jurisdiction policy or government provider integration |
| Development uses AWS Mumbai and synthetic family data | AU real-data residency/processor approval remains a release gate; this task changes no deployment |

See [privacy/security boundaries](../../architecture/privacy-security.md),
[workspace access](../../architecture/workspace-file-access.md), the
[identity atlas](../../architecture-atlas/README.md) and
[review evidence](../../verification/2026-12-13-australian-governance.md).

## Scope boundary

Initial family collaboration targets two adult accounts coordinating care for
one or more children. Children have no login. Do not add child identity checks,
birth certificates, precise addresses, citizenship, marriage history or broad
legal-document collection to ordinary signup. Complex guardianship, kinship,
multiple jurisdictions and contested authority need an approved supported path;
do not force them into a false two-parent declaration. No autonomous court
filing, reporting, legal-status determination, relocation approval or parent
removal is introduced here.
