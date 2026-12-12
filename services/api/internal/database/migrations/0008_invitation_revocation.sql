ALTER TABLE identity.invitations ADD COLUMN revoked_at timestamptz;
GRANT UPDATE(revoked_at) ON identity.invitations TO co_parenting_app;
