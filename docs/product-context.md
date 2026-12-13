# Common Ground product context

This is the agent's product orientation, not a second business-rule specification.
The canonical [business contracts](business-rules.md) own exact behavior. Read the
affected current implementation and acceptance evidence before claiming delivery.

## Who and why

Two equal parents use separate personal accounts to coordinate shared care with
less conflict. The family relationship is the authority boundary; a generic group
membership must not silently grant the role of the other parent. Children do not
sign in. Personal subscriptions and private wellbeing content remain personal.
The app is AU-first, country/state aware and minimizes child data.

Mandatory adult residence country/state and separate family care jurisdiction
are confirmed requirements. Use the [Australian governance reference](governance/australia/README.md)
for federal/all-state research, authority/safety journeys, proposed API/data
design and unresolved legal review gates. Location declaration is not legal
verification, and overseas departure must not automatically remove a parent.
The [private declaration API foundation](specs/governance-declarations-v1.md) is
development-deployed. The [mobile setup increment](verification/mobile-onboarding-2026-12-13.md)
adds required native location inputs and policy acknowledgement; its build/release
status and explicitly deferred device acceptance are recorded separately. Reviewed
shared authority and real-family/legal release gates remain pending.

The product offers calm communication, trustworthy records, reviewed parenting
rules and predictable coordination. It does not monitor location or reading,
rank parents, diagnose, prescribe doses, establish court admissibility, or turn
AI suggestions into authority. Help and Quick exit must remain reachable.

## Domain map

| User outcome | Atlas page | Authoritative rule/source |
| --- | --- | --- |
| Sign in, establish family, respect protected contact | 03 | [Identity](architecture/auth-domain.md), [mobile auth](architecture/google-mobile-auth.md) |
| Check, review, confirm, send and recover an immutable message | 04 | [Business rules](business-rules.md), [recovery contract](architecture/message-send-recovery.md) |
| Review document versions; explicitly apply one parenting plan | 05 | [Rules](business-rules.md), [schema ownership](database.md) |
| View care, handovers, ordinary events; request another parent's swap decision | 06 | [Calendar research](research/plan-calendar-analysis.md), [rules](business-rules.md) |
| Review school candidates, prevent duplicates and undo supported effects | 07 | [Rules](business-rules.md), [roadmap](https://github.com/kushwaha-samyak/co-parenting/issues/108) |
| Share Moments only after both parents agree | 08 | [Consent and file rules](business-rules.md) |
| Record health and prescribed doses under personal entitlements | 09 | [Health rules](business-rules.md) |
| Get reviewable assistant/voice proposals and consented summaries | 10 | [Agentic roadmap](https://github.com/kushwaha-samyak/co-parenting/issues/108) |
| Get regional guidance, personal tiers and trial behavior | 11 | [Rules](business-rules.md), [delivery plan](delivery-plan.md) |

Use [atlas pages 00–02](architecture-atlas/README.md) for orientation, 12 for
contracts and 13 for operations. Those diagrams include proposals as well as
implemented code; they are not an endpoint registry.

## Invariants agents must recognize

- Subject and body are checked; abuse/threats block, other concerns require
  review/confirmation. Sender authority comes from the verified session.
- Sent records are immutable. Consequential writes atomically persist the effect
  and stable command result. Same key/body replays; changed body conflicts.
  A lost response is an unknown outcome, not permission to create a new command.
- Document extraction produces candidates. Only a reviewed, explicitly applied
  version changes care. A requested/declined swap does not change care; only the
  authorised other parent's agreement can do so.
- Server-side membership, protected-contact rules, versions, consent and current
  entitlement govern both writes and disclosure, including files and workers.
- AI and imported content produce drafts/evidence, not consent or permission.
  Reauthorise at execution and disclosure. Do not send family data to a provider
  without an approved processing/retention/residency decision.

## Design sources and reuse

Keep the five-tab, paper/forest palette and rounded control language from the
[retained prototype analysis](research/prototype-analysis.md). The historical
interactive sources are under `docs/sources/`; original domain screenshots are
indexed in [the architecture reference](architecture/README.md). The
[current shared mobile design evidence](verification/mobile-design-2026-12-11.md)
and [snapshot](architecture/mobile-design-snapshots/2026-12-11.json) record later
navigation/login decisions. Read existing UI and theme code before introducing
new tokens or components. Screenshots guide appearance, not business authority.

Use shared accessible controls and feature components. Preserve loading, empty,
denied, unavailable, stale, pending and retry states; never fabricate analytics,
extraction, agreement or successful sends. Test keyboard, safe areas, enlarged
text and reduced motion on the changed native journey.

## What exists versus what is planned

The repository contains Expo Router/TypeScript mobile code and a Go/Gin API,
local synthetic JSON persistence, hosted Cognito/Google identity, PostgreSQL
adapters, private file and durable delivery code. The AWS development pilot
supersedes the original Azure proposal for development; see
[AWS architecture](architecture/aws-development.md) and dated verification.
Code presence does not establish live deployment or whole-feature acceptance.
Local auth-off is loopback/emulator synthetic testing only.

The [roadmap](https://github.com/kushwaha-samyak/co-parenting/issues/108) describes MVP 1–4 and
GitHub planning, including future WhatsApp, summaries, wellbeing and provider
routing. These are not all implemented. Vertex-primary/Bedrock-failover is a
requested future direction, not permission to process real family data.
The [live delivery project](https://github.com/orgs/kushwaha-samyak/projects/1)
and dated verification record acceptance gaps; read the live issue before choosing work. The single-container modular API is the
[new structural target](architecture/repository-layout.md), not today's runtime.

The [12 December assistant architecture review](architecture/assistant/README.md)
evaluates the supplied private-assistant/voice plan. It recommends evaluating a
Bedrock AU route first because the requested Vertex Claude path has regional and
adapter gaps; the provider decision remains pending. Existing draft-first,
account-private wellbeing, consent and domain-authority rules remain canonical.
