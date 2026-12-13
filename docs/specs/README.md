# Scoped API specifications

Use the [slice template](api-slice.template.md) when implementing a bounded API
journey. A slice connects its user outcome, authority, data lifecycle, canonical
operations, adverse-case checks and deployment evidence. It is not a new service
or a replacement for the canonical [OpenAPI](../../api/openapi.yaml).

Each implementation can register an `api/scopes/*.json` manifest identifying its
owner, canonical operation IDs, specification, data classifications, grants,
migration and tests. Run `python3 scripts/check-api-scopes.py`; the shared harness
runs it too. The manifest references schemas rather than copying request/response
models. It is design/ownership evidence; it does not authorise execution or prove
runtime security. Use real domain/HTTP/SQL checks for those claims.

The first applied slice is [governance declarations v1](governance-declarations-v1.md).
Keep later legal-authority, protection-review, jurisdiction agreement, rights
requests and legal-content slices separately reviewable; do not introduce empty
routes or treat every roadmap operation as deployed.

[Restricted family setup v1](restricted-family-setup-v1.md) records the separate setup-only relationship, replay and default-deny authority boundary.

[Reviewed child access v1](reviewed-child-access-v1.md) implements independent
parent consent, assigned human duties, 48-hour requests, scoped profile grants
and durable status notifications for synthetic development.

[Family-first navigation v1](family-first-navigation-v1.md) defines the parent-facing
My family/Families/My records model while retaining old record access safely.
