# India governance reference

Research baseline: **13 December 2026**. Coverage: Union law, 28 states and 8
union territories. This is a development reference, not legal opinion,
compliance certification or evidence of deployed controls. Shared rules are in
the [governance index](../README.md).

## How API developers use this reference

1. Read the [business contracts](../../business-rules.md), then
   [law and jurisdictions](law-and-jurisdictions.md).
2. Trace the journey in [onboarding and authority](onboarding-and-authority.md),
   including denial, disagreement, and relocation or overseas recovery.
3. Use [API and data design](api-and-data.md) for implementation planning. Routes
   and schemas are **proposed**; change [OpenAPI](../../../api/openapi.yaml) and
   regenerate consumers before advertising anything.
4. Apply [privacy, records and safety](privacy-records-and-safety.md) and prove
   the acceptance scenarios and release gates in
   [delivery and assurance](delivery-and-assurance.md).
5. Check each citation in the [source register](sources.md) for provision,
   version, commencement and scope before encoding a legal rule.

Use the existing modular Go API under `services/api`. India does not need its own
process, image or datastore. No new paid legal-data service, court integration or
cloud backup is authorised by this reference.

## Essential conclusions

- **India has no single parenting law.** Guardianship and custody turn on the
  parents' personal law (Hindu, Muslim, Christian, Parsi and others), the
  Guardians and Wards Act 1890 as the general court route, and the principle that
  the child's welfare is paramount. The app must not ask for or store religion to
  route this. Treat personal-law routing as a review gate. [I01](sources.md#i01),
  [I02](sources.md#i02)
- **Mother and father are equal guardians in practice,** but statute text still
  names the father first in places (seen only in a search excerpt of the Hindu
  Minority and Guardianship Act s 6, not read in full), and the courts read it down. Do not encode
  "father is natural guardian" or "mother gets custody under five" as a rule.
  Use child, topic and order-scoped authority. [I02](sources.md#i02)
- **Joint custody and shared parenting are recognised by the courts,** and the Law
  Commission recommended them, but no statute prescribes a schedule. Never default
  to 50/50 or to any fixed split. [I03](sources.md#i03)
- **An in-app agreement is not a court order.** Mutual-consent divorce settlements
  and custody terms need court approval. Do not call an app confirmation
  "enforceable". [I05](sources.md#i05)
- **Children's data duties start from 13 May 2027 at the earliest.** Rule 10
  commences eighteen months after gazette publication, so 13 or 14 May 2027. The
  Digital Personal Data
  Protection Act 2023 and Rules 2025 require verifiable parental consent for a
  person under 18 and bar tracking, behavioural monitoring and targeted
  advertising aimed at children. Design now for the rules to apply.
  [I10](sources.md#i10), [I11](sources.md#i11)
- **Reporting duties are real.** POCSO Act s 19 requires any person who knows or
  apprehends a sexual offence against a child to report it. Do not build an
  in-app flow that delays or replaces that duty. [I08](sources.md#i08)
- **India is not a party to the 1980 Hague Abduction Convention,** so cross-border
  relocation disputes go through domestic courts and bilateral arrangements.
  Treat any "travel" calendar item as an in-app note, never as permission.
  [I07](sources.md#i07)

## Current implementation gaps

Review of `main` at `0f576da`:

| Current evidence | Gap against this reference |
| --- | --- |
| Native Google sign-in with verified sessions | No mandatory residence or care-location onboarding |
| `Profile` holds identity, display name and photo | No country or state fields in OpenAPI |
| Generic group invitations and membership | Membership does not establish guardianship or lawful contact |
| `identity.Store.Remove` lets a group owner remove a member | Generic sharing admin; must not become final authority over a parent |
| Signed file links last ten minutes | Immediate revocation is not established |
| Guidance by country is a planned requirement | No verified legal-source catalogue or approved India policy pack |
| Development runs in AWS Mumbai with synthetic data | Real-data residency and processor approval remain release gates |

See [privacy and security boundaries](../../architecture/privacy-security.md) and
[workspace file access](../../architecture/workspace-file-access.md).

## Scope boundary

The first release coordinates two adults caring for one or more children.
Children have no login. Do not add child identity checks, birth certificates,
Aadhaar or other national ID collection, religion, caste, precise addresses,
marriage history or broad legal-document upload to signup. Guardianship by
non-parents, kinship care, adoption, surrogacy, and contested multi-state
authority need an approved supported path; do not force them into a false
two-parent model.
