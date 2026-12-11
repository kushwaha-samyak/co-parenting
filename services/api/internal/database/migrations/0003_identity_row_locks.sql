-- PostgreSQL row locks require UPDATE permission on at least one table column.
-- Keep membership keys, group ownership and the append-only audit unmodifiable.
GRANT UPDATE (created_at) ON identity.memberships TO co_parenting_app;
GRANT UPDATE (updated_at) ON identity.groups TO co_parenting_app;
