ALTER TABLE identity.memberships ADD COLUMN instance_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE storage.files ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK(revision>0);
ALTER TABLE storage.files ADD COLUMN removed_at timestamptz;
CREATE TABLE storage.file_shares (
 file_id uuid NOT NULL REFERENCES storage.files(id) ON DELETE RESTRICT,
 group_id uuid NOT NULL REFERENCES identity.groups(id) ON DELETE RESTRICT,
 can_edit boolean NOT NULL DEFAULT false,
 can_delete boolean NOT NULL DEFAULT false,
 granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(file_id,group_id)
);
CREATE INDEX file_shares_group ON storage.file_shares(group_id,file_id);
CREATE TABLE storage.file_share_members (
 file_id uuid NOT NULL,
 group_id uuid NOT NULL,
 user_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 membership_id uuid NOT NULL,
 PRIMARY KEY(file_id,group_id,user_id),
 FOREIGN KEY(file_id,group_id) REFERENCES storage.file_shares(file_id,group_id) ON DELETE CASCADE
);
CREATE INDEX file_share_members_user ON storage.file_share_members(user_id);
CREATE TABLE storage.file_commands (
 file_id uuid NOT NULL REFERENCES storage.files(id) ON DELETE RESTRICT,
 actor_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 command_key text NOT NULL CHECK(length(command_key) BETWEEN 1 AND 128),
 body jsonb NOT NULL,
 revision integer NOT NULL CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(file_id,actor_id,command_key)
);
CREATE INDEX file_commands_actor ON storage.file_commands(actor_id);
GRANT SELECT,INSERT ON storage.file_shares,storage.file_share_members,storage.file_commands TO co_parenting_app;
GRANT UPDATE(can_edit,can_delete,granted_at) ON storage.file_shares TO co_parenting_app;
GRANT DELETE ON storage.file_shares,storage.file_share_members TO co_parenting_app;
GRANT UPDATE(name,revision,removed_at) ON storage.files TO co_parenting_app;
