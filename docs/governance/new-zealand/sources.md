# New Zealand source register

Retrieval date: **13 December 2026**. Evidence status is recorded per source; see the key below. Only sources marked `statutory_text_retrieved_selected_sections_reviewed` or `official_guidance_reviewed` had passages read, and those passages are listed under "Reviewed". Everything else is a locator, a search summary or drafter knowledge and must be verified before a rule is encoded. See [change control](law-and-jurisdictions.md#change-control).

## Known research limits

- legislation.govt.nz current versions were retrieved, but only the listed sections were read. Case law (including Kacem v Bashir) and the Regulatory Systems (Courts) Amendment Bill status were not retrieved.
- Two Ministry of Justice FDR pages returned 404, so the free-FDR claim rests on search summaries.
- This is not legal advice and has not been reviewed by a New Zealand lawyer.


[Machine-readable retrieval evidence](source-retrievals.json) records the URL, final URL, HTTP outcome, page title, retrieved-body hash and evidence status for each source. Check it with `python3 -I docs/governance/validate-retrievals.py`.

## Evidence status key

| Status | Meaning |
| --- | --- |
| `statutory_text_retrieved_selected_sections_reviewed` | Official text retrieved and the listed sections read against it. |
| `official_guidance_reviewed` | Official guidance or judgment retrieved and the listed passages read. |
| `locator_only` | Page retrieved and keywords matched; provisions not read. A locator, not verification. |
| `search_summary_only` | Not fetched here. Content known only from a web-search summary; read the official text before relying on it. |
| `access_failed_not_verified` | Fetch failed (timeout, 403, 404 or error). Not verified. |
| `empty_body_not_verified` | HTTP 200 with no usable text. Not verified. |
| `claim_not_found_on_page` | Page retrieved but the specific claim was not on it. Not verified. |
| `not_retrieved` | No fetch attempted. Drafter knowledge only; verify before use. |

## Register

### N01

**Care of Children Act 2004 (legislation.govt.nz, version as at 17 February 2026)**

- Source: <https://www.legislation.govt.nz/act/public/2004/0090/latest/whole.html>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: ss 4 (welfare and best interests first and paramount), 5 and 5A (principles; family violence to be taken into account), 6 (child's views), 16 (exercise of guardianship, including important matters), 17 and 18 (who is a guardian), 46E (FDR mandatory before s 46R or s 48 applications, and its exemptions), 100 (Secretary is Central Authority).
- Research use: Welfare paramount, principles, guardianship, day-to-day care, family dispute resolution, Hague Convention provisions.
- Caveat: The Act has three Parts; the Hague provisions are in Part 2, not a Part 5. Section 18 makes a father identified on the birth certificate a guardian in cases where s 17(2) or (3) applies, so do not say a birth record never matters.

### N02

**Ministry of Justice material on Family Dispute Resolution (free from 1 July 2025)**

- Source: <https://www.justice.govt.nz/family/care-of-children/family-dispute-resolution/>
- Retrieval: `access_failed_not_verified`; HTTP/result `404`.
- Research use: FDR provider and cost.
- Caveat: The two official page URLs tried returned 404. A web search summary of justice.govt.nz pages and a Ministry OIA response said FDR mediation became free from 1 July 2025 through a single contracted provider (Fair Way Resolution), with up to 12 hours funded. Not read here. The statutory requirement is verified under N01 s 46E.

### N03

**Family Violence Act 2018 (legislation.govt.nz)**

- Source: <https://www.legislation.govt.nz/act/public/2018/0046/latest/whole.html>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: s 9 (meaning of family violence), the principles on coercive or controlling behaviour and children's vulnerability, Part 3 (police safety orders), s 112 (offence to breach a protection order).
- Research use: Protection orders, police safety orders, definition of family violence.
- Caveat: Pending changes on coercive control were not checked.

### N04

**Family Court Act 1980 (legislation.govt.nz)**

- Source: <https://www.legislation.govt.nz/act/public/1980/0161/latest/whole.html>
- Retrieval: `locator_only`; HTTP/result `200`.
- Research use: Publication and reporting limits on Family Court proceedings.
- Caveat: Contents list ss 11B (publication of reports of proceedings), 11C (identifying information) and 11D (vulnerable person); the operative text was not read.

### N05

**Child Support Act 1991 (legislation.govt.nz)**

- Source: <https://www.legislation.govt.nz/act/public/1991/0142/latest/whole.html>
- Retrieval: `locator_only`; HTTP/result `200`.
- Research use: Inland Revenue administers child support.
- Caveat: Retrieved; keywords matched and the Act defines the Commissioner as the Commissioner of Inland Revenue. Assessment rules were not read.

### N06

**Privacy Act 2020 (legislation.govt.nz)**

- Source: <https://www.legislation.govt.nz/act/public/2020/0031/latest/whole.html>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: s 27 (restricted application of IPPs for an individual agency acting solely for personal or domestic affairs, and the exception in s 27(3)), IPP 3A, IPP 12, IPP 13, ss 114 and 115 (notify the Commissioner and affected individuals as soon as practicable), s 201 (privacy officers), and the definition covering an overseas agency carrying on business in New Zealand.
- Research use: Operator duties, IPPs 1 to 13, breach notification, personal or domestic affairs.
- Caveat: The statute says "as soon as practicable". The 72-hour figure is Commissioner guidance (N16), not statute.

### N07

**Ministry of Justice: New privacy information principle now in force (IPP 3A)**

- Source: <https://www.justice.govt.nz/about/news-and-media/news/new-privacy-information-principle-in/>
- Retrieval: `official_guidance_reviewed`; HTTP/result `200`.
- Reviewed: Page text confirms IPP 3A and the 1 May 2026 date.
- Research use: IPP 3A took effect on 1 May 2026.
- Caveat: Royal assent is given as 23 or 24 September 2025 in different secondary sources.

### N08

**Crimes Act 1961 (legislation.govt.nz)**

- Source: <https://www.legislation.govt.nz/act/public/1961/0043/latest/whole.html>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: s 216B(1) and (2)(a) (party to the communication is excepted); contents list for ss 216G to 216N (intimate visual recordings, including prohibitions on making and publishing).
- Research use: Interception of private communications; intimate visual recordings.
- Caveat: The exact wording of ss 216G to 216N was not read.

### N09

**Kacem v Bashir [2010] NZSC 112; Hague Convention status**

- Source: none (not retrieved)
- Retrieval: `not_retrieved`.
- Research use: Relocation tests.
- Caveat: Drafter knowledge. Hague machinery in the Act is verified under N01.

### N10

**Office of the Privacy Commissioner: Biometric Processing Privacy Code and Health Information Privacy Code 2020 pages**

- Source: <https://www.privacy.org.nz/privacy-act-2020/codes-of-practice/biometric-processing-privacy-code/>
- Retrieval: `locator_only`; HTTP/result `200`.
- Research use: Codes that apply if biometrics or health features are added.
- Caveat: Both code pages were retrieved (the health code page as a separate fetch); their content was not read. Neither is in scope now.

### N11

**Oranga Tamariki Act 1989 (legislation.govt.nz)**

- Source: <https://www.legislation.govt.nz/act/public/1989/0024/latest/whole.html>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: s 15 (any person who believes a child is harmed or has concerns may report to the chief executive or a constable) and s 16 (no civil, criminal or disciplinary proceedings for a report unless in bad faith).
- Research use: Voluntary reporting of concerns about a child.

### N12

**Women's Refuge: crisis line 0800 REFUGE (0800 733 843)**

- Source: <https://womensrefuge.org.nz/>
- Retrieval: `official_guidance_reviewed`; HTTP/result `200`.
- Reviewed: Page shows 0800 733 843.
- Research use: Safe help content.
- Caveat: Verified numbers: 111 (Netsafe page), Women's Refuge, Shine (N12a), Oranga Tamariki (N12b). Not verified: Are You OK 0800 456 450 (page rendered no text) and Netsafe 0508 638 723 (not on the page). Re-verify at release.

### N12a

**Shine helpline 0508 744 633**

- Source: <https://www.shine.org.nz/>
- Retrieval: `official_guidance_reviewed`; HTTP/result `200`.
- Reviewed: Page shows 0508 744 633, free and 24/7.
- Research use: Safe help content.

### N12b

**Oranga Tamariki: concerns about a child 0508 326 459**

- Source: <https://www.orangatamariki.govt.nz/contact-us/>
- Retrieval: `official_guidance_reviewed`; HTTP/result `200`.
- Reviewed: Page shows 0508 326 459, free 24/7.
- Research use: Safe help content.

### N12c

**1737 Need to talk? Digital Hub**

- Source: <https://1737.org.nz/>
- Retrieval: `locator_only`; HTTP/result `200`.
- Research use: Mental health support.
- Caveat: Page title and content confirm the 1737 service; the free call or text wording was not read.

### N12d

**Netsafe**

- Source: <https://netsafe.org.nz/>
- Retrieval: `claim_not_found_on_page`; HTTP/result `200`.
- Research use: Online harm support.
- Caveat: Page confirms the 111 prompt but not 0508 638 723.

### N12e

**Are You OK family violence information line**

- Source: <https://areyouok.org.nz/>
- Retrieval: `empty_body_not_verified`; HTTP/result `200`.
- Research use: Safe help content.
- Caveat: Page rendered no text; 0800 456 450 is not verified.

### N13

**Harmful Digital Communications Act 2015 (legislation.govt.nz)**

- Source: <https://www.legislation.govt.nz/act/public/2015/0063/latest/whole.html>
- Retrieval: `locator_only`; HTTP/result `200`.
- Research use: Communication principles and the Approved Agency.
- Caveat: Contents confirm the communication principles and the Approved Agency; the agency's name (Netsafe) did not appear in the retrieved text.

### N14

**Children's Act 2014 (legislation.govt.nz)**

- Source: <https://www.legislation.govt.nz/act/public/2014/0040/latest/whole.html>
- Retrieval: `locator_only`; HTTP/result `200`.
- Research use: Child protection policy duties on certain organisations.
- Caveat: Contents list a child protection policy section; the scope of organisations was not read.

### N15

**Electronic Transactions Act 2002 (legislation.govt.nz)**

- Source: <https://www.legislation.govt.nz/act/public/2002/0035/latest/whole.html>
- Retrieval: `locator_only`; HTTP/result `200`.
- Research use: Electronic signatures.
- Caveat: Contents list ss 22 to 24 (legal requirement for signature; presumption about reliability of electronic signatures); wording not read.

### N16

**Office of the Privacy Commissioner: notify a serious privacy breach**

- Source: <https://www.privacy.org.nz/responsibilities/privacy-breaches/notify-us/>
- Retrieval: `official_guidance_reviewed`; HTTP/result `200`.
- Reviewed: Page states notification is a legal obligation and that the Commissioner would ideally be told within 72 hours of becoming aware.
- Research use: Commissioner guidance on notification timing.

### N17

**Lawyers and Conveyancers Act 2006 (legislation.govt.nz)**

- Source: <https://www.legislation.govt.nz/act/public/2006/0001/latest/whole.html>
- Retrieval: `locator_only`; HTTP/result `200`.
- Research use: Reserved areas of legal work.
- Caveat: Contents list s 24 (reserved areas of work for lawyers); wording not read.

### N18

**ISO 3166-2:NZ subdivision codes (Wikipedia listing of the ISO standard)**

- Source: <https://en.wikipedia.org/wiki/ISO_3166-2:NZ>
- Retrieval: `locator_only`; HTTP/result `200`.
- Reviewed: All 17 codes used in the catalogue appear on the page (NZ-NTL to NZ-STL and NZ-CIT).
- Research use: Catalogue codes for the 16 regions and the Chatham Islands Territory.
- Caveat: A secondary listing, not the ISO Online Browsing Platform. Confirm against ISO before shipping.

