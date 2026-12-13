# Australian law and jurisdiction research

Baseline: 13 December 2026. Read the [status rules](README.md#decision-status-and-precedence)
and [source register](sources.md). This is issue-spotting and development
translation, not an exhaustive legal opinion on every possible feature.

## Commonwealth parenting framework

| Finding and authority | Development consequence |
| --- | --- |
| Family Law Act 1975 ss 60CA–60CC make the child's best interests central to parenting orders; the statutory factors address safety and the child's circumstances. [F01](sources.md#f01) | Do not maximise contact or enforce a presumed 50/50 schedule by default. Show reviewed arrangements and safety constraints. |
| Sections 61B–61D distinguish parental responsibility, the default position and the effect of orders. Section 61C is subject to orders and is not a court presumption. The 2024 reforms removed the former equal-shared-responsibility presumption. [F01](sources.md#f01), [F04](sources.md#f04) | Two equal app users can have different lawful decision scopes. Model authority by child, topic, evidence and effective period; account role alone is insufficient. |
| Section 61DAA addresses consultation/genuine efforts for orders providing joint decision-making on specified major long-term issues; daily decisions have a separate treatment in s 61DAB. [F01](sources.md#f01) | Separate routine coordination from major long-term decisions. Do not infer that every appointment, message or medical decision requires the same consent. |
| Section 63C requires a parenting plan to be written, signed, dated, between the parents and free of threat, duress or coercion. Sections 64D and 65DAB address relationships between plans and orders. [F01](sources.md#f01), [F02](sources.md#f02) | A saved draft, checkbox or calendar agreement is not automatically a statutory parenting plan. Preserve document category and review state; never automatically override a court order with a later upload. |
| Consent orders require a court process; agreement alone does not mean the court will make the requested orders. [F03](sources.md#f03) | Label exports and agreements accurately. “Court approved”, “legally binding” and “court admissible” require specific substantiated review, not marketing defaults. |
| Section 69E supplies Australian connection tests for proceedings; it is not simply an Australian-resident-adult test. [F01](sources.md#f01) | Residence/country eligibility for the app and a court's jurisdiction are separate questions. Citizenship or location must not automatically decide legal standing. |
| Relocation and overseas travel can engage orders, proceedings, authenticated written consent and court permission. Hague Convention questions are fact-specific. [F09](sources.md#f09), [F12](sources.md#f12) | Calendar “Travel” records and an in-app agreement are not travel permission, passport authority or authenticated statutory consent. Escalate cross-border/legal questions. |
| Child support may be assessed/collected internationally depending on circumstances and reciprocating jurisdictions. [F10](sources.md#f10) | Do not remove a parent or mark responsibilities ended because of departure, payment status or alleged abandonment. Do not calculate statutory child support in this increment. |
| Part XIVB, including s 114Q and its exceptions, restricts identifying communications to the public about family proceedings. [F01](sources.md#f01) | Treat court documents and case exports as restricted. A private file grant does not authorise public publication. Disable public case links and automatic publishing. |

The FCFCOA's [changing-arrangements guidance](sources.md#f13) and orders guide
explain why changed circumstances do not simply erase existing orders. The app
must retain the previous operative version until a permitted, reviewed transition
is committed. Do not adjudicate whether a particular plan varies an order.

## Federal rules are not eight independent parenting engines

For NSW, VIC, QLD, SA, TAS, ACT and NT, use the Commonwealth parenting framework
as the principal research starting point, while checking relevant jurisdiction,
child-protection, guardianship and other legislation. State courts may exercise
particular family-law functions; court selection is not a frontend enum lookup.

**WA is a separate routing/review path.** The Family Court of Western Australia
operates with federal jurisdiction and the WA Family Court Act 1997's
non-federal jurisdiction. The child's and parties' circumstances, including the
relationship context where legally relevant, can affect the applicable statute.
The retrieved WA compilation contains corresponding responsibility provisions
(ss 68–70B) and parenting-plan provisions (ss 75–78). Do not route every WA
family exclusively to federal text or copy outdated equal-responsibility rules.
Do not ask marriage history at signup just to guess the statute; collect further
facts only for an approved, necessary legal-review journey.
[WA02](sources.md#wa02), [F01](sources.md#f01).

## Six-state and two-territory control matrix

Abbreviations below are product routing labels, not a complete explanation of
orders, statutory exceptions or an assurance that a particular app operator is
covered by a public-sector law. Each row needs its own reviewed policy pack.

| Jurisdiction | Protection-order framework | Privacy/health applicability to assess | Required regional implementation and evidence |
| --- | --- | --- | --- |
| **New South Wales — AU-NSW** | Apprehended domestic violence orders; Crimes (Domestic and Personal Violence) Act 2007. Names/framework verified through the federal court; direct statute retrieval blocked. [F08](sources.md#f08), [NSW01](sources.md#nsw01) | Privacy and Personal Information Protection Act 1998 primarily concerns public sector; Health Records and Information Privacy Act 2002 can cover private-sector health handling, subject to scope/exemptions. The IPC describes 15 HPPs and applicable organisations. Federal Privacy Act analysis remains separate. [NSW02](sources.md#nsw02), [NSW06](sources.md#nsw06) | Review contact conditions rather than just the order label. Assess child-health access, consent, storage/transfers and retention. Mandatory-reporting classification must use role and statutory threshold, not the fact that an app stores child data. [NSW07](sources.md#nsw07) |
| **Victoria — AU-VIC** | Family Violence Protection Act 2008; family violence intervention orders. [F08](sources.md#f08), [VIC01](sources.md#vic01) | Privacy and Data Protection Act 2014 public-sector framework is not the same as Health Records Act 2001/HPP obligations, which require private-sector health applicability review. OVIC is not the only relevant regulator; health-record complaints have a separate route. [VIC02](sources.md#vic02), [VIC03](sources.md#vic03) | Review FVIO conditions, child-safe operation and health records separately. DFFH explains mandatory reporting by specified professional groups and protection from physical injury/sexual abuse; other criminal disclosure duties require separate assessment. [VIC05](sources.md#vic05) |
| **Queensland — AU-QLD** | Domestic and Family Violence Protection Act 2012; domestic violence orders, including relevant temporary orders. Retrieved text includes coercive and cumulative behaviour. [QLD01](sources.md#qld01) | Information Privacy Act 2009 now contains Queensland Privacy Principles and a mandatory data-breach framework for agencies; do not use an obsolete IPP/NPP split or assume every private app is an agency. Contracted-service applicability requires review. [QLD02](sources.md#qld02) | Keep family violence and public-sector information-sharing exceptions out of generic app grants. Review Child Protection Act 1999 reporter definitions/thresholds for actual staff roles and functions. [QLD05](sources.md#qld05) |
| **Western Australia — AU-WA** | Restraining Orders Act 1997; family violence restraining orders and relevant interim orders. WA Family Court Act 1997 also needs its own parenting review. [WA02](sources.md#wa02), [WA03](sources.md#wa03) | Privacy and Responsible Information Sharing Act 2024 exists: retrieved in-force index shows a current compilation from **1 July 2026**. Text includes IPP entities and state-service contracted-provider provisions. Do not repeat older “WA has no privacy legislation” summaries; verify commencement and applicability of each relevant provision. [WA06](sources.md#wa06) | Review federal/non-federal parenting routing, protection conditions and contracted-provider privacy exposure. WA government describes specified professionals' reporting duties for child sexual abuse; do not generalise these into all-adult or all-harm automation. [WA07](sources.md#wa07) |
| **South Australia — AU-SA** | Intervention Orders (Prevention of Abuse) Act 2009; intervention orders. Official current-version index retrieved; operative PDF interpretation still needs review. [SA01](sources.md#sa01), [F08](sources.md#f08) | Assess Commonwealth private-sector coverage; separately verify SA government's Information Privacy Principles Instruction and any health/public-sector contractual confidentiality duties. This research did not verify the current instruction text. Do not call it a universal private-sector privacy statute. | DCP identifies work-related mandated-notifier duties under Children and Young People (Safety) Act 2017 s 31 and exceptions. Review operator/staff roles and safety of notification, without autonomous model reporting. [SA05](sources.md#sa05) |
| **Tasmania — AU-TAS** | Family Violence Act 2004; family violence orders and police family violence orders. Retrieved text includes economic and emotional abuse/intimidation. [TAS01](sources.md#tas01) | Personal Information Protection Act 2004 defines custodians including public authorities, personal-information contractors and prescribed bodies; private app coverage is not automatic merely because a user is Tasmanian. Federal coverage remains separate. [TAS02](sources.md#tas02) | Handle police/interim/final conditions and privacy contracts distinctly. Assess Children, Young Persons and Their Families Act 1997 s 14 and current prescribed persons/thresholds. Do not infer a universal reporter category. [TAS05](sources.md#tas05) |
| **Australian Capital Territory — AU-ACT** | Family Violence Act 2016; family violence orders. Federal court guidance verifies statute/order name; direct ACT register retrieval was blocked. [F08](sources.md#f08), [ACT01](sources.md#act01) | Information Privacy Act 2014 public-sector scope and Health Records (Privacy and Access) Act 1997 health-record scope need separate review. ACT HRC confirms health-record/health-service complaint functions and public/private health services. [ACT05](sources.md#act05), [ACT03](sources.md#act03) | Do not confuse ACT HRC's own website privacy notice with guidance proving private-app obligations. Review current Children and Young People Act 2008 duties and other disclosure/reporting laws before enabling a reporting workflow; direct text not verified here. |
| **Northern Territory — AU-NT** | Domestic and Family Violence Act 2007; domestic violence orders. Federal court guidance verifies statute/order name; NT register returned maintenance content, not the Act. [F08](sources.md#f08), [NT01](sources.md#nt01) | Information Act 2002 and public-sector/contracted obligations need current-text review; do not infer universal private-app coverage from the title. Commonwealth coverage is a separate assessment. [NT02](sources.md#nt02) | Specifically verify the broad reporting provisions in Care and Protection of Children Act 2007 s 26 and Domestic and Family Violence Act 2007 s 124A, including age, harm, belief and exceptions. These are flagged for review, **not verified operative thresholds** in this research. No reporter workflow may be released on that unverified summary. |

For ACT/NT and SA's privacy instruction, source-access limitations are explicit
release gates in [delivery and assurance](delivery-and-assurance.md). All eight
jurisdictions are covered in this research matrix; not all eight policy packs
are legally approved or implementation-ready.

## Protection orders and cross-border safety

The National Domestic Violence Order Scheme automatically recognises and
enforces DVOs issued from **25 November 2017** across Australia; older orders
may require a recognition process. It does not flatten the order's terms into
one national contact permission. [F07](sources.md#f07).

Store issuing jurisdiction, order kind, protected persons, effective dates,
review status and the permissions actually reviewed. A parent's move from NSW
to QLD must not remove the NSW-issued restriction. An order may allow a narrow
communication channel without authorising directory discovery, location
disclosure, calendar invitations or third-party contact. The app's own terms
cannot make prohibited contact lawful. Protection/parenting-order conflicts and
statutory exceptions need qualified interpretation; never build a blanket
“parenting orders always override every safety restriction” rule from a short
guidance summary. Until reviewed, deny the affected contact/disclosure.
[F08](sources.md#f08), [F01](sources.md#f01).

## Recording, voice and imported communications

Recording a conversation, intercepting communications, later sharing a recording
and using it as evidence are different legal questions. A participant exception
for recording does not automatically permit publication or provider processing.
Do not encode an Australia-wide “one-party consent” switch.

| Region | Statutory starting point | Research status and implementation consequence |
| --- | --- | --- |
| NSW | Surveillance Devices Act 2007 | Direct text blocked; IPC lists the statute. Review lawful-interests/consent and disclosure provisions before any recording/import feature. [NSW02](sources.md#nsw02), [NSW04](sources.md#nsw04) |
| VIC | Surveillance Devices Act 1999 | Official index located; provision-level review outstanding. [VIC04](sources.md#vic04) |
| QLD | Invasion of Privacy Act 1971 | Retrieved ss 43–44 distinguish participant recording and subsequent communication/publication exceptions. Do not make a share button lawful merely because the user was present. [QLD03](sources.md#qld03) |
| WA | Surveillance Devices Act 1998 | Official consolidated text retrieved; assess private conversation, consent/exceptions and later communication provisions against the actual feature. [WA04](sources.md#wa04) |
| SA | Surveillance Devices Act 2016 | Official current-version index located; statutory PDF/exceptions still require review. [SA03](sources.md#sa03) |
| TAS | Listening Devices Act 1991 | Retrieved ss 5 and 10 distinguish recording circumstances and later communication/publication; lawful-interests conditions cannot become a default user assertion. [TAS03](sources.md#tas03) |
| ACT | Listening Devices Act 1992 | Current text not verified in this research; no recording permission may be inferred. Obtain current register text and legal review. |
| NT | Surveillance Devices Act 2007 | Register returned maintenance content. No recording permission may be inferred. [NT03](sources.md#nt03) |

Also assess the Commonwealth Telecommunications (Interception and Access) Act
1979 for the actual technology; its applicability was not resolved here. A
parent speaking a private dictation to the app is a different proposed feature
from capturing another person's call. Neither feature authorises importing
someone else's mailbox/account. Retain current draft-first/processor gates.

## Horizontal legal obligations

- **Privacy:** determine the operating legal entity and Privacy Act coverage,
  including ss 6C–6FB and the health-service/health-information exception to the
  small-business exemption. Do not assume low turnover exempts the app. If
  covered, apply relevant APPs to collection, notice, use/disclosure, overseas
  disclosures, quality, security, retention, access and correction. The product
  adopts privacy controls even where statutory applicability is unresolved.
  [P01](sources.md#p01).
- **Health:** an Advanced subscription does not prove authority to see a child's
  health record. Assess the actual record/service, child's capacity, representative
  authority, relevant order and state health-law nexus. Do not assume every
  calendar appointment makes the operator a health service, or that calling a
  feature “wellbeing” avoids health/privacy obligations.
- **Children's privacy and new law:** Privacy Act s 26GC requires development of
  a Children's Online Privacy Code. This research verified the statutory mandate,
  not the final code's registration, commencement or applicability on release.
  No child login does not itself settle whether the service is likely to be
  accessed by children or otherwise within the code's scope. Check the current
  register and scope before launch. Schedule 2's serious-invasion-of-privacy tort
  also requires assessment; an APP exemption is not a blanket liability exemption.
  [P01](sources.md#p01).
- **Electronic signatures:** the Electronic Transactions Act 1999 provides
  conditional rules, exceptions and Commonwealth-law scope. State counterparts,
  the document/form and any authenticated-consent requirements need review.
  A generic checkbox/signature image does not guarantee a valid parenting plan,
  travel consent or court filing. [P07](sources.md#p07), [F09](sources.md#f09).
- **Consumer promises:** assess Australian Consumer Law, including misleading
  representations, service guarantees, subscriptions and unfair terms. Do not
  promise certified compliance, guaranteed court acceptance, erased backups or
  automatically binding parenting agreements. [P08](sources.md#p08).
- **Legal services and regulated activities:** the provider's jurisdiction,
  substantive advice, document service, representation and referral model need
  legal-practice review. A disclaimer does not determine whether the service is
  engaging in regulated practice. No autonomous tailored legal advice, filing or
  representation is approved by this document.
- **Provider/publication rights:** an accessible official page is not evidence
  of an authorised production API, a right to copy an entire legal publication,
  an update service-level agreement or permission to use court branding. Review
  applicable licences, attribution, access terms and accessibility for any
  republished guidance; retain links/provenance and approved summaries first.
- **Overseas adults:** an AU family can have an overseas participant. Assess
  applicable foreign consumer/privacy/service rules before supporting that
  country; nationality alone does not determine foreign-law coverage. This
  Australia-focused research does not approve global distribution or replace
  the overseas-support decision in G01. Do not silently block a person's legal
  rights or disclose their private location while resolving product scope.
- **Child protection:** duties depend on the applicable law, person's role,
  knowledge/belief, kind of harm, age and exceptions. Staff escalation must have
  reviewed regional instructions, trained human ownership and a secure channel.
  AI detection must not decide guilt or automatically send a report. Statutory
  duties must not be delayed by an internal workflow or consent request.
- **Online safety:** assess service classification under current online-safety
  law and relevant standards/codes; the eSafety Safety by Design material supplies
  design principles, not proof of compliance. Do not assume a private family app
  has every social-media duty, or none. [P04](sources.md#p04), [P05](sources.md#p05).

## Change control

For each legal-content or policy rule record source ID, instrument/provision,
compilation/version, commencement/effective window, territorial/entity/feature
scope, reviewer, next review date and supersession. Distinguish enacted,
commenced, proposed and merely announced rules. A “latest” URL is a locator, not
an immutable version. Do not automatically publish scraped legislative changes
or let a language model update production permissions. A stale source disables
the affected legal recommendation; it does not erase court orders or historical
records. See the [policy lifecycle](api-and-data.md#legal-content-and-provider-boundary).
