# New Zealand law and jurisdiction research

Baseline: 13 December 2026. Read the
[status labels](../README.md#status-labels-used-in-every-country-folder) and the
[source register](sources.md). **DK** marks drafter knowledge not read in
this research; verify before encoding. Issue-spotting for developers, not legal
opinion.

## One national system

New Zealand family law is national. The Family Court is a division of the
District Court and sits in many towns, but the same statutes apply everywhere.
Regions therefore drive practical routing (which court registry, holidays,
services), not different legal rules. Do not build a per-region rule engine.

## Parenting framework

| Finding | Development consequence |
| --- | --- |
| Care of Children Act 2004 makes the child's welfare and best interests first and paramount (s 4) and sets principles that include safety, ongoing relationships with both parents and wider family and whānau where safe, continuity, and the child's identity including culture, language and religion (s 5). [N01](sources.md#n01) | Do not maximise contact or default to equal time. Show safety constraints before contact features. |
| The Act gives children a reasonable opportunity to express views on matters affecting them, and those views must be taken into account (s 6). Section 5A requires family violence to be taken into account in guardianship and parenting applications. [N01](sources.md#n01) | Do not capture a child's views through the app without a reviewed, age-appropriate design. Children have no login. |
| A guardian's role includes providing day-to-day care, contributing to the child's development, and determining important matters. Important matters include the child's name and registered sex, changes of residence including through travel that may affect relationships, non-routine medical treatment, education, and culture, language and religion (s 16(1) and (2)). A guardian keeps these responsibilities whether or not the child lives with them, unless a court order provides otherwise (s 16(3)). [N01](sources.md#n01) | Separate routine coordination from important decisions. Authority is per child, topic and period and is reviewed. Never model a single "primary parent" flag. |
| A child's father and mother are usually joint guardians (s 17(1)). The mother is the sole guardian if she was not married, in a civil union or living with the father as a de facto partner at any time from conception to birth (s 17(2)). A father in that position can become a guardian by being registered on the child's birth information, subject to conditions (s 18), or by court appointment (s 19). [N01](sources.md#n01) | Guardianship turns on the parents' relationship and, in some cases, registration. A birth record can matter, so route it to review rather than ignoring it, but never infer guardianship from gender, role or who signed up first. |
| Day-to-day care and contact are separate from guardianship and are set by parenting order or agreement. [N01](sources.md#n01) | The calendar stores the agreed or ordered arrangement and its source. It never "decides" care. |
| An application under s 46R or s 48 must be accompanied by an FDR form signed by an FDR provider within the preceding 12 months, unless an exemption applies: responding to another party's application, without notice, a consent order, proceedings under Part 2 of the Oranga Tamariki Act, or an affidavit that a party cannot participate effectively or that a party or child has been subject to family violence (s 46E). FDR was reported to become free from 1 July 2025 through a single contracted provider (page not read). A judge or Family Court Associate can direct FDR later. [N01](sources.md#n01), [N02](sources.md#n02) | A "next steps" pathway may point to FDR. The app is not a provider, and in-app chat is not FDR. |
| A parenting agreement binds as a court order only if the Family Court makes a consent order. DK. [N01](sources.md#n01) | Label drafts, in-app agreements and court orders as different document categories. A later order never gets overridden by an earlier agreement. |
| Disputes about changing a child's residence, including taking a child overseas, are decided by agreement of guardians or by the court; the Supreme Court decision in Kacem v Bashir (2010) applies a welfare test with no presumption. The case is DK; the Act's s 16(2)(b) lists changes of residence, including through travel, as an important matter. [N01](sources.md#n01), [N09](sources.md#n09) | A "Travel" or "Move" entry is an in-app note, never consent, permission or passport authority. |
| New Zealand is a party to the 1980 Hague Abduction Convention, given effect by the Act's Hague Convention provisions, with the Secretary for Justice as Central Authority (s 100; the Act has three Parts and these sit in Part 2). [N01](sources.md#n01) | Treat cross-border removal as an escalation to qualified review. Do not describe Hague outcomes. |
| Child support is assessed and collected by Inland Revenue under the Child Support Act 1991. DK. [N05](sources.md#n05) | Do not calculate child support. Never treat non-payment as ending contact or authority. |
| Family Court proceedings have publication restrictions; the Family Court Act 1980 has provisions on publication of reports of proceedings and identifying information (ss 11B and 11C; headings confirmed, text not read). [N04](sources.md#n04) | Court documents and case exports are restricted. A private file grant is not permission to publish. Disable public case links. |

## Family violence and protection

The Family Violence Act 2018 provides protection orders, police safety orders
(short, police-issued) and a wide definition of family violence, including
patterns of coercive or controlling behaviour and exposing a child to violence.
Breach of a protection order is an offence (s 112). [N03](sources.md#n03)

Product consequences:

- Treat any reported or recorded protection order or safety order as a contact and
  disclosure restriction until a human review sets its scope.
- Protection orders and parenting orders interact. Do not build a rule that
  "parenting orders always override" or the reverse. Deny affected contact until
  reviewed.
- Do not infer victim or respondent from gender, role or sign-up order.
- Check any in-flight law changes on coercive control before launch. DK.

## Regions and territories

Use ISO 3166-2 codes from a versioned server-owned catalogue; show names. All
17 codes were checked against a secondary listing of the ISO standard
([N18](sources.md#n18)); confirm against ISO before shipping.
until checked against the ISO list.

| Code | Name | Note |
| --- | --- | --- |
| NZ-NTL | Northland | |
| NZ-AUK | Auckland | |
| NZ-WKO | Waikato | |
| NZ-BOP | Bay of Plenty | |
| NZ-GIS | Gisborne | |
| NZ-HKB | Hawke's Bay | |
| NZ-TKI | Taranaki | |
| NZ-MWT | Manawatū-Whanganui | |
| NZ-WGN | Wellington | |
| NZ-TAS | Tasman | |
| NZ-NSN | Nelson | |
| NZ-MBH | Marlborough | |
| NZ-WTC | West Coast | |
| NZ-CAN | Canterbury | |
| NZ-OTA | Otago | |
| NZ-STL | Southland | |
| NZ-CIT | Chatham Islands Territory | Separate timezone (Pacific/Chatham) |

Outside these:

- **Tokelau** is a New Zealand territory with its own village governance. Review
  gate.
- **Cook Islands and Niue** are self-governing states in free association with New
  Zealand. Their residents are New Zealand citizens, but their family law is their
  own. Treat a child living there as unsupported or review, not as a New Zealand
  region.
- **Ross Dependency** has no resident families; reject.

Regional anniversary days and the national Matariki holiday affect the calendar;
school terms are set nationally. Ship them as reviewed catalogue data.

## Recording, voice and imported communications

- A party to a private communication may record it; intercepting a communication
  you are not party to with a device is an offence (Crimes Act 1961 s 216B).
  [N08](sources.md#n08) Do not encode "one-party consent" as a blanket product
  permission: sharing may engage the Harmful Digital Communications Act 2015,
  intimate visual recording offences (ss 216G to 216N, DK), the Privacy Act, and
  Family Court publication limits.
- Whether a recording is admissible is a separate question under the Evidence Act
  2006. DK.
- Product rule: no one-tap "record the other parent" feature, no import of
  another person's account or mailbox, and no "export for court" that bypasses
  review. Keep draft-first and processor gates.

## Horizontal obligations

- **Privacy Act 2020:** thirteen information privacy principles cover collection,
  use, disclosure, storage, access, correction and overseas disclosure (IPP 12).
  IPP 3A applies to information collected indirectly on or after 1 May 2026. A
  notifiable privacy breach goes to the Privacy Commissioner and affected
  individuals as soon as practicable (ss 114 and 115; the Commissioner's guidance
  says ideally within 72 hours of becoming aware). Section 27 restricts the IPPs
  for an individual acting solely for personal or domestic affairs, with an
  exception where the collection, use or disclosure would be highly offensive, so a
  parent using the app is largely outside the IPPs and the operator is not. An
  overseas agency carrying on business in New Zealand is covered, and every agency
  needs a privacy officer (s 201). [N06](sources.md#n06),
  [N07](sources.md#n07), [N16](sources.md#n16)
- **Biometrics and health:** the Biometric Processing Privacy Code applies if the
  product ever processes biometrics; the Health Information Privacy Code applies
  to health agencies and may apply to health features. Neither is in scope now.
  DK. [N10](sources.md#n10)
- **Children's information:** IPP 4 requires fair collection, with particular care
  for children and young people. DK. Parental authority to supply a child's data
  is not the same as guardianship; check the actual authority.
- **Electronic signatures:** the Electronic Transactions Act 2002 recognises
  electronic signatures subject to a reliability test. DK. A checkbox does not make
  a valid parenting agreement, consent order or passport consent.
- **Consumer law:** the Fair Trading Act 1986 and Consumer Guarantees Act 1993
  apply to subscription and advertising practice. DK.
- **Legal practice:** the Lawyers and Conveyancers Act 2006 reserves some legal work
  for lawyers. DK. No autonomous tailored legal advice, drafting for filing or
  representation is authorised.
- **Child protection:** the Oranga Tamariki Act 1989 lets any person who believes
  a child is harmed, ill-treated, abused, neglected or deprived report to Oranga
  Tamariki or Police, and protects good-faith reporters. There is no general
  mandatory reporting duty on individuals; the Children's Act 2014 requires
  certain organisations to have child protection policies (headings confirmed).
  Section 15 lets any person report and s 16 bars civil, criminal and disciplinary
  proceedings for a report unless made in bad faith (text read).
  [N11](sources.md#n11), [N14](sources.md#n14)
  Escalation needs trained humans and a secure channel. AI must not decide harm or
  send a report.
- **Online harm:** the Harmful Digital Communications Act 2015 sets communication
  principles and a complaints route through Netsafe. DK. Watch pending
  social-media age-limit proposals. DK.

## Change control

For each legal-content rule record source ID, instrument and provision, version,
commencement, scope, reviewer, next review date and supersession. Distinguish
enacted, in force and merely proposed. A "latest" URL is a locator, not a
version. Never let scraped changes or a model update production permissions. A
stale source disables the affected recommendation but not existing orders. See
[policy lifecycle](../api-and-data.md#legal-content-and-provider-boundary).
