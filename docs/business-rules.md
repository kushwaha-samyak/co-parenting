# Business contracts

Family is the relationship boundary; each parent has a separate account and tier. Children have no login. Roles apply equally to both parents. No location monitoring, read surveillance or parent ranking.

1. Every message including its subject is checked; only abuse/threats block sending. Harsh, provocative, plan/legal concerns warn with reasons and allow explicit confirmation. Sender identity comes from the session, never request fields.
2. Re-check suggested text. Drop negative sentences and explain omissions. Avoid dangling references and invented factual details. A neutral fallback must itself pass checks. Exact applied notice hours must appear in plan warnings; absence of a plan must never imply one exists.
3. Sent messages/attachments are immutable; preserve timestamps, previous hash and message hash. Imports are labelled read-only and never confused with app-origin messages. Hash chains detect modification but alone do not establish court admissibility.
4. Documents retain versions. Only one reviewed document is applied. Applying rules atomically changes generated care/handovers; reference-only documents do not. Do not infer a schedule before review.
5. Swaps start requested. Only the other family parent may agree or decline. A request alone never changes care; an agreed swap does, with regenerated handovers and an immutable written record. Notice warnings do not fabricate consent.
6. Events: School, Reminder, Health, Travel, Activities, Handover, Other. Generated handovers cannot be casually edited as ordinary events. Travel rules come from the applied document, with itinerary/consent review.
7. School items are extracted into reviewable candidates; explicit mode controls automatic addition. Keep provenance, prevent duplicate ingestion, support a real compensating undo and remove raw email according to an approved retention policy.
8. Moments require both parents' agreement. Strip location metadata and apply agreed face/privacy/download controls before disclosure, including the API/file boundary.
9. Only health records, visit outcomes, prescriptions, medications and dose logs require Advanced. Health calendar appointments remain Essentials. Tier is per account; a trial is 14 days. Record prescribed dosing only; never recommend doses. Health records lock after 24 hours; corrections retain history. Dose commands must deduplicate across both homes.
10. Assistant/voice actions produce reviewable drafts before any permanent operation. Analysis requires consent and lawful import authority. Protected mode must enforce configured contact restrictions server-side. Help and Quick exit remain reachable everywhere; quick exit cannot promise deletion of OS/app history.
11. AU-first, country/state-aware information, minimum child data, Australian residency for future hosted sensitive processing. Local fixtures must be synthetic. No cloud integrations or real billing are implied by local development.

All consequential writes use stable command identity and persist the result with the effect. Same command/same body returns the original result; same command/different body conflicts. Lost response does not authorize a new command. Family scope, input bounds, allowed state transition and current entitlement are rechecked on the server.
