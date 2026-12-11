# Integration contract and failure worksheet

Use fields relevant to the connector. Keep the resulting decision in its domain
architecture document, not a second endpoint or provider registry.

| Decision | Evidence to establish |
| --- | --- |
| Capability | Official provider/version/region docs; actual sandbox support and limits |
| Authority | Verified installation/account binding; minimum scopes; connect/analyse/release grants |
| Data | Validated schemas, bounds, pagination, provenance and compatibility |
| Ownership | Domain writer, command identity, transactional outbox/inbox and provider request identity |
| Completion | Accepted/committed/queued/acknowledged/unknown states and status lookup |
| Budget | Total deadline, retry owner, finite attempts/concurrency and overload handling |
| Lifecycle | Disconnect/revocation, pending work, derived data, retention/deletion and operational owner |
| Operations | Safe diagnostics, queue-age/failure signals, reconciliation and bounded redrive |

Choose cases that establish the changed contract:

| Injection point | Required outcome to define and test |
| --- | --- |
| Before transaction commit | No effect or event survives rollback |
| After commit, before publish | Pending event survives restart and retries |
| Duplicate/concurrent delivery | One domain effect/result; provider duplicate behavior explicit |
| Provider accepts, response lost | Reconciliation or documented duplicate risk, no invented success |
| 429, transient 5xx, deadline expiry | Bounded provider-aware recovery without retry amplification |
| Invalid scope/signature, expired consent, permanent error | No unauthorised effect/disclosure; terminal/actionable failure |
| Out-of-order callback | Version/state checks prevent authoritative state regression |
| Oversized/changed provider response | Bounded rejection/degradation, no fabricated empty result |
| Disconnect while queued | Current authority rechecked; revoked future disclosure stops |
| Model failover after tool execution | Tool result reconciles; model retry cannot repeat domain action |

Label evidence as unit/adapter, real SQL, sandbox, native or deployed. A fixture
test proves behavior for that fixture, not current availability, production
throughput or lawful processing.
