# Architecture implementation snapshot — 11 December 2026

This additive snapshot reconciles atlas pages 03–06 and 12 with the verified local increment. Original diagrams and concurrent atlas publication work are preserved.

| Domain | Implemented now | Still planned |
| --- | --- | --- |
| 03 Safety | Neutral Notes cover, No notes yet, Return; content unmounted and query cache cleared | Verified identity, protected-contact policy |
| 04 Communication | Family aggregate owns append/replay; message domain checks current applied rules; checked document ID and stale-plan recovery | Threads, attachments, real moderation adapters |
| 05 Documents | GET/POST documents; POST documents/{documentId}/apply; reviewed structured source text, retained versions, atomic reference/revision | Native forms, private uploads, extraction |
| 06 Care | GET care-calendar?month=YYYY-MM; week-about care, overnight totals, calls, handovers and reviewed overrides | Native calendar, ordinary events and two-parent swaps |
| 12 Contract | OpenAPI 0.2.0; generated Go/TS and embedded YAML; strict nested JSON validation | Hosted identity, external provider contracts |

All listed paths use /api/v1. Document/calendar routes require the synthetic X-Local-Parent selector; writes require stable Idempotency-Key. Documents are limited to 200,000 bytes, messages to 40,000 bytes. Replayed committed commands retain their original result even after plan changes. New stale-plan sends are rejected for renewed review.

The version-2 family JSON envelope reads legacy message arrays. Local single-process storage is synthetic development infrastructure. See [verification](verification.md) for actual tests and limits, [architecture](architecture.md) for ownership and [OpenAPI](../api/openapi.yaml) for exact DTOs/errors.
