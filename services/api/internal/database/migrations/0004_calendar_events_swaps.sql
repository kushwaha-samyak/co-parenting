-- Verified hosted subjects replace the local-only command actor restriction.
ALTER TABLE family.document_commands ADD CONSTRAINT document_commands_actor_subject CHECK(length(actor) BETWEEN 1 AND 128) NOT VALID;
ALTER TABLE family.document_commands VALIDATE CONSTRAINT document_commands_actor_subject;
ALTER TABLE family.document_commands DROP CONSTRAINT document_commands_actor_check;
-- Additive and forward-only. Older API releases safely ignore these tables.
-- Roll forward on failure; dropping shared events or written decisions loses history.
CREATE SCHEMA calendar;
REVOKE ALL ON SCHEMA calendar FROM PUBLIC;
CREATE TYPE calendar.event_kind AS ENUM ('School','Reminder','Health','Travel','Activities','Handover','Other');
CREATE TYPE calendar.swap_status AS ENUM ('requested','agreed','declined');
CREATE TABLE calendar.events (
 family_id text NOT NULL REFERENCES family.households(id) ON DELETE RESTRICT,
 id text NOT NULL,
 kind calendar.event_kind NOT NULL,
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
 starts_on date NOT NULL,
 ends_on date NOT NULL CHECK(ends_on>=starts_on),
 local_time time,
 timezone text NOT NULL CHECK(length(timezone) BETWEEN 1 AND 100),
 participant text NOT NULL CHECK(participant IN ('alex','jordan','both','child')),
 notes text NOT NULL CHECK(length(notes)<=4000),
 destination text NOT NULL,
 travel_scope text NOT NULL CHECK(travel_scope IN ('','within_state','interstate','overseas')),
 itinerary_shared boolean NOT NULL,
 confirmed boolean NOT NULL,
 checked_document_id text NOT NULL,
 actor text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT CHECK(length(actor) BETWEEN 1 AND 128),
 review jsonb NOT NULL CHECK(jsonb_typeof(review)='object'),
 position bigint NOT NULL CHECK(position>=0),
 created_at timestamptz NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(family_id,id),
 UNIQUE(family_id,position),
 CHECK(kind='Travel' OR (starts_on=ends_on AND travel_scope='' AND destination='' AND NOT itinerary_shared)),
 CHECK(kind<>'Travel' OR (local_time IS NULL AND travel_scope<>'' AND destination<>''))
);
CREATE INDEX events_month ON calendar.events(family_id,starts_on,ends_on,id);
CREATE TABLE calendar.swaps (
 family_id text NOT NULL REFERENCES family.households(id) ON DELETE RESTRICT,
 id text NOT NULL,
 care_date date NOT NULL,
 reason text NOT NULL CHECK(length(reason) BETWEEN 1 AND 4000),
 requester text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT CHECK(length(requester) BETWEEN 1 AND 128),
 recipient text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT CHECK(length(recipient) BETWEEN 1 AND 128 AND recipient<>requester),
 starts_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL CHECK(ends_at>starts_at),
 timezone text NOT NULL,
 from_parent text NOT NULL CHECK(from_parent IN ('alex','jordan')),
 to_parent text NOT NULL CHECK(to_parent IN ('alex','jordan') AND to_parent<>from_parent),
 document_id text NOT NULL,
 notice_hours integer NOT NULL CHECK(notice_hours BETWEEN 1 AND 720),
 version integer NOT NULL,
 status calendar.swap_status NOT NULL,
 request_message_id text NOT NULL,
 decision_by text REFERENCES identity.users(id) ON DELETE RESTRICT,
 decision_at timestamptz,
 decision_message_id text,
 position bigint NOT NULL CHECK(position>=0),
 created_at timestamptz NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(family_id,id),
 UNIQUE(family_id,position),
 FOREIGN KEY(family_id,document_id) REFERENCES parenting.documents(family_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(family_id,request_message_id) REFERENCES communication.messages(family_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(family_id,decision_message_id) REFERENCES communication.messages(family_id,id) ON DELETE RESTRICT,
 CHECK((status='requested' AND version=1 AND decision_by IS NULL AND decision_at IS NULL AND decision_message_id IS NULL) OR
       (status IN ('agreed','declined') AND version=2 AND decision_by IS NOT NULL AND decision_by=recipient AND decision_at IS NOT NULL AND decision_message_id IS NOT NULL))
);
CREATE INDEX swaps_month ON calendar.swaps(family_id,care_date,id);
CREATE INDEX swaps_intervals ON calendar.swaps(family_id,starts_at,ends_at) WHERE status IN ('requested','agreed');
CREATE INDEX swaps_document ON calendar.swaps(family_id,document_id);
CREATE INDEX swaps_request_message ON calendar.swaps(family_id,request_message_id);
CREATE INDEX swaps_decision_message ON calendar.swaps(family_id,decision_message_id) WHERE decision_message_id IS NOT NULL;
CREATE TABLE calendar.commands (
 family_id text NOT NULL REFERENCES family.households(id) ON DELETE RESTRICT,
 actor text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT CHECK(length(actor) BETWEEN 1 AND 128),
 command_key text NOT NULL CHECK(length(command_key) BETWEEN 1 AND 128),
 operation text NOT NULL,
 payload_hash text NOT NULL CHECK(payload_hash ~ '^[a-f0-9]{64}$'),
 result jsonb NOT NULL CHECK(jsonb_typeof(result)='object'),
 position bigint NOT NULL CHECK(position>=0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(family_id,actor,command_key),
 UNIQUE(family_id,position)
);
GRANT USAGE ON SCHEMA calendar TO co_parenting_app;
GRANT SELECT,INSERT ON calendar.events,calendar.swaps,calendar.commands TO co_parenting_app;
GRANT UPDATE(status,version,decision_by,decision_at,decision_message_id,updated_at) ON calendar.swaps TO co_parenting_app;

CREATE INDEX events_actor ON calendar.events(actor);
CREATE INDEX swaps_requester ON calendar.swaps(requester);
CREATE INDEX swaps_recipient ON calendar.swaps(recipient);
CREATE INDEX swaps_decision_actor ON calendar.swaps(decision_by) WHERE decision_by IS NOT NULL;
CREATE INDEX commands_actor ON calendar.commands(actor);
