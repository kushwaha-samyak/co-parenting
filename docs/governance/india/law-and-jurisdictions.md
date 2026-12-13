# India law and jurisdiction research

Baseline: 13 December 2026. Read the [status labels](../README.md#status-labels-used-in-every-country-folder)
and the [source register](sources.md). Items marked **DK** are drafter knowledge
that was not read in this research and must be verified before encoding. The
[source register](sources.md) records, per source, whether text was actually read.
Everything here is issue-spotting for developers, not legal opinion.

## Why India is different

India has no single parenting statute and no single family court system. Four
layers decide a child's custody and guardianship:

1. **Personal law of the parents** (Hindu, Muslim, Christian, Parsi, Special
   Marriage and others), which the app must not infer or store as religion.
2. **General guardianship law**, the Guardians and Wards Act 1890, applicable to
   every community as the court route. [I01](sources.md#i01)
3. **Court-made welfare doctrine** from the Supreme Court and High Courts, which
   makes the child's welfare the paramount test whatever the personal law says.
   [I04](sources.md#i04)
4. **State machinery**: which Family Court or district court sits, which High
   Court supervises it, and a few states with their own codes (Goa,
   Uttarakhand) or protected customary law (parts of the North-East).

Family law is on the Constitution's Concurrent List, so states may amend central
statutes. Treat a state as a routing and review input, never as an enum that
selects a rule engine.

## Union framework

| Finding | Development consequence |
| --- | --- |
| Guardians and Wards Act 1890 lets a court appoint or declare a guardian and decide custody, with the welfare of the minor the main consideration. [I01](sources.md#i01) | Authority is per child, topic and period, decided by a court or recognised by statute. Never derive it from account role or "first to sign up". |
| Hindu Minority and Guardianship Act 1956 s 6 names the father then the mother as natural guardians, with a proviso that a child under five is ordinarily with the mother; the Supreme Court read "after" to allow the mother equal standing, and unmarried mothers can be guardians. DK. [I02](sources.md#i02) | Do not encode "father first" or "mother under five" as product rules. These are court-applied presumptions that depend on personal law and welfare. Keep a review gate. |
| Joint custody and shared parenting are recognised by courts; the Law Commission recommended them in 2015. No statute fixes a schedule. [I03](sources.md#i03), [I04](sources.md#i04) | Never default to 50/50 or any fixed split. Show the schedule the parents or court set, and mark its source. |
| Visitation and virtual contact are routinely ordered, including video calls for a child living with the other parent. DK. [I04](sources.md#i04) | Support contact scheduling that records the agreed or ordered contact. Do not enforce, score or "police" it. |
| Hindu Marriage Act s 26 and its Special Marriage, Parsi and Indian Divorce Act equivalents let the court make custody, maintenance and education orders for children at any stage of a matrimonial case. DK. [I05](sources.md#i05) | A custody term in an app agreement may be overridden or replaced by an interim order. The app keeps the operative order version and never auto-overrides it. |
| Mutual-consent divorce (Hindu Marriage Act s 13B and equivalents) requires court approval of the settlement; the cooling-off period can be waived; the Supreme Court has used Article 142 to dissolve marriages that have irretrievably broken down. DK. [I05](sources.md#i05) | An in-app "we agree" is evidence of intent at most. Label drafts, in-app agreements and court-approved terms as different document categories. |
| Child maintenance is available under BNSS 2023 s 144, which covers a wife, a legitimate or illegitimate child unable to maintain itself, and parents (text read; it replaced CrPC s 125). The Hindu Adoptions and Maintenance Act 1956 s 20 and Supreme Court guidelines on disclosure affidavits are DK. [I15](sources.md#i15) | Do not calculate statutory maintenance in this increment. Do not treat non-payment as ending parental responsibility or contact. |
| Protection of Women from Domestic Violence Act 2005 allows protection, residence, monetary and custody orders for an "aggrieved person" who is a woman in a domestic relationship. DK. [I09](sources.md#i09) | Protection frameworks are gendered. Do not infer who is the victim from gender. Treat any protection or restraining order as restricting contact and disclosure until reviewed. |
| Family Courts Act 1984 establishes Family Courts by state notification, with a duty to promote settlement; proceedings can be held in camera. DK. [I06](sources.md#i06) | Court documents and case exports are restricted material. A private file grant does not authorise publication. |
| Hindu Marriage Act s 22 and Special Marriage Act s 33 bar printing or publishing proceedings without court leave. DK. [I06](sources.md#i06) | Disable public case links and any automatic sharing of court content. |
| Mediation Act 2023 s 1(3) brings the Act into force by notification, with different dates for different provisions. Only selected sections were reported in force from 9 October 2023; no later notification was found, so the mediation procedure chapters may not be in force. [I16](sources.md#i16) | Treat statutory mediation as unavailable until commencement is confirmed. Mediation can be an informational referral, not an integration. No mediator marketplace is authorised. |

## Personal law and the religion trap

Routing a custody question by personal law needs the parents' religion, which is
sensitive and unnecessary to run a coordination app. Do this instead:

- Never ask for religion, caste or community at signup or in onboarding.
- Offer neutral guidance that is true under every personal law: welfare of the
  child is paramount, courts decide contested custody, agreements need court
  approval to bind, and orders prevail.
- If a family needs law-specific guidance, offer an opt-in route to a qualified
  human reviewer, and do not store the answer beyond that case.
- A child's religion or school choice is a decision topic in the plan, not an
  attribute that drives rules.

## States and union territories

Use ISO 3166-2 subdivision codes from a versioned server-owned catalogue. The UI
shows names, not codes. All 36 codes were checked against a secondary listing of
the ISO standard ([I23](sources.md#i23)), which records the November 2023 code
changes: Odisha `IN-OD`, Chhattisgarh `IN-CG`, Telangana `IN-TS` and Uttarakhand
`IN-UK`. Map the legacy codes (`IN-OR`, `IN-CT`, `IN-TG`, `IN-UT`, `IN-UL`,
`IN-DN`, `IN-DD`) as aliases so older data still resolves. All 36 are supported selection values; none is a rule
engine. Union territories are shown beside states because users do not think in
those categories.

| Code | Name | Type | Routing and review note |
| --- | --- | --- | --- |
| IN-AP | Andhra Pradesh | State | Own High Court since 2019 |
| IN-AR | Arunachal Pradesh | State | Gauhati High Court group; customary law for tribal communities |
| IN-AS | Assam | State | Gauhati High Court; Sixth Schedule councils for some tribal areas |
| IN-BR | Bihar | State | Standard Union routing |
| IN-CG | Chhattisgarh | State | Standard Union routing |
| IN-GA | Goa | State | Goa Civil Code (Portuguese-origin) governs much family law; Bombay High Court at Panaji. Review gate. |
| IN-GJ | Gujarat | State | Standard Union routing |
| IN-HR | Haryana | State | Punjab and Haryana High Court |
| IN-HP | Himachal Pradesh | State | Standard Union routing |
| IN-JH | Jharkhand | State | Customary tribal law may apply to Scheduled Tribes |
| IN-KA | Karnataka | State | Standard Union routing |
| IN-KL | Kerala | State | Kerala High Court also serves Lakshadweep |
| IN-MP | Madhya Pradesh | State | Customary tribal law may apply to Scheduled Tribes |
| IN-MH | Maharashtra | State | Bombay High Court group |
| IN-MN | Manipur | State | Customary law considerations; review gate |
| IN-ML | Meghalaya | State | Matrilineal Khasi and Garo customs; Sixth Schedule councils. Review gate. |
| IN-MZ | Mizoram | State | Article 371G protects Mizo customary law; Gauhati High Court group. Review gate. |
| IN-NL | Nagaland | State | Article 371A protects Naga customary law; Gauhati High Court group. Review gate. |
| IN-OD | Odisha | State | Standard Union routing |
| IN-PB | Punjab | State | Punjab and Haryana High Court |
| IN-RJ | Rajasthan | State | Standard Union routing |
| IN-SK | Sikkim | State | Own High Court; customary law for some communities |
| IN-TN | Tamil Nadu | State | Madras High Court also serves Puducherry |
| IN-TS | Telangana | State | Own High Court |
| IN-TR | Tripura | State | Customary tribal law considerations |
| IN-UP | Uttar Pradesh | State | Standard Union routing |
| IN-UK | Uttarakhand | State | Code changed from IN-UT in November 2023. Uniform Civil Code of Uttarakhand 2024 reported in force from 27 January 2025 (search summaries only); custody terms arise only from marital disputes and guardianship stays with existing law; Scheduled Tribes excluded. Verify commencement and scope. [I14](sources.md#i14) |
| IN-WB | West Bengal | State | Calcutta High Court also serves Andaman and Nicobar |
| IN-AN | Andaman and Nicobar Islands | UT | Calcutta High Court |
| IN-CH | Chandigarh | UT | Punjab and Haryana High Court |
| IN-DH | Dadra and Nagar Haveli and Daman and Diu | UT | Bombay High Court group |
| IN-DL | Delhi | UT | Delhi High Court; multiple Family Courts |
| IN-JK | Jammu and Kashmir | UT | Central laws apply after 2019 reorganisation; shared High Court with Ladakh |
| IN-LA | Ladakh | UT | Shared High Court with Jammu and Kashmir |
| IN-LD | Lakshadweep | UT | Kerala High Court |
| IN-PY | Puducherry | UT | Madras High Court; some legacy local law. Verify. |

High Court groupings and customary-law notes are **DK** and must be verified
against current notifications before any guidance depends on them. A child
usually living outside India, or in a disputed or unlisted place, goes to an
honest "unsupported or review" path, not a forced mapping.

## Cross-border and relocation

- India is not a party to the 1980 Hague Child Abduction Convention. Courts
  decide cross-border custody on the child's welfare and apply their own tests to
  foreign orders. The HCCH status table lists no India entry; the case-law
  statement is DK. [I07](sources.md#i07)
- A foreign custody order is not automatically enforced in India and an Indian
  order may not bind abroad. The app must not claim an order "applies" in another
  country.
- Passport and travel questions for a minor can need both parents' consent or a
  court order. DK. [I19](sources.md#i19) A calendar "Travel" entry records an
  in-app note, never travel permission or passport authority.
- Moving state within India does not itself change guardianship or custody, but a
  court's territorial jurisdiction can. Do not auto-switch any legal document
  version on a residence change.

## Evidence, recording and imported communications

- Admissibility and lawful capture are different questions. The Supreme Court held
  in July 2025 that a spouse's secret recording of a phone call is admissible in
  matrimonial proceedings, with relevance, voice identification and authenticity
  still tested. [I12](sources.md#i12)
- Electronic records need a certificate under the Bharatiya Sakshya Adhiniyam 2023
  s 63 (text read; in force from 1 July 2024 per a search summary).
  [I12a](sources.md#i12a)
- Interception by private persons is not authorised by the Telegraph Act or IT
  Act s 69, which are state powers, and sharing intimate or private content can
  engage IT Act ss 66E, 67 and BNS provisions on voyeurism, stalking and
  defamation. DK. [I13](sources.md#i13), [I17](sources.md#i17)
- Product rule: no one-tap call-recording feature, no import of another person's
  account or mailbox, and no "export for court" that bypasses review. Keep the
  existing draft-first and processor gates.

## Horizontal obligations

- **Data protection:** the Digital Personal Data Protection Act 2023 applies as
  its provisions commence. The Rules were notified in November 2025 (G.S.R. 846(E)) and phase
  in under Rule 1(2) to (4): Rules 1, 2 and 17 to 21 on publication, Rule 4
  (consent managers) one year after publication, and Rules 3, 5 to 16, 22 and 23,
  including Rule 10 on verifiable parental consent, eighteen months after
  publication. The gazette is dated 13 November 2025 and the PIB says 14 November,
  so Rule 10 starts 13 or 14 May 2027; plan for 13 May. A corrigendum dated 16
  December 2025 is reported and was not read.
  [I10](sources.md#i10), [I11](sources.md#i11) Until then, IT Act s 43A and the
  SPDI Rules 2011 DK [I13](sources.md#i13) remain the baseline. Adopt the DPDP
  controls now.
- **Children's data (Section 9):** a child is anyone under 18. Verifiable parental
  consent is required before processing, and tracking, behavioural monitoring and
  targeted advertising aimed at children are barred. Children have no login in
  this product, yet the app holds children's data entered by parents, so assume
  the child-data rules apply. Penalties reach INR 200 crore. [I10](sources.md#i10),
  [I11](sources.md#i11)
- **Security and incident reporting:** CERT-In Directions of 28 April 2022 require
  reporting listed incidents within six hours and retaining logs securely for a
  rolling 180 days within Indian jurisdiction (text read; whether it applies to this
  operator was not assessed). [I13a](sources.md#i13a)
- **Electronic signatures:** the IT Act recognises electronic signatures, with
  excluded document classes. DK. A checkbox or signature image does not make a
  valid parenting agreement, consent order or travel consent. [I13](sources.md#i13)
- **Stamp duty:** agreements may need stamping under state Stamp Acts to be
  admissible. State rules differ. DK. [I18](sources.md#i18) Do not describe an
  in-app agreement as "stamped" or "legally valid".
- **Legal practice:** the Advocates Act 1961 restricts who may practise law, and
  the Bar Council restricts advertising. DK. [I20](sources.md#i20) No autonomous
  tailored legal advice, drafting for filing or representation is authorised.
- **Child protection:** POCSO Act ss 19 and 21 require any person who knows or
  apprehends a sexual offence against a child to report it, and it is an offence
  to fail to (confirmed in the NCPCR handbook, which also records the 24-hour
  report to the Child Welfare Committee). Juvenile Justice Act 2015 s 74 bars
  reports that disclose the name, address, school or any identifying particular of
  a child in any inquiry, investigation or judicial procedure, with a penalty of
  up to six months or a fine up to two lakh rupees (text read).
  [I08a](sources.md#i08a), [I21](sources.md#i21)
  Staff escalation needs trained humans, regional instructions and a secure
  channel. AI must not decide guilt or send a report.
- **Health:** a paid plan does not prove authority to see a child's health
  record. Assess the actual record, the child's age (majority is 18), and the
  parent's authority. Do not assume a calendar appointment makes the operator a
  health service.
- **Privacy as a right:** the Supreme Court recognises privacy as a fundamental
  right, which shapes how courts view intrusive recording. DK. [I17](sources.md#i17)

## Change control

For each legal-content rule record source ID, instrument and provision,
version or amendment, commencement and effective window, territorial and entity
scope, reviewer, next review date and supersession. Distinguish enacted,
notified, commenced and merely proposed. A "latest" URL is a locator, not a
version. Never let scraped legislative changes or a language model update
production permissions. A stale source disables the affected recommendation but
does not erase court orders or history. See
[policy lifecycle](../api-and-data.md#legal-content-and-provider-boundary).
