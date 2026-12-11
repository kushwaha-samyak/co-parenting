# Architecture implementation snapshot — 11 December 2026

This additive snapshot reconciles atlas pages 03–06 and 12 with the verified local increment. Original diagrams and concurrent atlas publication work are preserved.

| Domain | Implemented now | Still planned |
| --- | --- | --- |
| 03 Safety | Neutral Notes cover, No notes yet, Return; content unmounted and query cache cleared | Verified identity, protected-contact policy |
| 04 Communication | Family aggregate owns append/replay; message domain checks current applied rules; checked document ID and stale-plan recovery | Threads, attachments, real moderation adapters |
| 05 Documents | GET/POST documents; POST documents/{documentId}/apply; reviewed structured source text, retained versions, atomic reference/revision | Private uploads, extraction, richer recurring patterns |
| 06 Care | GET care-calendar?month=YYYY-MM; week-about care, overnight totals, calls, handovers and reviewed overrides | Ordinary events, year overview and two-parent swaps |
| 12 Contract | OpenAPI 0.2.0; generated Go/TS and embedded YAML; strict nested JSON validation | Hosted identity, external provider contracts |

All listed paths use /api/v1. Document/calendar routes require the synthetic X-Local-Parent selector; writes require stable Idempotency-Key. Documents are limited to 200,000 bytes, messages to 40,000 bytes. Replayed committed commands retain their original result even after plan changes. New stale-plan sends are rejected for renewed review.

The version-2 family JSON envelope reads legacy message arrays. Local single-process storage is synthetic development infrastructure. See [verification](verification.md) for actual tests and limits, [architecture](architecture.md) for ownership and [OpenAPI](../api/openapi.yaml) for exact DTOs/errors.

## Native documents and care follow-through

Family now opens the Documents library. A four-step form retains source text, collects reviewed week-about rules and notice/call/travel terms, then presents the source and rule summary for explicit reference-only save or apply. Saved versions can be reviewed and applied later. Unknown save/apply results freeze the command for an identical retry; a changed library revision clears confirmation. Stale reviews wait for a successful reload before returning. Saved court orders trigger a conflict reminder before applying another document type.

Special care periods use local dates and times in the family timezone; nonexistent/repeated DST times are rejected. The calendar displays overnight care, timed handovers/calls, day selection and monthly night totals. Today derives actual care before/after a handover rather than using the night's owner prematurely. Queries are refreshed after document changes.

The [focused editable atlas and dated diagrams](architecture-snapshots/2026-12-11-native-care/README.md) update affected domains while preserving original supplied images and concurrent atlas work. File upload/extraction, events, swaps and the remaining prototype journeys are still planned.
