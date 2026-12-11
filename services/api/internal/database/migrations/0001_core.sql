CREATE SCHEMA family;
CREATE SCHEMA communication;
CREATE SCHEMA parenting;
REVOKE ALL ON SCHEMA family, communication, parenting FROM PUBLIC;

CREATE TABLE family.households (
 id text PRIMARY KEY,
 revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
 applied_document_id text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE communication.messages (
 family_id text NOT NULL REFERENCES family.households(id) ON DELETE RESTRICT,
 id text NOT NULL,
 command_key text NOT NULL,
 payload_hash text NOT NULL,
 sender text NOT NULL CHECK (sender IN ('alex','jordan')),
 subject text NOT NULL CHECK (length(subject) <= 200),
 body text NOT NULL CHECK (length(body) BETWEEN 1 AND 8000),
 check_result jsonb NOT NULL,
 previous_hash text NOT NULL,
 hash text NOT NULL,
 sent_at text NOT NULL,
 position bigint NOT NULL CHECK (position >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (family_id,id),
 UNIQUE (family_id,command_key),
 UNIQUE (family_id,position)
);
CREATE INDEX messages_order ON communication.messages(family_id,position);
CREATE TABLE parenting.documents (
 family_id text NOT NULL REFERENCES family.households(id) ON DELETE RESTRICT,
 id text NOT NULL,
 kind text NOT NULL CHECK (kind IN ('plan','orders','mediation')),
 title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
 signed_date date NOT NULL,
 source_text text NOT NULL CHECK (length(source_text) BETWEEN 1 AND 32000),
 rules jsonb NOT NULL,
 reviewed_at text NOT NULL,
 position bigint NOT NULL CHECK (position >= 0),
 reviewed_by text NOT NULL CHECK (reviewed_by IN ('alex','jordan')),
 version integer NOT NULL CHECK (version > 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (family_id,id),
 UNIQUE (family_id,kind,version)
);
ALTER TABLE family.households ADD CONSTRAINT applied_document_family
 FOREIGN KEY (id,applied_document_id) REFERENCES parenting.documents(family_id,id) ON DELETE RESTRICT;
CREATE TABLE family.document_commands (
 family_id text NOT NULL REFERENCES family.households(id) ON DELETE RESTRICT,
 actor text NOT NULL CHECK (actor IN ('alex','jordan')),
 command_key text NOT NULL CHECK (length(command_key) BETWEEN 1 AND 128),
 operation text NOT NULL,
 payload_hash text NOT NULL,
 result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (family_id,actor,command_key)
);
-- Immutable records are append-only; only the applied reference/revision changes.
GRANT USAGE ON SCHEMA family, communication, parenting TO co_parenting_app;
GRANT SELECT, INSERT ON family.households, family.document_commands, communication.messages, parenting.documents TO co_parenting_app;
GRANT UPDATE (revision, applied_document_id, updated_at) ON family.households TO co_parenting_app;
