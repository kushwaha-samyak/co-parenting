CREATE SCHEMA identity;
CREATE SCHEMA storage;
REVOKE ALL ON SCHEMA identity, storage FROM PUBLIC;
CREATE TABLE identity.users (
 id text PRIMARY KEY CHECK(length(id) BETWEEN 1 AND 128),
 email text NOT NULL UNIQUE,
 default_group_id uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE identity.groups (
 id uuid PRIMARY KEY,
 owner_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 120),
 command_key text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_id,command_key)
);
ALTER TABLE identity.users ADD FOREIGN KEY(default_group_id) REFERENCES identity.groups(id) ON DELETE RESTRICT;
CREATE TABLE identity.memberships (
 group_id uuid NOT NULL REFERENCES identity.groups(id) ON DELETE RESTRICT,
 user_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(group_id,user_id)
);
CREATE INDEX memberships_user ON identity.memberships(user_id,group_id);
CREATE TABLE identity.invitations (
 id uuid PRIMARY KEY,
 group_id uuid NOT NULL REFERENCES identity.groups(id) ON DELETE RESTRICT,
 invited_by text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 email text NOT NULL,
 command_key text NOT NULL,
 expires_at timestamptz NOT NULL,
 accepted_by text REFERENCES identity.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(group_id,invited_by,command_key)
);
CREATE INDEX invitations_recipient ON identity.invitations(email,expires_at) WHERE accepted_by IS NULL;
CREATE INDEX invitations_inviter ON identity.invitations(invited_by);
CREATE INDEX invitations_accepted ON identity.invitations(accepted_by);
CREATE TABLE identity.membership_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 group_id uuid NOT NULL REFERENCES identity.groups(id) ON DELETE RESTRICT,
 actor_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 user_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 action text NOT NULL CHECK(action IN ('joined','removed')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX membership_events_group ON identity.membership_events(group_id,id);
CREATE INDEX membership_events_actor ON identity.membership_events(actor_id);
CREATE INDEX membership_events_user ON identity.membership_events(user_id);
CREATE TABLE storage.files (
 id uuid PRIMARY KEY,
 group_id uuid NOT NULL REFERENCES identity.groups(id) ON DELETE RESTRICT,
 owner_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 200),
 content_type text NOT NULL CHECK(content_type IN ('application/pdf','image/jpeg','image/png','text/plain')),
 size bigint NOT NULL CHECK(size BETWEEN 1 AND 10485760),
 checksum text NOT NULL CHECK(octet_length(decode(checksum,'base64'))=32),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ready')),
 command_key text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(group_id,owner_id,command_key)
);
CREATE INDEX files_group ON storage.files(group_id,id);
CREATE INDEX files_owner ON storage.files(owner_id);
ALTER TABLE communication.messages DROP CONSTRAINT messages_sender_check;
ALTER TABLE communication.messages ADD CHECK(length(sender) BETWEEN 1 AND 128);
ALTER TABLE parenting.documents DROP CONSTRAINT documents_reviewed_by_check;
ALTER TABLE parenting.documents ADD CHECK(length(reviewed_by) BETWEEN 1 AND 128);
GRANT USAGE ON SCHEMA identity,storage TO co_parenting_app;
GRANT SELECT,INSERT ON ALL TABLES IN SCHEMA identity,storage TO co_parenting_app;
GRANT UPDATE(email,default_group_id,updated_at) ON identity.users TO co_parenting_app;
GRANT UPDATE(accepted_by,updated_at) ON identity.invitations TO co_parenting_app;
GRANT DELETE ON identity.memberships TO co_parenting_app;
GRANT UPDATE(status,updated_at) ON storage.files TO co_parenting_app;
GRANT USAGE ON SEQUENCE identity.membership_events_id_seq TO co_parenting_app;
