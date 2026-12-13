# Development database and schema ownership

The hosted API uses the dedicated `co_parenting` PostgreSQL database on the existing shared development RDS in AWS account `737498657979`, `ap-south-1`. Domain schemas share that database so consequential writes remain one transaction. Local auth-off JSON data is a separate adapter; it is never silently imported into hosted user workspaces.

| Schema | Tables | Owner and guarantees |
| --- | --- | --- |
| family | households, document_commands | Applied reference, revision, household serialization and document replay |
| communication | messages | Append-only checked messages, verified sender and hash chain |
| parenting | documents | Immutable reviewed versions and source rules |
| identity | users, groups, memberships, invitations, membership_events | Verified subjects, current sharing, revocation and audit |
| storage | files | Private file metadata, upload state and scoped release |
| calendar | events, swaps, commands | Shared events, pinned recipient decisions, agreed care and original replay results |
| migration | schema_versions | Migration-role-only checksums and application history |

Migrations 0001 and 0002 are retained unchanged. Migration 0003 permits restricted row locking without granting changes to authority keys. Migration 0004 adds calendar enums/tables, family-scoped document/message references, verified-user foreign keys, interval/date/status checks and query indexes. It replaces the local-only document-command actor check with a bounded verified subject. Calendar commands and events remain append-only; only versioned swap decision columns are updateable by the application role.

Every operation revalidates current workspace membership. Household row locks serialize writes across Lambda instances; reads use a read-only snapshot without that lock and still recheck current membership. Events never change care. Requests write one immutable message while leaving care unchanged; only the exact recorded recipient can decide, producing the second written record and care transfer in the same SQL transaction. A replacement member cannot inherit a removed member’s pending decision. The prototype’s care sides remain Alex/Jordan; in hosted two-member workspaces, the owner maps to the first side and the sole other member to the second. These are care sides, not additional privileges. Swaps require exactly two current members; ordinary shared events do not fabricate a second parent. Historical requester, recipient and decision identities remain verified subjects.

The PostgreSQL adapter stores normalized event/swap fields, explicit family timezone and timestamptz values. New calendar timestamps use microsecond precision for exact round trips; original command results are retained as JSON for durable replay. All queries are parameterized and family scoped. Invalid or unavailable storage never produces a successful write. Integration tests inject a failure after domain changes but before command commit and prove that events, care, written messages and decisions all roll back together.

Run real integration checks against a dedicated local PostgreSQL server with `TEST_DATABASE_URL` and `GOTOOLCHAIN=go1.27.5 go test -race -tags=integration ./...` from `services/api`. Fixtures create and remove only their own random scratch databases. Runtime tests use `co_parenting_app`; admin-only tests prove migrations, checksums and constrained grants. The deployment verifier rejects missing tables, missing INSERT grants, excessive mutation privileges and changed migration history.

Delivery updates the migration Lambda first, checks `current_database() = co_parenting` and the exact migrator role before DDL, applies checksummed forward SQL, then verifies required tables, constraints, grants and the canonical ledger before updating the API artifact. Schema metadata is safe to record; credentials and application payloads are not. These additive migrations have no destructive down migration: keep the prior API during failure and correct by a forward migration. Do not drop event/decision history to roll back application code.

The API’s [working instructions](../services/api/AGENTS.md) require the PostgreSQL, Go, distributed-systems, security, testing and cloud skills for this workflow. School, Moments, Health, billing and assistant SQL will be added with their implemented contracts; no empty schema is presented as delivered functionality.

## Private profile photos

Migration `0006_profile_photos.sql` adds `identity.profile_photos` for Google, uploaded, or no-photo selection per verified user. Uploaded images are validated and re-encoded JPEG, capped at 512 KiB. Runtime grants exclude ownership changes and deletion. See [Google mobile identity](architecture/google-mobile-auth.md) for the complete private account journey and roll-forward recovery.

## Governance declarations — 13 December 2026

`0011_governance_declarations.sql` adds the `governance` schema for read-only
country/AU subdivision options, private current residences, membership-generation
care declarations and immutable minimal command receipts. See the
[scoped specification](specs/governance-declarations-v1.md) for authority, locks,
replay and retention/release limits. No existing column is backfilled or removed;
new declaration records do not establish legal parentage or jurisdiction. The
runtime has only selected column updates and cannot rewrite identifiers/receipts
or delete these records; delivery workers receive no schema access.


## Already-applied calendar schema reconciliation — 14 December 2026

Development contained `0014_calendar_connections.sql` before that migration was
included in main. Strict deployment verification correctly stopped on the extra
ledger entry. The exact already-applied SQL is now canonical in this repository;
its SHA256 matches the development ledger. This restores 15 ledger entries
(including the two historical 0006 files); it applies no new development schema
change and does not enable calendar connection endpoints or provider delivery.

`calendar_link` owns connections, devices and jobs, with credentials stored as
ciphertext. The worker gets guarded projections rather than direct credential
reads; app jobs cannot be inserted directly. Verification retains exact ledger
and checksum matching, and checks the schema's required tables, restricted
privileges and enabled triggers. Unrelated calendar implementation remains separate.
