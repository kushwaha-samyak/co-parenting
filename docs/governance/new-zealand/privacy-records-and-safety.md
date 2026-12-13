# New Zealand privacy, records and safety

Status: research-based requirements. Product, security, privacy and legal owners
approve each point before real family data is processed. See also
[privacy and security boundaries](../../architecture/privacy-security.md).

## Roles under the Privacy Act 2020

The operator is an "agency" that collects and holds personal information, and an
overseas operator carrying on business in New Zealand is covered. Vendors that
hold data on the operator's behalf remain the operator's responsibility for
safeguards. Parents entering information about the family for their own personal
affairs fall under the domestic-affairs exemption; the operator does not.
[N06](sources.md#n06)

## Principles applied to this product

| Principle | Requirement |
| --- | --- |
| IPP 1-2 Purpose and source | Collect only what the family-coordination purpose needs, and from the person where practicable. |
| IPP 3 and 3A Notice | Tell people what is collected, why, who sees it and how to access it. When data about a person comes from someone else, notify that person as the Act requires, since 1 May 2026. [N07](sources.md#n07) Generic wording in a privacy statement is unlikely to be enough. |
| IPP 4 Fair collection | Take particular care with children and young people. No tricks, no covert collection. |
| IPP 5 Security | Encryption in transit and at rest, access control, audit and safe diagnostics. |
| IPP 6-7 Access and correction | Provide a rights channel. A request can be refused where disclosure would endanger someone's safety. DK. Never reveal one parent's private data to the other through a rights request. |
| IPP 8-9 Accuracy and retention | Do not keep information longer than needed. Write the schedule. |
| IPP 10-11 Use and disclosure | Use and disclose only for the purpose or with authorisation. Workers and notifications reauthorise first. |
| IPP 12 Overseas disclosure | Record processor locations and confirm comparable safeguards. |
| IPP 13 Unique identifiers | Do not adopt government identifiers (IRD, driver licence, passport) as account keys. |
| Breach notification | A breach likely to cause serious harm goes to the Privacy Commissioner and affected people as soon as practicable. Treat the Commissioner's 72-hour benchmark as the target and verify it. DK. |

## Safety design

- Family violence and coercive control occur inside separated families. Never
  expose one parent's residence, workplace, school, new phone or city to the other
  through directory, invitation, notification or error text.
- Quick exit, Help and sign-out work from every onboarding and denial screen.
- Show only helplines that are verified and current at release. Candidates, DK:
  emergency 111; Are You OK family violence line 0800 456 450; Women's Refuge crisis
  line 0800 733 843; Shine 0508 744 633; 1737 (free call or text); Netsafe 0508 638
  723; Oranga Tamariki 0508 326 459. [N12](sources.md#n12) Never present them as a
  channel monitored by the app.
- A protection order, safety order or allegation triggers a human-reviewed
  temporary restriction with scope, reviewer and deadline, never automatic
  exclusion. Do not infer victim or respondent from gender or role.
- There is no general mandatory-reporting duty on individuals, but any person may
  report concerns, and staff who handle concerns need training, a secure channel
  and a documented decision path. [N11](sources.md#n11)

## Records and exports

- Court documents are restricted. Do not publish, index or link them publicly;
  Family Court proceedings have publication limits. [N04](sources.md#n04)
- Exports are scoped to the requester's authority, redact third parties and
  restricted content, expire, and are reauthorised at download.
- Message and plan history is append-only. Corrections add a version.
- Do not offer "send to court", "send to lawyer" or "send to Inland Revenue" as an
  integration. No court, IRD or provider credential is created by this reference.

## Tikanga and inclusion

- Treat the child's identity, culture, language and whānau relationships as part
  of welfare content, not as profile fields to collect.
- Offer te reo Māori as a supported language for the interface once translations
  are reviewed by fluent speakers. Do not machine-translate legal or safety text.
- Allow for wider whānau and kin carers through an approved supported path; do not
  grant them parent permissions by default.

## AI and automation boundaries

- No autonomous legal advice, filing or scoring of parents.
- AI never decides harm, authority, contact or removal. It may help draft a calmer
  message that the parent reviews and sends.
- Real family content is not sent to a model provider until processor,
  residency, retention and no-training terms are approved. Draft-first gates stay.
- Disclose AI use plainly. Check Privacy Commissioner guidance on AI before launch.
  DK.

## Support and operations

Support staff see the minimum needed through audited, time-bound access and
cannot read messages or documents by default. Incident response names a privacy
officer (the Act requires one), a Commissioner-notification owner and a
communication template that never reveals one parent's data to the other. DK.
