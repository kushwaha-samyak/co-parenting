# Governance reference by country

Development reference for API and mobile engineers building Common Ground, the
co-parenting coordination app for separated or divorced parents. Each country
folder is a research baseline, not legal advice, compliance certification or
evidence of deployed controls.

| Country | Folder | Baseline | Status |
| --- | --- | --- | --- |
| India (28 states, 8 union territories) | [india](india/README.md) | 13 December 2026 | Full set on `main`; 11 of 28 sources read, the rest flagged |
| New Zealand (national, no states) | [new-zealand](new-zealand/README.md) | 13 December 2026 | Full set on `main`; 10 of 23 sources read, the rest flagged |
| Australia (Commonwealth, 6 states, 2 territories) | [australia](australia/README.md) | 13 December 2026 | Full set on `main`, with source retrieval evidence and a validator |

The [shared API and data design](api-and-data.md) applies to every country; each
folder adds only its own deltas.

## First implemented API slice

The [governance declaration specification](../specs/governance-declarations-v1.md)
and [scope manifest](../../api/scopes/governance.v1.json) bind the first five
protected declaration operations to canonical OpenAPI, tests, migration and
release evidence. It accepts geographic country labels worldwide, validates AU
subdivisions and treats other regions as self-declared. It activates no country's
legal pack and does not compare/share members' declarations or grant parent
permissions. All broader candidate contracts below remain proposed.

## Shared rules every country follows

1. **Two contexts, always.** Record the adult's usual residence (account-private)
   separately from where the child usually lives (shared with authorised family
   participants). Neither is legal verification of court jurisdiction.
2. **Membership is not authority.** Being in a family workspace does not prove
   parentage, guardianship, parental responsibility or lawful contact. Authority
   is scoped by child, topic and effective period, and is reviewed.
3. **Orders beat the app.** A court order, protection order or statute outranks
   any in-app agreement. An in-app confirmation is a coordination record, never
   an enforceable agreement or a court order.
4. **Default deny on safety.** Unknown, stale or unreviewed legal state keeps the
   affected capability unavailable or informational. Help, Quick exit, sign-out
   and personal rights requests always stay reachable.
5. **No silent defaults.** Country and region are chosen explicitly. Never infer
   them from locale, IP, device region or server region.
6. **Proposed is not implemented.** Routes, fields and tables in these folders
   are design candidates. Change `api/openapi.yaml`, regenerate clients and only
   then treat a contract as real.
7. **Minimum child data.** Children have no login. Do not collect religion,
   caste, citizenship, immigration status, precise addresses or identity
   documents at signup.

## Status labels used in every country folder

| Label | Meaning | What developers may conclude |
| --- | --- | --- |
| Confirmed requirement | The owner's instruction | Build to it |
| Sourced finding | Identified in official text or guidance, with a source ID | Encode only after checking the provision, version and commencement |
| Drafter knowledge | Stated from legal background but not retrieved in this research | Treat as a lead; verify before relying on it |
| Review gate | Unresolved applicability or policy | Keep the capability unavailable or informational |

Source IDs link to each country's `sources.md`, which records per source whether
the text was actually read (`statutory_text_retrieved_selected_sections_reviewed`,
`official_guidance_reviewed`) or is only a locator, a search summary, a failed
fetch or drafter knowledge. A retrieved index entry is not proof that a provision
is in force or applies to this product.

Run `python3 -I docs/governance/validate-retrievals.py` for India and New Zealand
and `python3 -I docs/governance/australia/validate.py` for Australia before
changing any governance file.

## How to add a country

Copy the seven-file layout used by [australia](australia/README.md) and [india](india/README.md): README,
law-and-jurisdictions, onboarding-and-authority, api-and-data,
privacy-records-and-safety, delivery-and-assurance, sources. Reuse the shared
rules above and record country-specific gates; do not fork the data model.
