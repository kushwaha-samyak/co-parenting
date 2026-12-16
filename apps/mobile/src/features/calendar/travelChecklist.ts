import type { components } from "@/api/openapi.gen";

type Scope = components["schemas"]["EventInput"]["travelScope"];
export type TravelStep = components["schemas"]["TravelChecklistItem"];

const steps: { step: TravelStep; label: string; overseas?: true }[] = [
  { step: "dates_shared", label: "Travel dates shared with the other parent" },
  { step: "transport_booked", label: "Flights or transport booked" },
  { step: "contact_shared", label: "Contact number while away shared" },
  { step: "health_ready", label: "Medication and health details ready" },
  { step: "passport_valid", label: "Passports checked and valid", overseas: true },
  { step: "entry_checked", label: "Visa and entry rules checked", overseas: true },
  { step: "insurance_arranged", label: "Travel insurance arranged", overseas: true },
  {
    step: "consent_checked",
    label: "Checked whether written consent is needed",
    overseas: true,
  },
];

/** Steps that apply to a trip. The API rejects overseas steps on other trips. */
export function travelSteps(scope: Scope) {
  return steps.filter((item) => !item.overseas || scope === "overseas");
}
