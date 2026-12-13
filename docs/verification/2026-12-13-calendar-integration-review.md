# Calendar integration research — 13 December 2026

Status: source/provider documentation review, **not implementation, deployment or
runtime acceptance**. The owner confirmed visibility in both calendar apps without
duplicates while Common Ground is closed. Android emulators must not run.

## Evidence collected

- `git status --short`: existing staged/unstaged gallery, file-action and shared
  mobile UI work was present and preserved. This task changes documentation only.
- `graft ask "Calendar event creation, external Google Apple calendar integrations, scheduling and notification reminders" --source`:
  discovery completed; targeted source reads then established the actual flow.
- Read current event screen/editor, HTTP routes, domain save/replay logic,
  PostgreSQL calendar adapter, canonical OpenAPI, notification bell/Today code,
  mobile dependencies and identity/durable-delivery/privacy references.
- Python `urllib.request` fetched official Google Calendar scope, event creation,
  secondary calendar creation, events reference, reminder, incremental-sync,
  webhook, free/busy, offline OAuth and Apple Calendar setup pages: HTTP 200.
- Fetched Expo **v57.0.0** Calendar, Notifications and Background Task pages:
  HTTP 200. Calendar's new object API differs from remembered legacy async APIs;
  future implementation must follow this installed major version.
- Apple EventKit HTML returned a JavaScript shell. Read the official DocC JSON
  at `https://developer.apple.com/tutorials/data/documentation/eventkit/accessing-calendar-using-eventkit-and-eventkitui.json`:
  HTTP 200; verified write-only/full-access/editor distinctions.
- Apple support pages `121539` and `102654`: HTTP 200; supported third-party
  iCloud authorisation exists, but these pages do not establish Common Ground's
  registration/eligibility. No unsupported claim that all iCloud access requires
  an app-specific password is made.

Canonical findings, sources, proposed flow and failure scenarios are in
[calendar integrations](../architecture/calendar-integrations.md).

## Validation boundary

Documentation checks: local Markdown target existence, required source-reference
definitions, balanced Mermaid fence and `git diff --check` for this task's files.
The Python structural check passed for all four task documents and 68 local
targets, including source-reference definitions and code fences. Targeted
`git diff --check` passed; new untracked Markdown files were also checked with
`git diff --no-index --check /dev/null <path>`. Scenario review covers event creation
while the app is closed, one record displayed in two clients, provider outage and
unknown outcome, inclusive travel dates, missing timed duration, notification
permission denial, external edits and revoked account/family access.

No app code, dependencies, public contracts or cloud resources changed. No new
behavioural tests were added, so red/green app tests, mobile lint/typecheck and
the full shared application gate are outside this documentation change. No
simulator, emulator, provider-account connection or real event was created.
Google/iOS runtime visibility, Common Ground timed alerts and Android runtime
are all **unverified**; iOS simulator work must not be reported as physical-device
or Android acceptance. Production/private family-data release remains subject to
the existing privacy, authority and residency gates.
