---
name: ux-workflow-quality
description: Use for user-facing flows, forms, navigation, dashboards, account or tenant switching and permissions UX. Check understandable names, accessible interactions, complete states and safe recovery across UI and API; not needed for purely internal code changes.
---

# UX workflow quality

Work with the product's current design system and stack skill. For the mobile app that is `docs/design/design-system.md`, which is mandatory and owner-controlled. Apply this to the
changed journey, not as permission to redesign the application. Start with the
user's goal, their authority/context, the action and its observable outcome.

## Start from the user's task

Use known user roles, task frequency, feedback and observed friction. State
uncertain assumptions; do not invent research or claim a usability study from
a developer's walkthrough. Reuse established design-system patterns. Show the
essential choices first, put advanced options behind clear disclosure, and keep
critical consequences visible rather than hiding them with advanced settings.

Use recognizable action labels and controls that look interactive. Keep the
primary path discoverable with a clear information hierarchy; do not depend on
color, hover or memorized identifiers. Show relevant context and existing choices
so users can recognize them rather than recall them. Break long tasks at useful
boundaries and show progress without adding needless steps.

## Make the context and next step obvious

- Display authorized human names and roles for people and organizations. Keep
  raw database/account IDs out of ordinary display labels. IDs remain valid in
  URLs, internal keys and intentional support diagnostics. If a name is missing,
  show an honest unavailable/loading label; do not invent one or expose the ID
  as a fallback. Resolve names through an authorized owner API/projection.
- Keep the active tenant, outlet or facility clear for scoped actions. Account
  switching must obtain and verify the target context before fetching its data;
  hide/reset the old context during transition. UI selection is not authority.
- Use consistent labels, units, currency, dates, statuses and placement. Explain
  consequential computed values and where authorized users maintain inputs.
- Expose one clear primary next action. Avoid surprising scroll jumps, hidden
  success below the fold or redirect loops. Move focus to the relevant result
  or error and preserve the user's work when possible.

## Implement the whole set of states

For each changed screen or action consider loading, empty, success, validation,
permission denial, stale/conflicting data, dependency failure and retry. Render
only the applicable states, but never disguise an unavailable service as an
empty list, zero balance or success. An empty state explains the next allowed
step. A failed command preserves inputs and provides a useful recovery action.

Prevent accidental double submission in the UI and use the server's idempotency
contract for consequential commands. Disable/pending UI alone does not protect
against duplicate effects. Optimistic behavior needs a safe rollback and must
not imply a stock/financial/clinical operation is final before acceptance.

When a retry's result is unknown, check the original command rather than posting
a new one. Make expired/redeemed links and stale edits understandable. Do not
re-send verification to an already verified user or loop them through setup.

## Prevent errors and preserve control

Make defaults visible and editable where policy permits. Never guess a tenant,
clinical decision, tax treatment or destructive choice from a convenient default.
Explain consequential selections before commit. Allow back/cancel while work is
still local; after submission, distinguish stopping a wait from cancelling the
server operation. Warn before discarding meaningful unsaved work.

Offer undo only when an actual supported reversal exists. Completed financial,
stock or clinical actions may require an authorized correction or compensation
with history, not a disappearing row or a misleading Undo button.

Accept harmless input variations through explicit, consistent normalization
(e.g. trimming surrounding whitespace in an ordinary address field). Keep client
and server rules aligned; never silently change passwords/tokens, significant
identifiers, ambiguous dates or money. Show actionable field-level errors and
retain safe inputs. Do not preserve secret fields or sensitive drafts in URLs,
analytics or unprotected browser storage.

For slow or interrupted connections, show pending/failed/unknown outcomes
accurately, preserve safe recoverable work, and recheck authority/state before
resuming. Do not add offline writes unless the product has a conflict and replay
contract. Error messages should identify a safe recovery action without leaking
private resource existence, sensitive data or internal stack details.

## Make interaction accessible

Use semantic controls, accessible names, visible keyboard focus, logical tab
order and sufficient contrast. Inputs need persistent labels, suitable input
modes/autocomplete and associated inline errors; announce status changes without
stealing focus. Dialogs manage and restore focus. Support narrow screens, zoom,
long names and localization without hiding critical actions. Check supported
orientations, text enlargement and touch targets. Respect reduced motion and
never make color or animation the only carrier of status or meaning.

A segmented OTP control must support full-code paste, keyboard correction,
mobile autofill and an accessible group label. Prefer one accessible input with
visual segmentation or a proven component over six disconnected fields.

## Align feature exposure and authority

Honor the release policy for navigation, dashboard cards, routes and underlying
APIs. A hidden menu must not leave a misleading dashboard or unrestricted route.
Server-side authorization and tenant scope remain mandatory even when a flag is
on. Reuse the existing security and release-policy owners; flags are not roles.

## Verify what users actually do

Use tests at the lowest useful boundary for validation and state handling, then
exercise the changed critical journey through a real UI when authorized and
available. Include keyboard behavior, error/retry and context changes when
relevant. Check the real rendered name/role and persisted outcome, not only a
mock label or a toast. Automated accessibility checks cannot establish usable
keyboard/focus behavior or screen-reader output by themselves; perform relevant
manual checks when available. Distinguish accessibility conformance checks from
usability feedback by representative users. Use synthetic fixtures under
authorized accounts. Use risk-based-testing for test selection and evidence.

Honor restrictions on local apps and live mutations. If browser access, login
or test data is unavailable, complete permissible checks and report precisely
which UI behavior is unverified. Never claim browser acceptance from screenshots
of a different release, component tests or an API-only run.
