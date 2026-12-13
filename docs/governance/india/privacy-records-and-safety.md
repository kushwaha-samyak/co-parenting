# India privacy, records and safety

Status: research-based requirements. Product, security, privacy and legal owners
approve each point before real family data is processed. See also
[privacy and security boundaries](../../architecture/privacy-security.md).

## Roles under the DPDP Act

The operator decides purposes and means for family data, so it is a Data
Fiduciary. Cloud, email, push and any AI vendor are Data Processors. A parent who
enters a child's data in a personal capacity is not a fiduciary, but the operator
still needs a lawful basis and, from 13 May 2027, verifiable parental consent for
the child's data. [I10](sources.md#i10), [I11](sources.md#i11) Whether the operator
is a Significant Data Fiduciary (extra audit and impact-assessment duties) depends
on a government notification; check before launch. DK.

## Data principles

| Principle | Requirement |
| --- | --- |
| Purpose and notice | Itemised notice in plain language before collection, naming purposes, rights, grievance contact and the Data Protection Board route. Separate notices for terms and optional processing. |
| Consent | Free, specific, informed, unambiguous and withdrawable as easily as given. Do not bundle optional sharing with the service. |
| Children | Anyone under 18 is a child. No tracking, behavioural monitoring or targeted advertising aimed at children, even with parental consent. No advertising in the product. |
| Minimisation | No Aadhaar, religion, caste, precise address or document collection at signup. Child records hold only what the plan needs. |
| Accuracy and retention | Erase when the purpose ends or consent is withdrawn unless a law requires retention. Write the schedule. |
| Security | Reasonable safeguards: encryption in transit and at rest, access control, audit. Notify the Board and affected people of a breach as the Rules require, and meet the CERT-In six-hour incident report. [I13](sources.md#i13) |
| Rights | Access, correction, erasure, grievance redressal and nomination. Provide a rights channel and respond within the stated period. |
| Cross-border | Transfers are allowed unless the government restricts a country. Record every processor location and watch notifications. |

## Safety design

- Family violence and coercive control exist inside separated families. Never
  expose one parent's residence, workplace, school, new phone or new city to the
  other through directory, invitation, notification or error text.
- Quick exit, Help and sign-out work from every onboarding and denial screen.
- Show only helplines that are verified and current at release. Candidates, DK,
  to verify before shipping: emergency 112, Women Helpline 181, Childline 1098,
  National Cyber Crime Reporting 1930 or cybercrime.gov.in, Tele-MANAS 14416.
  [I22](sources.md#i22) Never present them as a monitored reporting channel for the app.
- A protection order or an allegation triggers a human-reviewed temporary
  restriction with scope, reviewer and deadline, never automatic exclusion.
- Do not infer who is the victim or aggressor from gender, role or who joined
  first. Protection law is gendered in places; the app is not.
- POCSO s 19 duties are statutory. An app flow must never delay or replace a
  report. Staff handling concerns need training and a secure channel. [I08](sources.md#i08)

## Records and exports

- Court documents are restricted. Do not publish, index or link them publicly;
  statutes bar publication of matrimonial proceedings without court leave.
  [I06](sources.md#i06)
- Exports are scoped to the requester's authority, redact third parties and
  restricted content, expire, and are re-authorised at download.
- Message and plan history is append-only. Corrections add a new version rather
  than rewriting history. Export for evidence uses the Bharatiya Sakshya Adhiniyam
  s 63 certificate route only with qualified review. [I12](sources.md#i12)
- Do not offer "send to court" or "send to lawyer" as an integration.

## AI and automation boundaries

- No autonomous legal advice, no drafting for filing, no scoring of parents.
- AI never decides guilt, safety risk, authority or removal. It may help a parent
  draft a calmer message, and the parent reviews and sends.
- Real family content is not sent to a model provider until the processor,
  residency, retention and no-training terms are approved. Existing draft-first
  and processor gates stay.
- Disclose AI use plainly. Refer to MeitY's AI governance guidance when the policy
  is written. DK. [I13](sources.md#i13)

## Support and operations

Support staff see the minimum needed, through audited, time-bound access. Support
cannot read messages or documents by default. Incident response names a privacy
contact, a Board and CERT-In reporting owner, and a communication template that
does not reveal one parent's data to the other.
