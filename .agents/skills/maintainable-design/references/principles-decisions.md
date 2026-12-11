# Engineering principles: decisions and ownership

Use this reference for an explicit principles review or a real tradeoff. These
are heuristics, practices, patterns and one theorem, not a uniform set of laws.
The owning skills contain execution guidance; this table avoids duplicating it.

| Principle or practice | Decision to make | Owning skill |
| --- | --- | --- |
| KISS | Which complete solution has the least operational and cognitive cost? | maintainable-design |
| DRY | Is this the same knowledge with the same owner and reason to change? | maintainable-design |
| YAGNI | Which current requirement needs this abstraction or dependency? | maintainable-design |
| WET | Would separate code be clearer than coupling different concepts? | maintainable-design |
| Boy Scout Rule | Can touched code become clearer without broadening scope? | maintainable-design |
| Least Astonishment | Does the outcome match the user's mental model and established contracts? | ux-workflow-quality |
| SOLID: Single Responsibility | What single reason makes this module change? | maintainable-design |
| SOLID: Open/Closed (OCP) | Does an existing extension seam fit, or is a direct edit simpler? | maintainable-design |
| SOLID: Liskov Substitution | Does the replacement preserve observable guarantees? | maintainable-design |
| SOLID: Interface Segregation | Does this consumer depend only on operations it needs? | maintainable-design |
| SOLID: Dependency Inversion (DIP) | Can policy depend on a small stable boundary? | maintainable-design |
| Separation of Concerns | Are domain policy, transport and persistence entangled? | maintainable-design |
| High Cohesion, Low Coupling | Does related behavior live together with few explicit dependencies? | maintainable-design |
| Encapsulation / Information Hiding | Can consumers preserve invariants without knowing internals? | maintainable-design |
| Composition over Inheritance | Can behavior be assembled without fragile subtype hierarchies? | maintainable-design |
| Program to an Interface | Is an abstraction useful at this actual boundary? | maintainable-design |
| Law of Demeter / Least Knowledge | Can the owner perform the operation without exposing its object graph? | maintainable-design |
| BDUF | Which irreversible decisions need design now; which can wait for evidence? | system-design |
| Stable Dependencies | Do dependencies point toward more stable contracts? | maintainable-design |
| Stable Abstractions | Does an enduring extensible boundary have an appropriate contract? | maintainable-design |
| Acyclic Dependencies | Can a cycle be removed by correcting ownership? | maintainable-design |
| Reuse/Release Equivalence | Does a real reusable unit need its own version and release? | maintainable-design |
| Common Closure | Does code that changes for one reason live together? | maintainable-design |
| Common Reuse | Can users avoid depending on unrelated components? | maintainable-design |
| Fail Fast | Can invalid input/state be detected before side effects? | engineering-standards |
| Fail Securely | Does uncertainty deny sensitive access and preserve integrity? | security-engineering |
| Graceful Degradation | Can an optional dependency fail with an honest partial outcome? | system-design |
| Defence in Depth | Does one failed control leave another effective boundary? | security-engineering |
| Least Privilege | Is authority restricted to the exact action, tenant and resource? | security-engineering |
| Idempotency | What durable command identity prevents repeated effects? | distributed-systems |
| Robustness Principle | Which inputs are intentionally compatible, and which must be rejected? | maintainable-design |
| Observability | Can an operator diagnose the real failure without exposing private data? | cloud-engineering / security-engineering |
| Reversible Decisions | Can this change be reversed without losing completed effects/history? | system-design |
| Test Pyramid | Which mix proves behavior at minimum useful cost? No mandatory numeric ratio. | engineering-standards |
| Shift Left | Which defect can schema, type, lint or test detect before deployment? | engineering-standards |
| Continuous Integration | Does CI validate the exact proposed integration without bypassing gates? | engineering-standards / cloud-engineering |
| Automate Repetitive Work | Is the repeated operation understood and safe enough to automate? | cloud-engineering |
| You Build It, You Run It | Who owns diagnosis, recovery and the runbook after release? | cloud-engineering |
| Strangler Fig | Can routing move incrementally while preserving one authoritative writer? | system-design |
| API Consistency | Are names, error codes, formats and states predictable for consumers? | system-design |
| Explicit over Implicit | Are important defaults, assumptions and side effects visible? | maintainable-design |
| Validate at Boundaries | Are untrusted inputs and object-level authority checked on entry? | security-engineering |
| Invalid States Unrepresentable | Can the model prevent contradictory states and transitions? | maintainable-design |
| Immutability | Which values/history must remain unchanged; who owns necessary mutation? | maintainable-design / postgres-data |
| Eventual Consistency | Which projection may lag, by how long, and how is recovery verified? | distributed-systems |
| CAP Theorem | During a partition, which operations sacrifice availability to preserve linearizable consistency? | distributed-systems |

## Avoid common misapplications

- SOLID comes from object-oriented design. Use its boundary and substitution
  reasoning where applicable; it does not require classes in Go or React.
- BDUF and Strangler Fig are approaches/patterns. Eventual consistency is a
  consistency model. CI and shift left are delivery practices. Do not turn them
  into mandatory architecture for every task.
- CAP is not "choose any two" in normal operation. Its consistency is
  linearizability and its availability means every request to a non-failing
  node eventually gets a response. Choose behavior per operation during a
  partition; CAP alone does not describe ordinary latency tradeoffs.
- Strong correctness for stock, money or authority does not require making every
  dashboard strongly consistent. A stale projection must disclose staleness;
  it cannot authorize a consequential write.
- Fail fast at boundaries; graceful degradation only where an explicitly safe
  fallback exists. Never hide an authorization outage, fabricate zero reports
  or claim a command succeeded because a dependency is unavailable.
- Immutability is not a ban on mutation. Restrict mutation to an owner and
  preserve evidence for consequential completed actions.
- Reversibility is not permission to delete history. A posted charge may need a
  credit note and a stock movement a compensating movement, not a row deletion.
- A test pyramid is not a count target. Test a database constraint against a
  real test database when permitted; test a user interaction in the browser
  when that is the behavior being claimed.
