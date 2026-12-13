# New Zealand governance reference

Research baseline: **13 December 2026**. Coverage: New Zealand national law, 16
regions plus the Chatham Islands Territory, and the territories and realm
countries outside the main islands. New Zealand has no states; family law is
national and the Family Court is a single national court. This is a development
reference, not legal opinion, compliance certification or evidence of deployed
controls. Shared rules are in the [governance index](../README.md).

## How API developers use this reference

1. Read the [business contracts](../../business-rules.md), then
   [law and jurisdictions](law-and-jurisdictions.md).
2. Trace the journey in [onboarding and authority](onboarding-and-authority.md).
3. Use the [shared API and data design](../api-and-data.md) and the
   [New Zealand deltas](api-and-data.md). Routes and schemas are **proposed**;
   change [OpenAPI](../../../api/openapi.yaml) and regenerate consumers before
   advertising anything.
4. Apply [privacy, records and safety](privacy-records-and-safety.md) and the
   scenarios and gates in [delivery and assurance](delivery-and-assurance.md).
5. Check each citation in the [source register](sources.md) for provision,
   version and commencement before encoding a legal rule.

Use the existing modular Go API under `services/api`. New Zealand does not need
its own process, image or datastore. No new paid legal-data service, court
integration or cloud backup is authorised by this reference.

## Essential conclusions

- **Welfare comes first and the vocabulary differs.** The Care of Children Act 2004
  (CoCA) makes the child's welfare and best interests the first and paramount
  consideration and speaks of guardianship, day-to-day care and contact, not
  "custody". Use these terms in product copy. [N01](sources.md#n01)
- **Guardianship includes day-to-day care and important decisions.** Section 16
  lists important matters: the child's name and registered sex, changes of
  residence including through travel, non-routine medical treatment, education,
  and culture, language and religion. A guardian keeps these responsibilities
  whether or not the child lives with them, unless a court order says otherwise.
  Model authority by child, topic and period, never as a single "primary parent"
  flag. [N01](sources.md#n01)
- **Who is a guardian depends on the parents' relationship and, in some cases,
  registration.** Parents are usually joint guardians (s 17). If the mother was not
  married, in a civil union or living with the father at any time from conception to
  birth, she is sole guardian, and the father can become a guardian by registration
  on the birth information (s 18) or by court appointment (s 19). Route a birth
  record to review; never infer guardianship from gender or who signed up first.
  [N01](sources.md#n01)
- **Safety outranks contact.** The Act's principles put the child's safety first,
  and the Family Violence Act 2018 provides protection orders and police safety
  orders. Section 5A requires family violence to be taken into account in
  guardianship and parenting applications. Never encourage contact against a
  restriction. [N01](sources.md#n01),
  [N03](sources.md#n03)
- **Dispute resolution comes before court.** Family Dispute Resolution (FDR) is
  required before most parenting applications and became free for participants in
  July 2025. The app may refer to FDR; it is not an FDR provider and its
  confirmations are not court orders. [N02](sources.md#n02)
- **An in-app agreement is not a parenting order.** A parenting agreement can
  become a consent order only through the Family Court. [N01](sources.md#n01)
- **Privacy law is strict about notice.** The Privacy Act 2020 applies, IPP 3A
  (notice when information is collected indirectly) has applied since 1 May 2026,
  and serious privacy breaches must be notified. Parents using the app for
  personal affairs have the IPPs restricted under s 27; the operator does not.
  [N06](sources.md#n06), [N07](sources.md#n07)
- **Recording is lawful for a participant, but sharing is not free.** A party to a
  private communication may record it under the Crimes Act, yet sharing it can
  engage the Harmful Digital Communications Act and Family Court publication
  limits. [N08](sources.md#n08)
- **Tikanga Māori and whānau matter.** The Act treats identity, culture and
  wider-family relationships as part of the child's welfare. Never require
  ethnicity, iwi or whakapapa fields to use the app, and allow for kin carers and
  whāngai arrangements through an approved path. [N01](sources.md#n01)

## Current implementation gaps

Review of `main` at `0f576da`:

| Current evidence | Gap against this reference |
| --- | --- |
| Native Google sign-in with verified sessions | No mandatory residence or care-location onboarding |
| `Profile` holds identity, display name and photo | No country or region fields in OpenAPI |
| Generic group invitations and membership | Membership does not establish guardianship or lawful contact |
| `identity.Store.Remove` lets a group owner remove a member | Generic sharing admin; must not decide a guardian's access |
| Signed file links last ten minutes | Immediate revocation is not established |
| Country guidance is a planned requirement | No verified legal-source catalogue or approved New Zealand pack |
| Development runs in AWS Mumbai with synthetic data | Real-data residency and processor approval remain release gates |

See [privacy and security boundaries](../../architecture/privacy-security.md).

## Scope boundary

The first release coordinates two adults caring for one or more children.
Children have no login. Do not collect ethnicity, iwi, immigration status,
passport or driver licence numbers, IRD numbers, precise addresses or broad legal
documents at signup. Court-appointed or testamentary guardians, kin carers,
whāngai and multi-country authority need an approved supported path; do not force
them into a false two-parent model.
