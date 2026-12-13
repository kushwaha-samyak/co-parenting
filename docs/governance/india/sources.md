# India source register

Retrieval date: **13 December 2026**. Evidence status is recorded per source; see the key below. Only sources marked `statutory_text_retrieved_selected_sections_reviewed` or `official_guidance_reviewed` had passages read, and those passages are listed under "Reviewed". Everything else is a locator, a search summary or drafter knowledge and must be verified before a rule is encoded. See [change control](law-and-jurisdictions.md#change-control).

## Known research limits

- indiacode.nic.in (the India Code) timed out or blocked from the research network, so most central statutes were not read. MHA, MeitY, CERT-In, HCCH and CARA hosts worked.
- No state statute, state rule or High Court rule was retrieved. Customary and tribal law notes are directional and need local counsel.
- This is not legal advice and has not been reviewed by an Indian lawyer.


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

### I01

**Guardians and Wards Act 1890 (India Code)**

- Source: <https://www.indiacode.nic.in/bitstream/123456789/15280/1/guardians_and_wards_act,_1890.pdf>
- Retrieval: `access_failed_not_verified`; HTTP/result `error:TimeoutError`.
- Research use: General court route for guardianship and custody; welfare of the minor.
- Caveat: indiacode.nic.in timed out (HTTP 504) from the research network. A search excerpt of the official PDF (poor OCR) described s 7 (appointment on the minor's welfare) and ss 25 to 29 (custody, removal from jurisdiction). Not read here; read the official text.

### I02

**Hindu Minority and Guardianship Act 1956 s 6 (India Code); Gita Hariharan v Reserve Bank of India (1999); ABC v State (NCT of Delhi) (2015)**

- Source: <https://www.indiacode.nic.in/bitstream/123456789/1649/1/195632.pdf>
- Retrieval: `access_failed_not_verified`; HTTP/result `error:TimeoutError`.
- Research use: Natural guardians; the proviso on a child under five; mother and unmarried-mother standing.
- Caveat: indiacode timed out. A search excerpt of the official PDF described s 6: father, and after him the mother, with a proviso that custody of a child under five should ordinarily be with the mother. The excerpt skipped clauses (b) and (c). Case law not retrieved. Treat as a court-applied presumption, not a product rule.

### I03

**Law Commission of India Report 257 (2015), reforms in guardianship and custody laws**

- Source: <https://lawcommissionofindia.nic.in/reports/report257.pdf>
- Retrieval: `access_failed_not_verified`; HTTP/result `404`.
- Research use: Joint custody and shared parenting recommendation.
- Caveat: Guessed report URLs returned 404. Not verified.

### I04

**Supreme Court: Gaurav Nagpal v Sumedha Nagpal (2009); Vivek Singh v Romani Singh (2017); Yashita Sahu v State of Rajasthan (2020)**

- Source: none (not retrieved)
- Retrieval: `not_retrieved`.
- Research use: Welfare paramount; joint custody; visitation and video contact.
- Caveat: Drafter knowledge only.

### I05

**Hindu Marriage Act 1955 ss 13B, 26; Special Marriage Act 1954; Amardeep Singh v Harveen Kaur (2017); Shilpa Sailesh v Varun Sreenivasan (2023)**

- Source: none (not retrieved)
- Retrieval: `not_retrieved`.
- Research use: Custody orders in matrimonial cases; mutual consent; Article 142.
- Caveat: Drafter knowledge only; official text not reachable from the research network.

### I06

**Family Courts Act 1984 ss 9, 11; Hindu Marriage Act s 22; Special Marriage Act s 33 (India Code)**

- Source: <https://www.indiacode.nic.in/indiacode/bitstream/123456789/4429/1/a1984-66.pdf>
- Retrieval: `access_failed_not_verified`; HTTP/result `error:TimeoutError`.
- Research use: Family Courts, settlement duty, in camera hearings, publication bar.
- Caveat: indiacode timed out. A search excerpt of the official PDF described s 9 (duty to assist settlement) and s 11 (in camera). Not read here. HMA s 22 and SMA s 33 are drafter knowledge.

### I07

**HCCH status table: Convention of 25 October 1980 on the Civil Aspects of International Child Abduction**

- Source: <https://www.hcch.net/en/instruments/conventions/status-table/?cid=24>
- Retrieval: `official_guidance_reviewed`; HTTP/result `200`.
- Reviewed: The alphabetical list of Contracting Parties was read: Iceland, Iraq and Ireland are adjacent with no India entry; Australia is listed.
- Research use: India is not a Contracting Party to the 1980 Hague Abduction Convention.
- Caveat: Case law on foreign orders (V. Ravi Chandran v Union of India (2010); Nithya Anand Raghavan v State (NCT of Delhi) (2017)) is drafter knowledge, not retrieved.

### I08

**Protection of Children from Sexual Offences Act 2012 ss 19, 21 (India Code)**

- Source: <https://www.indiacode.nic.in/bitstream/123456789/9318/1/sexualoffencea2012-32.pdf>
- Retrieval: `access_failed_not_verified`; HTTP/result `error:TimeoutError`.
- Research use: Duty to report; penalty for failure.
- Caveat: indiacode timed out. See I08a for the official handbook that was read.

### I08a

**NCPCR User Handbook on the POCSO Act 2012**

- Source: <https://ncpcr.gov.in/public/viewPdf/17834007756a4c8947aee09_175585670368a83f3faec2c_userhandbook.pdf>
- Retrieval: `official_guidance_reviewed`; HTTP/result `200`.
- Reviewed: Handbook passages on ss 19 and 21.
- Research use: Confirms that s 19 reporting by any person, including a child, is mandatory, that s 21 punishes failure to report or record (not a child), and that police report to the Child Welfare Committee within 24 hours (s 19(6)).
- Caveat: Secondary to the Act. The "six months" penalty figure comes from a search excerpt of the Act, not the handbook.

### I09

**Protection of Women from Domestic Violence Act 2005 (India Code)**

- Source: <https://www.indiacode.nic.in/bitstream/123456789/2021/5/A2005-43.pdf>
- Retrieval: `access_failed_not_verified`; HTTP/result `error:TimeoutError`.
- Research use: Protection, residence, monetary and custody orders; s 21 custody.
- Caveat: indiacode timed out. A search excerpt described s 21 (temporary custody and visitation arrangements), s 23 and s 26. Not read here.

### I10

**Digital Personal Data Protection Act 2023 (MeitY PDF)**

- Source: <https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: s 2(f) (child is under eighteen), s 9(3) (no tracking, behavioural monitoring or targeted advertising directed at children), and the Schedule entry for breach of s 9 (penalty up to two hundred crore rupees).
- Research use: Children's data duties and penalties.
- Caveat: Whether the operator is a Data Fiduciary or Significant Data Fiduciary was not assessed.

### I11

**Digital Personal Data Protection Rules 2025, G.S.R. 846(E) (MeitY gazette PDF)**

- Source: <https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: Notification header (New Delhi, 13 November 2025); Rule 1(2) to (4) commencement; Rule 10(1).
- Research use: Commencement phasing and Rule 10 verifiable parental consent.
- Caveat: Rule 1(2): Rules 1, 2 and 17 to 21 commence on publication. Rule 1(3): Rule 4 one year after publication. Rule 1(4): Rules 3, 5 to 16, 22 and 23 (including Rule 10) eighteen months after publication. The gazette is dated 13 November 2025 but the PIB backgrounder (I11a) says 14 November 2025, so Rule 10 starts 13 or 14 May 2027; use 13 May as the earliest date. A corrigendum dated 16 December 2025 is reported on the MeitY page and was not read.

### I11a

**PIB backgrounder: DPDP Rules 2025 Notified**

- Source: <https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190655&reg=48&lang=2>
- Retrieval: `official_guidance_reviewed`; HTTP/result `200`.
- Reviewed: States that the Rules were notified on 14 November 2025.
- Research use: Official press description of the notification date and framework.
- Caveat: Differs by one day from the gazette header; see I11.

### I11b

**MeitY page for the DPDP Rules 2025 and related documents**

- Source: <https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa>
- Retrieval: `empty_body_not_verified`; HTTP/result `200`.
- Research use: Locator for the corrigendum and the enforcement timeline.
- Caveat: Page rendered no text. A search summary listed a corrigendum dated 16 December 2025 and an enforcement timeline; neither was read.

### I12

**Vibhor Garg v Neha, Supreme Court of India, 14 July 2025, SLP(C) No. 21195 of 2021 (LiveLaw copy, 2025 LiveLaw (SC) 694)**

- Source: <https://www.livelaw.in/pdf_upload/2025-livelaw-sc-694-vibhor-garg-v-neha-14-jul-2025-610015.pdf>
- Retrieval: `official_guidance_reviewed`; HTTP/result `200`.
- Reviewed: Reasoning on Indian Evidence Act s 122 and the passage that the phone "is no different from an eavesdropper".
- Research use: Admissibility of a spouse's secret recording of a call in matrimonial proceedings.
- Caveat: A third-party copy of the judgment. Neutral citations differ across secondary sources, so cite the SLP number and date. Admissibility is not lawfulness of recording or sharing.

### I12a

**Bharatiya Sakshya Adhiniyam 2023 (MHA gazette PDF)**

- Source: <https://www.mha.gov.in/files/documents/250882_english_01042024_0.pdf>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: s 63(1) text including "semiconductor memory" and "communication device".
- Research use: Admissibility of electronic records; the s 63 certificate.
- Caveat: Commencement on 1 July 2024 and the Schedule certificate format come from search summaries, not from reading the PDF. The Evidence Act s 122 equivalent (s 121) is drafter knowledge.

### I13

**Information Technology Act 2000 ss 43A, 66E, 67, 69 and electronic signature provisions; SPDI Rules 2011; MeitY AI governance guidance**

- Source: none (not retrieved)
- Retrieval: `not_retrieved`.
- Research use: Interim data security baseline, recording and sharing offences, electronic signatures.
- Caveat: MeitY-hosted PDFs found were draft bills, not the consolidated Act. Drafter knowledge only.

### I13a

**CERT-In Directions of 28 April 2022 under s 70B(6) of the IT Act**

- Source: <https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf>
- Retrieval: `official_guidance_reviewed`; HTTP/result `200`.
- Reviewed: Direction (i) six-hour reporting; log retention for a rolling 180 days within Indian jurisdiction.
- Research use: Six-hour incident reporting and 180-day log retention within India.
- Caveat: Applies to service providers, intermediaries, data centres, body corporates and government organisations; applicability to this operator was not assessed.

### I14

**Uniform Civil Code Rules, Uttarakhand 2025 (state portal); Uniform Civil Code, Uttarakhand 2024**

- Source: <https://ucc.uk.gov.in/server/file/uploads/shared-files/ucc-rules-en.pdf>
- Retrieval: `locator_only`; HTTP/result `200`.
- Research use: State code: custody arises only in marital disputes, guardianship unchanged, Scheduled Tribes excluded.
- Caveat: Only the rules PDF was retrieved; the Act was not. The 27 January 2025 commencement and the content on custody come from search summaries of the Chief Minister's office and press commentary. The portal also reports later amendments (2025 and 2026) that were not read.

### I15

**Bharatiya Nagarik Suraksha Sanhita 2023 s 144 (MHA gazette PDF)**

- Source: <https://www.mha.gov.in/files/documents/250884_2english_01042024.pdf>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: s 144(1): maintenance for a wife, a legitimate or illegitimate child unable to maintain itself, and a parent.
- Research use: Maintenance for wife, children and parents.
- Caveat: Hindu Adoptions and Maintenance Act 1956 s 20 and Rajnesh v Neha (2020) are drafter knowledge.

### I16

**Mediation Act 2023 (eGazette)**

- Source: <https://egazette.gov.in/WriteReadData/2023/248775.pdf>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: s 1(3): in force on a date the Central Government appoints, with different dates for different provisions.
- Research use: Statutory mediation framework and its commencement.
- Caveat: Partial commencement (selected sections from 9 October 2023, notification S.O. 4384(E)) comes from an India Code footnote seen in a search summary, current to 6 October 2025. No later notification was found. Do not assume statutory mediation procedure is available.

### I17

**Justice K.S. Puttaswamy v Union of India (2017), Supreme Court of India**

- Source: <https://api.sci.gov.in/supremecourt/2012/35071/35071_2012_Judgement_24-Aug-2017.pdf>
- Retrieval: `locator_only`; HTTP/result `200`.
- Research use: Privacy as a fundamental right.
- Caveat: Retrieved from the Supreme Court API host; keywords matched but passages were not read.

### I18

**Indian Stamp Act 1899 and state Stamp Acts**

- Source: none (not retrieved)
- Retrieval: `not_retrieved`.
- Research use: Stamping of agreements and admissibility.
- Caveat: Drafter knowledge; state rules differ.

### I19

**Passports Act 1967 and passport rules for minors**

- Source: none (not retrieved)
- Retrieval: `not_retrieved`.
- Research use: Parental consent for a minor's passport.
- Caveat: Drafter knowledge.

### I20

**Advocates Act 1961; Bar Council of India Rules**

- Source: none (not retrieved)
- Retrieval: `not_retrieved`.
- Research use: Who may practise law; advertising limits.
- Caveat: Drafter knowledge.

### I21

**Juvenile Justice (Care and Protection of Children) Act 2015 (CARA PDF)**

- Source: <https://cara.wcd.gov.in/pdf/jj%20act%202015.pdf>
- Retrieval: `statutory_text_retrieved_selected_sections_reviewed`; HTTP/result `200`.
- Reviewed: s 74(1) and its penalty: imprisonment up to six months or fine up to two lakh rupees, or both.
- Research use: Restriction on disclosing a child's identity (s 74).
- Caveat: Section 74 covers reports about any inquiry, investigation or judicial procedure involving a child, not only protection proceedings.

### I22

**Government helplines: 112, 181, 1098, 1930, 14416**

- Source: <https://www.childlineindia.org/>
- Retrieval: `claim_not_found_on_page`; HTTP/result `200`.
- Research use: Safe help content.
- Caveat: The Childline page loaded but did not show 1098. The Tele-MANAS, cybercrime, 112 and WCD hosts failed from the research network. No number is verified; verify each before release.

### I23

**ISO 3166-2:IN subdivision codes (Wikipedia listing of the ISO standard)**

- Source: <https://en.wikipedia.org/wiki/ISO_3166-2:IN>
- Retrieval: `locator_only`; HTTP/result `200`.
- Reviewed: All 36 codes used in the catalogue are on the page. The page records the 23 November 2023 ISO code changes: Odisha IN-OR to IN-OD, Chhattisgarh IN-CT to IN-CG, Telangana IN-TG to IN-TS, Uttarakhand IN-UT to IN-UK.
- Research use: Catalogue codes for the 28 states and 8 union territories.
- Caveat: A secondary listing, not the ISO Online Browsing Platform. Confirm against ISO before shipping. Map legacy codes (IN-OR, IN-CT, IN-TG, IN-UT, IN-UL, IN-DN, IN-DD) as aliases for existing data.

