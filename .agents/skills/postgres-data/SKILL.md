---
name: postgres-data
description: Use for Postgres schemas, SQL, migrations, indexes, query plans, transactions, locking, pgx, Drizzle, connection pools, RLS, or Valkey-backed data access.
---

# Postgres & data layer

Use the repository's PostgreSQL/pgx implementation and forward-only SQL in
`services/api/internal/database/migrations`. The local synthetic adapter is JSON;
it does not prove SQL behavior. Do not introduce a TypeScript ORM, cache or new
datastore simply because a general data-layer pattern exists.

This skill owns **schema, indexes, query plans, and migrations**. Go call-site mechanics (pgxpool construction, `CollectRows`, `BeginFunc`, `ErrNoRows` mapping) live in the go-services skill.

## Schema design

- Model the domain first; normalise to 3NF and denormalise only against a measured read cost, with the duplication documented.
- Types matter: `timestamptz` never `timestamp`; `numeric` for money never `float`; `text` not `varchar(n)` unless the limit is a real business rule; native `enum` or a lookup table over free-text status strings; `jsonb` only for genuinely open-ended payloads, never as a way to avoid columns you'll query on.
- Keys: `bigint generated always as identity`, or UUIDv7 when IDs must be client-generated or globally unique. UUIDv4 primary keys fragment the index — avoid for high-insert tables.
- Constraints are the last line of defence and belong in the database: `not null` by default, `foreign key` with an explicit `on delete` policy, `unique`, and `check` for invariants. Application-only validation drifts.
- Use timestamps and lifecycle fields appropriate to the domain. Immutable
  messages, audit and command-result records must not acquire generic mutable
  `updated_at`/soft-delete behavior. Any retained/deleted state needs the owner's
  explicit retention, authorization and query semantics.

## Indexes

- Index foreign keys and every column used in a `WHERE`, `JOIN`, or `ORDER BY` that runs at scale. Unindexed FKs make deletes take table locks.
- Composite index column order = equality columns first, then range, then sort. One well-ordered composite beats three single-column indexes.
- Partial indexes (`where status = 'pending'`) for hot subsets of a large table; covering indexes (`include (...)`) to get index-only scans.
- GIN for `jsonb` containment and full-text; `pg_trgm` GIN for `ILIKE '%x%'` — a plain B-tree can't serve a leading wildcard.
- Indexes cost write throughput. Drop unused ones — check `pg_stat_user_indexes` before adding another.

## Queries

- `EXPLAIN (ANALYZE, BUFFERS)` before and after any optimisation. Look for Seq Scan on a large table, row-estimate vs actual off by >10x, and Nested Loop over many rows.
- Select named columns, never `SELECT *` in application code.
- Keyset pagination (`where (created_at, id) < ($1, $2) order by created_at desc, id desc limit n`) instead of `OFFSET` — offset scans everything it skips.
- Bulk work in batches: `insert ... on conflict do update`, `unnest` for multi-row inserts, `update ... from (values ...)`. One statement per row in a loop is the N+1 anti-pattern.
- N+1 detection: a query inside a loop, or an ORM relation accessed per item. Fix with a join, a batched `where id = any($1)`, or Drizzle's `with:` relational query.

## Transactions and locking

- Keep transactions short: no HTTP calls, no user waits inside one. Default `read committed`; use `repeatable read`/`serializable` only for a stated anomaly, and then retry on `40001`.
- `select ... for update` to serialise a row-level workflow (payment capture, stock decrement); acquire locks in a consistent order across code paths or you will deadlock.
- Advisory locks for cross-process singletons (cron leadership, one-at-a-time jobs).
- Idempotency keys on anything money-touching, enforced by a unique constraint rather than a check-then-insert.

## Migrations

- Forward-only, one concern per numbered migration, checked in with the code
  that needs it. Never edit an applied migration or its checksum. Document and
  test roll-forward/compensation; do not invent down migrations for this runner.
- Zero-downtime rules: add columns nullable (or with a default — safe since PG 11), backfill in batches, then add the constraint `not valid` and `validate constraint` separately. Never rename or drop a column in the same release that stops using it — expand, migrate, contract.
- `create index concurrently` (outside a transaction) on any populated table; a plain `create index` takes a write lock.
- Set `lock_timeout` and `statement_timeout` in migration sessions so a blocked DDL fails fast instead of queueing every writer behind it.

## Access layer

- Parameterised queries only (`$1`, or pgx named arguments). Keep identifiers
  separately validated/quoted where binding is unavailable.
- Pool sizing: max connections per instance × instance count must stay under the server limit, with headroom for migrations and admin sessions. When that maths fails, PgBouncer in transaction mode — and then no session-level state (no `SET`, no prepared-statement reuse across checkouts). Set a connection max lifetime so pools recover after a failover.
- Use the existing pgx transaction and schema owners. SQL migrations define
  persistence; generated OpenAPI types do not define table authority.

## Caching

Postgres is the source of truth. Caching, invalidation, and sharding rules live in distributed-systems — read it before putting Valkey in front of a query.

## Before finishing

Run migrations against an owned scratch database; verify replay/checksums,
constraints, runtime-role grants/denials and the documented roll-forward path.
Use `EXPLAIN (ANALYZE, BUFFERS)` when a changed query's expected access pattern
or measured cost warrants it, only on a safe isolated target. Record actual
commands/results; obtain named approval before any live migration.
