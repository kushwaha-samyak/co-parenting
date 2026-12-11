---
name: cloud-engineering
description: Use for Docker, Kubernetes or GKE, Helm, Argo CD, CI/CD, IAM, networking, probes, autoscaling, observability, cost, backups, or disaster recovery.
---

# Cloud engineering

Runtime, delivery and operations. Follow the actual repository/platform;
Tesserix-specific GCP/GKE and Argo CD/Helm conventions belong in its owning
repository, not assumptions about every project. Discover the active identity,
project/context, namespace and intended target read-only before a live mutation.
Access is bounded by runtime credentials and permissions. A design or stored
project name is not rollout, migration, failover or deletion authorization.
Application failure mechanics belong to distributed-systems; trust/privacy to
security-engineering; architecture choices to system-design.

## Git is the desired state

Represent delivery changes in the owning repository's chart, values, manifest,
Terraform or deployment code. Respect the actual reconciler; do not leave an
imperative change that it will revert. Read-only discovery is permitted. Follow
the active task's publication authority: this repo does not permit creating a
commit or PR merely because cloud work is needed. Existing named approval remains
valid; production and hard-to-recover live actions require their specific approval.

## Containers

- Multi-stage build; the runtime stage is distroless or `-slim`, never the build image. Non-root `USER`, read-only root filesystem, no shell in the final layer if avoidable.
- Pin base images by digest, not by floating tag. `latest` in a Dockerfile is an unreproducible build.
- No secrets in build args, layers, or the image — they persist in the layer history even when deleted in a later step.
- `.dockerignore` the build context; a 400MB context is 400MB per build.
- One process, logs to stdout/stderr, config from environment, graceful `SIGTERM` handling. The container must be disposable at any instant.

## Kubernetes workloads

- **Always set requests.** Set memory limits (OOM is a clean, attributable failure) and be wary of CPU limits — throttling turns a busy pod into a slow pod and looks like a mysterious latency regression. Requests are what the scheduler and the autoscaler actually use.
- Probes answer different questions: readiness = should this instance receive
  traffic; liveness = is it wedged; startup = is initialization complete. Keep
  liveness independent of external dependencies. Readiness may check required
  serving conditions with bounded checks; an optional dependency outage should
  not remove all otherwise useful replicas from service.
- Graceful shutdown is not automatic: handle `SIGTERM`, stop accepting new work, drain in-flight requests, and set `terminationGracePeriodSeconds` above your longest request. A `preStop` sleep of a few seconds covers endpoint-propagation lag.
- `PodDisruptionBudget` on everything with more than one replica, plus topology spread across zones. Without a PDB a node drain can take every replica at once.
- Autoscale on the signal that reflects the work: queue depth or in-flight concurrency for I/O-bound services (KEDA), CPU only for genuinely CPU-bound ones. Set `minReplicas` above one for anything user-facing.
- StatefulSets, PVCs, and databases are not cattle. Deleting them is destructive and often unrecoverable — confirm before touching, always.

## Networking

- Private by default; public exposure is a deliberate, reviewed act. mTLS inside the mesh, an explicit egress policy, and no public load balancer without WAF and rate limits in front.
- **Mesh timeouts and retries must match the application's deadlines.** A retry at the gateway, the mesh, and the client is 27 requests from one user click — pick one layer to retry at, and cap it.
- Cross-zone and egress traffic is a real line on the bill; keep chatty paths zone-local (topology-aware routing) and keep large payloads off the internet path.

## Secrets and identity

- Workload identity over static keys, always. A long-lived service-account JSON in a secret is a credential you cannot rotate under pressure.
- Secrets come from the secret manager at deploy or runtime, never from a value committed to a chart. Rotation must be a routine operation, not an incident.

## Observability

- Metrics: RED for services (rate, errors, duration), USE for resources (utilisation, saturation, errors). Every metric a dashboard uses, and every dashboard an owner.
- Use structured logs and propagate request/trace context where available.
  Define sampling/buffering budgets that prioritize slow/failing requests;
  head sampling alone cannot guarantee retaining every failed trace. Monitor
  telemetry drops and exporter health without turning an optional exporter
  outage into a serving outage. Bound cardinality, cost and retention; omit
  secrets/personal payloads from logs, span attributes and metric labels.
- **Alert on symptoms, not causes.** SLO burn rate and user-visible error rate page a human; CPU at 80% does not. Every alert must have an owner, a runbook link, and a plausible action — an alert nobody acts on trains everyone to ignore the ones that matter.

## Delivery

- Use gradual rollout when supported and warranted, with explicit health/SLO
  gates, observation windows and a bounded stop/recovery procedure. Establish
  whether rollback is safe after schema changes or irreversible effects; use
  roll-forward/compensation when needed. Automatic recovery acts only within
  preauthorized triggers and scope, not an unrestricted production rollback.
- Evolve schema/code through a mixed-version-compatible expand → migrate →
  contract plan. Choose authoritative writes, resumable bounded backfills and
  reconciliation explicitly; naive uncoordinated dual writes can drift. Remove
  old fields/consumers only after compatibility evidence and required approval.
  Record irreversible steps and their roll-forward/recovery plan.
- Use feature flags for controlled exposure when required, with safe defaults,
  server enforcement and tested enabled/disabled paths. Retire temporary release
  flags after rollout evidence; retain intentional product/tenant entitlements
  with an owner and clear semantics rather than deleting them by rule.

## Cost and capacity

Right-sizing requests is the single biggest lever, followed by storage retention, then cross-zone/egress traffic, then idle non-production environments. Label everything for attribution — untagged spend is unarguable spend. Review the top five line items before proposing anything clever.

## Resilience

Set RTO (time to restore the required service) and RPO (tolerable data-loss
window) from business requirements, then measure them through authorized restore
and failover exercises. A successful backup job is not restoration evidence.
Include encrypted backup access, identity/keys, compatible artifacts, external
dependencies and reconciliation of in-flight work. Record the achieved recovery
point, elapsed time, data-integrity checks and unresolved gaps.

Choose redundancy/failure zones to meet the target and cost; verify shared
storage, DNS, identity and control-plane dependencies rather than counting app
replicas. Keep dependency owners, quotas, versions and recovery procedures current.
Health checks, restart loops and autoscaling need bounds; they cannot repair
corrupt data or unsafe configuration. A regional failover or restore is a live
operation requiring the task's specific authorization, not a checklist command.

## Before finishing

For an authorized runtime change, verify the owning GitOps state, exact release,
applicable resource/probe settings, rollout gates, recovery procedure, actionable
alerts and material cost impact. Use read-only observation to distinguish desired
from running/healthy state. Report commands and observations actually obtained;
do not claim restore, failover or rollback acceptance without exercising it.
For a design or instruction-only task, validate the artifact and record future
operational acceptance instead of mutating infrastructure to satisfy this list.
