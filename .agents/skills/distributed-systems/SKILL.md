---
name: distributed-systems
description: Use when work crosses a process, service, queue, or datastore boundary. Cover transactions, outbox, Temporal sagas, idempotency, retries, caching, and sharding.
---

# Distributed systems

Applies whenever a single logical operation touches more than one system. Language rules stay in the stack skills; TDD and YAGNI stay in engineering-standards.

## Atomicity — find the boundary before writing code

Identify the actual atomic boundary and the authoritative writer. A local
database transaction can group its own writes; crossing systems requires an
explicit partial-failure contract, not automatically a saga for every call.

- Group all writes to one Postgres into **one** `BEGIN…COMMIT`. Never open a transaction and then call HTTP, publish to a queue, or `Sleep` inside it — you are holding locks on a remote system's latency.
- Keep transactions short and ordered. Acquire rows in a consistent order (e.g. always by ascending id) or you get deadlocks under concurrency.
- **Two-phase commit is not the house choice.** No XA, no distributed locks as a correctness mechanism (a lock with a TTL is an advisory hint, not mutual exclusion).
- The commit must be the single decision point. If a step after commit fails, the system must be able to reach the same end state by replaying — that is what makes the design recoverable rather than corrupt.

### Outbox — the only safe way to publish

Writing to Postgres and then publishing to a broker is two writes with a crash window between them. Instead, in the same transaction as the business write, insert the event into an `outbox` table; a relay reads unpublished rows and publishes with at-least-once delivery, marking them sent. State and intent commit together or not at all. Consumers must be idempotent because redelivery is guaranteed, not exceptional.

## Sagas — long-running work as steps plus compensations

A saga is a sequence of local transactions where each step has a compensating action that semantically undoes it. There is no rollback across services; there is only a forward-moving state machine.

- **Orchestration, not choreography.** One orchestrator owns the saga state and decides the next step. Choreography (each service reacts to the last event) hides the flow across five repos and cannot be debugged — use it only for genuinely fire-and-forget fan-out.
- Persist saga state (`saga_id`, current step, attempt count, payload, terminal status) before invoking the step, and update it after. A saga you cannot query is a saga you cannot recover. **A durable execution engine does this for you — prefer it to a hand-rolled state machine.**
- Compensations are **semantic, not inverse**: refund a payment, don't delete the charge; issue a credit note, don't unbill; release a reservation, don't un-reserve stock that someone else now holds.
- Some steps cannot be compensated (email sent, funds wired). Order the saga so **retriable steps come first, pivot step in the middle, non-compensatable steps last**. Once past the pivot, the saga must only go forward — retry it, escalate it, but never compensate it.
- Compensations fail too. They must be idempotent and retried until they succeed, with a dead-letter path and an alert when they exhaust — never a silent `catch`.
- Use a **semantic lock** (`status = 'pending_payment'`) to stop a half-finished entity from being read as final. Every read path must know the in-flight states exist.
- Failure is a first-class outcome, not an exception: `succeeded`, `compensated`, and `stuck` are all valid terminal states, and `stuck` is alerted on.

## Temporal — the house saga orchestrator

For durable multi-step orchestration with waits, retries or compensations,
prefer an already-supported execution engine such as Temporal over rebuilding
its recovery machinery. Decide from actual durability and operational needs,
not a fixed step count. Do not introduce a cluster/worker fleet for a simple
local transaction or an outbox consumer that already satisfies the contract.

- The **workflow is the saga**: plain code with `if`/`for`/`try`, durable across worker crashes and deploys. Each step is an **activity**; the compensation is another activity you register the moment the step succeeds (Go: `defer`/a compensation slice; Java/TS: the SDK `Saga` helper) so unwinding is `saga.Compensate()`, not a hand-written reverse switch.
- Retries, backoff, timeouts, and heartbeats are **configuration**, not code: `RetryPolicy` with non-retryable error types (map `400`/`409`/`422` there), `StartToCloseTimeout` on every activity, `HeartbeatTimeout` on anything long-running so a dead worker is detected in seconds rather than at the timeout.
- **Workflow code must be deterministic.** No `time.Now`, `rand`, `map` iteration order, UUID generation, env reads, or I/O in workflow code — use `workflow.Now`, `workflow.Sleep`, `workflow.SideEffect`, and put every side effect in an activity. Non-determinism surfaces on replay, in production, not in your test.
- **Workflow ID is the idempotency key.** Derive it from the business key (`order-{id}`) and let the ID-reuse policy collapse duplicate starts — that is deduplication the server enforces, better than a unique constraint you check yourself.
- Activities still execute **at least once**. Temporal does not remove the idempotency rules below; it removes the plumbing around them.
- Wall-clock waits (a 7-day trial, a 30-minute payment window) are `workflow.Sleep` and timers, not cron tables. Human or external input is a **signal**; state exposed to dashboards is a **query** — never poll a database to drive a saga.
- **Version every change to a running workflow** (`GetVersion` / worker versioning). Editing workflow code that live executions are replaying is how you break yesterday's in-flight orders. Long or unbounded loops end in `ContinueAsNew` before the history grows large.
- Test with the SDK's time-skipping test environment: full saga plus every compensation path, in-process, no sleeping.
- **When not to use it:** a single-service two-step write. Outbox plus an idempotency key is the lighter, correct answer — don't stand up a cluster and a worker fleet for a flow with no compensation.

## Idempotency and retries

- Every mutating handler that a client, broker, or webhook can call twice takes an **idempotency key** — client-supplied or derived (`order_id + step`) — stored under a unique constraint. Second call returns the first result; it does not do the work again.
- Consumers need durable duplicate-effect handling at the actual side-effect
  boundary. Some platforms offer exactly-once processing within a defined
  transaction scope; do not extend that guarantee to unrelated databases or
  external services without evidence.
- A timeout or 5xx may occur after a successful commit. Retry only with an
  idempotent effect or the same durable command identity. Classify errors by the
  provider's contract, honor Retry-After and bound attempts by the deadline.
  Validation failures are not retryable; documented concurrency conflicts may
  require refresh/re-evaluation rather than blindly replaying the same command.
- Exponential backoff **with jitter**, a hard attempt cap, then dead-letter. Un-jittered retries synchronise every client into a thundering herd on the recovering service.
- Every outbound call gets a timeout and propagates the caller's deadline (`context.Context`, `AbortSignal`). A call with no timeout is an unbounded queue that eventually takes the whole service down.
- Trip a circuit breaker on sustained failure and shed load early; a fast, honest failure beats a slow cascade. Bulkhead the pools so one slow dependency cannot consume every worker.

## Event ordering and contract evolution

Scope event identity/deduplication to the producer and relevant tenant/entity.
Commit deduplication evidence with the consumer's durable effect where possible;
acknowledge only after durable handling. Define retention of deduplication state
against the replay window. Broker delivery guarantees do not make an external
payment, email or stock effect exactly once.

Assume duplicates and out-of-order delivery unless the actual transport and
partition contract guarantees otherwise. Use per-entity sequence/version rules
when order matters. Distinguish snapshots that may supersede older versions
from deltas that need every predecessor. Detect gaps and use bounded buffering,
reconciliation or owner replay; do not silently discard required deltas.

Persist failed work and expose quarantine/dead-letter age/count with an owner
and authorized replay path. Replays retain business identity and are auditable;
changing an event ID is not a safe way to bypass duplicate protection.

Evolve canonical event/API schemas with producer/consumer compatibility tests
and a mixed-version window. Plan upcasting or version-specific handling where
needed; added enum values or changed semantics can be breaking. Keep event
payloads minimal and apply privacy/retention rules to queues and replay stores.

## Backpressure and bounded work

Bound concurrency, request/body size, connection pools, queue size/age and retry
budgets. If producers outrun consumers, propagate pressure through bounded
admission or documented rejection rather than unbounded memory growth. A queue
absorbs bursts only within its capacity and recovery-rate budget.

Define fair scheduling/per-tenant limits and poison-message behavior. Use worker
scaling only within downstream capacity; more workers can amplify an outage.
Expose backlog age, saturation and failed/retried work. Expiring work must follow
its business contract: never silently drop an accepted stock/financial command.
Cancellation of the caller's wait does not prove a durable operation was undone.

## Consistency and partition behavior

Choose consistency per operation. A projection may converge asynchronously if
its allowed staleness, reconciliation and user-visible pending state are clear.
It must not authorize a stock, financial or access-control write from stale data.

CAP concerns linearizable consistency versus availability during a network
partition, not "pick any two" in ordinary operation. State which operations must
refuse unsafe writes and which may serve explicitly stale/partial reads. Measure
normal-operation latency separately; do not cite CAP to excuse a missing
transaction or an unbounded reconciliation backlog.

## Consistent hashing

Use it when a key must map to one of N nodes/shards and N changes — cache fleets, sticky session routing, partitioned workers, sharded rate limiters.

- Plain `hash(key) % N` remaps nearly every key when N changes. Consistent hashing remaps only ~K/N, so a node join or loss is a small cache miss, not a stampede against the database.
- Hash nodes and keys onto the same ring; a key belongs to the first node clockwise. Give each node **100–200 virtual nodes** or load is visibly skewed — this is the step people skip and then blame the algorithm for.
- **Rendezvous (HRW) hashing** is simpler to implement and better balanced when you need the top-k nodes for replication; reach for it before hand-rolling a ring. Bounded-load consistent hashing when a hot key would otherwise pin one node.
- Choose the partition key for even cardinality and for locality of the queries you actually run. A tenant id looks natural until one tenant is 40% of traffic — then salt or split that key.
- The ring must be identical on every replica: same hash function, same seed, same virtual-node count, derived from one shared config. Two ring versions in a rollout means two answers for the same key.
- Rebalancing is not free — drain and warm before shifting a node in production, and never trust the ring for correctness. It is a routing optimisation; the datastore is still the authority.

## Valkey

Valkey (the house cache/rate-limit/queue store, not Redis) is **never the source of truth**. Every read path must survive a cold cache.

- Client: `valkey-io/valkey-go` in Go, `iovalkey` in TypeScript. Redis clients are wire-compatible but are not what new code uses.
- Cache-aside with an explicit TTL on **every** key — a key without a TTL is a leak. Namespaced keys (`order:v1:{id}`) so a format change is a namespace bump, not a flush.
- Define invalidation and the allowed stale window, including an old refill
  racing a new write. Use versions or the owner's invalidation mechanism when
  TTL alone cannot preserve the contract. Jitter expiry and coalesce refills;
  bound fallback load so a cold cache cannot overwhelm the origin.
- Rate limits and counters go through a Lua script or `INCR`+`EXPIRE` in one round trip — read-then-write from the app is a race.
- Optional read-cache failure may fall through to the authoritative origin,
  with bounded load and an honest latency impact. Authorization, revocation,
  deduplication, queue durability and correctness-critical counters are not
  optional caches: define their safe failure mode and never fail open merely
  because the same backing technology is used.

## Before finishing

Name the failure mode you handled: what happens if this call times out, is delivered twice, or crashes between the write and the publish. If the answer is "it can't", say why. If a step has no compensation and no idempotency key, that is the finding to report, not a detail to leave for review.
