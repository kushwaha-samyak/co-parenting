# Source analysis

## Evidence

Blueprint: Common Ground, revision 31, 1 November 2026, concept/pre-build, owner Ranjeet. Saved HTML SHA-256 `7267e14b85e06eb4ccaf5f15f960266a07e09479ec054a22bcf00bc4fab8b199`.
Both clickable prototype downloads are byte-identical: SHA-256 `21bf7464558af0699f284db417a725a8bdb72d8eb8cbac57687f84b4cb639914`. They wrap a JSON-encoded HTML template. `prototype-unpacked.html` exposes the actual interface and Component/DCLogic behavior.

The prototype uses in-memory state, a fixed November 2026 calendar, fictional Leo, hard-coded conversation examples and simulated voice transcripts. Applying a document populates sample rules; it does not extract a real document. Assistant commands use regular expressions; general answers acknowledge they are examples. Progress percentages are fixed examples. None establish working persistence, AI accuracy, clinical or legal validity.

## Interface inventory

| Area | Required journeys |
| --- | --- |
| Global | Ask by text/voice, Need help now, Quick exit, protected mode |
| Today | Current care, handover/call, six quick actions plus More, unread/pending attention, next three events, conversation analysis and progress |
| Messages | Subject inbox, unread/search/category filters, conversation/reply, compose/subject suggestion/starters, live checks, rewrite, left-out text, confirmation, mistaken flag review, voice notes, five attachment types, read-only imported history |
| Calendar | Month/day detail, care colours, event dots/filters, seven event types, travel rules, generated handovers, calls, request/agree swaps, month/year care totals |
| Family | School email forwarding/mode/review/reminders/undo; Moments two-party consent/privacy controls; Documents type/version/review/reference/apply; Advanced health visit outcomes/prescriptions/medications/dose records |
| Support | Country/state guidance, applied-plan context, progress and baseline patterns, help resources, tier/trial, message-check explanation |
| Analysis | Import/paste/history source, consent/anonymisation/deletion, protected-mode diversion, results and suggested next actions |
| Assistant | Text/voice intent, draft message/event card, edit/review/confirm, never silently write |

## UX findings to carry into implementation

Keep the five-tab structure, green/cream palette, readable cards, 44-point touch targets and persistent safety actions. Preserve drafts on failure and navigation. Server validation is authoritative; checks on typing are previews. Show sending versus sent, unknown outcomes and retry. Warned messages require deliberate confirmation; abusive messages cannot send. No synthetic analytics or extracted rules may appear as real results. Dates must use family timezone and current calendar rather than November fixtures. Screen-reader labels, keyboard avoidance, large text, empty/error/loading states and reduced motion require device verification.

## Open product decisions

Protected mode needs an explicit permitted-contact policy; do not infer legal permission from a checkbox. Plan conflicts and who may replace the applied plan need an auditable review policy. Real extraction confidence thresholds, retention periods, escalation staffing, moderation appeals, subscription billing and clinical/legal content approval remain unresolved. Build local synthetic journeys without claiming these external gates are satisfied.
