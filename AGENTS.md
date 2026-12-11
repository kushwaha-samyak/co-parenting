# Architecture-guided delivery

- Before each development or review task, consult [the architecture reference](docs/architecture/README.md), the relevant domain page(s) in [the complete atlas](docs/architecture-atlas/README.md), and the current API contract and implementation. Use the domain index to select relevant pages; do not perform a full architecture audit for every edit.
- Follow the applicable user journey through the screen, API, domain owner, persistence and integration boundaries. Complete the requested outcome end to end, including relevant authorization, business rules, failure/retry/recovery paths and persisted-state verification.
- Treat diagrams as dated design references. Distinguish current, planned and proposed behavior; reconcile differences with current code and recorded acceptance evidence rather than assuming a drawn API exists or a feature is delivered.
- When a task changes a journey, ownership boundary, API, integration or business rule, update the corresponding architecture documentation and canonical contracts in the same task. Record checks actually run and any remaining acceptance gaps. Preserve the original supplied screenshots as historical snapshots; update the editable atlas and add a new dated snapshot when needed.
- Preserve unrelated work, including changes from other agents. Do not commit, push or open a pull request unless requested.
