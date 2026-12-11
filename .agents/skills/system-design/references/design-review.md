# System design review worksheet

Use the affected rows for consequential designs; omit irrelevant rows rather
than inventing numbers or creating new infrastructure to fill the worksheet.
This is an evidence outline, not a new approval process or release authorization.

## Practical sequence

1. State users, desired outcomes, functional scope and non-functional targets.
   Identify current implementation/contracts and constraints that cannot change.
2. Estimate relevant traffic, bursts, data volume/retention and growth. Mark
   assumptions and name the measurement that would change the decision.
3. Draw components, calls, stores, events, data owners and trust/tenant boundaries.
4. Trace one normal operation and its failure points: timeout, duplicate,
   out-of-order delivery, partial commit, overload and denied authority as relevant.
5. Explain consistency, scaling, locality and recovery choices, the simplest
   alternative considered, cost and the limitations of each choice.
6. Define deployment/version compatibility, observability, test evidence and the
   owner of each remaining operational action. Record unresolved blockers.

## Decision evidence

| Area | Useful questions and evidence | Detailed skill |
| --- | --- | --- |
| Requirements | Which user action must work; how quickly, how often, under which load and authority? What is outside scope? | system-design |
| Components | Who owns each invariant and write? Can these modules evolve independently without shared-table writes? Why does a service boundary pay for itself? | maintainable-design / system-design |
| Communication | Does the caller need a final answer or durable pending acceptance? Where are deadlines, retry budgets, command identity and cancellation semantics enforced? | distributed-systems |
| Transactions | Which effects commit atomically? What happens if the caller times out after commit or the next owner is unavailable? | distributed-systems / postgres-data |
| Events | Can delivery repeat or reorder? Where are effects/deduplication atomic, gaps detected, retries bounded and replay authorized? | distributed-systems |
| Evolution | Can old/new producers, consumers and schema coexist? What is backfilled, reconciled and only later removed? Can an added enum break an old consumer? | distributed-systems / cloud-engineering |
| Consistency | Which reads may lag and for how long? Which writes require current authority/state? What happens during a partition? | distributed-systems |
| Locality/privacy | Where do primary data, replicas, caches, telemetry, backups and exports live? Which access/residency/retention rules actually apply? | security-engineering / cloud-engineering |
| Performance | What measured bottleneck motivates caching, replication or partitioning? Are bursts, fan-out, skew and background work represented? | system-design / risk-based-testing |
| Backpressure | Are inflight, queue age/size and retry work bounded? Is rejection durable/honest? Can tenants starve one another? | distributed-systems |
| Resilience | Which shared dependency remains a failure point? What can degrade honestly? Are RTO/RPO defined and recovery results observed? | cloud-engineering |
| Operations | Who owns dependency limits, alerts and runbooks? What signals show user impact, backlog and stale projections? | cloud-engineering |
| Delivery | Which exact versions are compatible? What stops rollout? Is rollback safe after data changes, or is roll-forward/compensation required? | cloud-engineering |
| Security/audit | What crosses a trust boundary? Which exact resource is authorized? What attributable evidence is retained without unnecessary personal data? | security-engineering |
| Compliance | Which current primary requirements apply to this actual service/region? Which qualified/domain review remains? Do not label an architecture compliant from this checklist. | applicable domain skill |

## Scenario review prompts

These are prompts for future review, not claims that tests have been run.

- **Optional analytics unavailable:** essential operations keep working, telemetry
  loss is visible, buffers are bounded and no authorization rule is bypassed.
- **Stock/payment timeout after commit:** the same command is looked up/replayed
  without a second effect; the UI distinguishes pending from failed.
- **Event version 12 before 11, then duplicate 12:** the consumer follows its
  per-entity ordering/gap contract and does not silently lose a delta or repeat
  an effect. No cross-entity global ordering is assumed without a requirement.
- **Old consumer during deployment:** compatibility is verified from actual
  payloads, including enum/error/null semantics; destructive contraction waits.
- **Traffic exceeds consumer capacity:** bounded queues and deadlines expose
  backpressure before memory/storage exhaustion; accepted durable work is not
  discarded merely because the worker is busy.
- **Region outage:** restoration includes data, keys/identity, artifact and
  dependencies; achieved RTO/RPO and reconciliation determine recovery evidence.
- **Small local refactor:** existing relevant tests and local code decisions
  suffice; no fabricated growth forecast, microservice or DR exercise is needed.
