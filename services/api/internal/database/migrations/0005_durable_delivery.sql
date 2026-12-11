-- Forward-only: committed event references and delivery history are retained.
CREATE SCHEMA reliability;
CREATE SCHEMA activity;
REVOKE ALL ON SCHEMA reliability,activity FROM PUBLIC;
CREATE TABLE reliability.outbox (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 group_id uuid NOT NULL REFERENCES identity.groups(id) ON DELETE RESTRICT,
 actor_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 event_type text NOT NULL CHECK(event_type IN ('message.sent','document.reviewed','document.applied','calendar.event.created','calendar.swap.requested','calendar.swap.decided','group.member.joined','group.member.removed','group.invitation.created','file.ready')),
 entity_type text NOT NULL CHECK(entity_type IN ('message','document','calendar_event','care_swap','membership','invitation','file')),
 entity_id text NOT NULL CHECK(length(entity_id) BETWEEN 1 AND 200),
 source_version text NOT NULL DEFAULT '',
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','leased','completed','failed')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0),
 max_attempts integer NOT NULL DEFAULT 20 CHECK(max_attempts>0),
 available_at timestamptz NOT NULL DEFAULT now(),
 lease_until timestamptz,
 completed_at timestamptz,
 last_error text NOT NULL DEFAULT '' CHECK(last_error ~ '^[a-z_]{0,64}$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(group_id,event_type,entity_id,source_version),
 UNIQUE(id,group_id,actor_id),
 CHECK((state='leased')=(lease_until IS NOT NULL)),
 CHECK((state='completed')=(completed_at IS NOT NULL))
);
CREATE INDEX outbox_due ON reliability.outbox(available_at,id) WHERE state IN ('pending','leased');
CREATE INDEX outbox_group ON reliability.outbox(group_id,id);
CREATE INDEX outbox_actor ON reliability.outbox(actor_id);
CREATE TABLE activity.events (
 event_id bigint PRIMARY KEY REFERENCES reliability.outbox(id) ON DELETE RESTRICT,
 group_id uuid NOT NULL REFERENCES identity.groups(id) ON DELETE RESTRICT,
 actor_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 event_type text NOT NULL,
 entity_type text NOT NULL,
 entity_id text NOT NULL,
 occurred_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(event_id,group_id,actor_id) REFERENCES reliability.outbox(id,group_id,actor_id) ON DELETE RESTRICT
);
CREATE INDEX activity_group ON activity.events(group_id,event_id DESC);
CREATE INDEX activity_actor ON activity.events(actor_id);

CREATE FUNCTION reliability.capture_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
 value jsonb := to_jsonb(NEW);
 prior jsonb;
 workspace uuid;
 actor text;
 kind text := TG_ARGV[0];
 entity text := value->>'id';
 version text := '';
BEGIN
 IF NOT pg_input_is_valid(coalesce(value->>'group_id',value->>'family_id'),'uuid') THEN RETURN NEW; END IF;
 SELECT id INTO workspace FROM identity.groups WHERE id=coalesce(value->>'group_id',value->>'family_id')::uuid;
 IF workspace IS NULL THEN RETURN NEW; END IF;
 actor := value->>TG_ARGV[2];
 IF TG_TABLE_NAME='membership_events' THEN
   kind := 'group.member.' || (value->>'action');
   version := entity;
   entity := value->>'user_id';
 ELSIF TG_TABLE_NAME='files' THEN
   IF TG_OP<>'UPDATE' THEN RETURN NEW; END IF;
   prior := to_jsonb(OLD);
   IF value->>'status'<>'ready' OR prior->>'status'='ready' THEN RETURN NEW; END IF;
 ELSIF TG_TABLE_NAME='swaps' THEN
   version := value->>'version';
   IF TG_OP='UPDATE' THEN
     prior := to_jsonb(OLD);
     IF value->>'status'=prior->>'status' THEN RETURN NEW; END IF;
     kind := 'calendar.swap.decided';
     actor := value->>'decision_by';
   END IF;
 ELSIF TG_TABLE_NAME='document_commands' THEN
   IF left(value->>'operation',5)<>'apply' THEN RETURN NEW; END IF;
   entity := value #>> '{result,document,id}';
   version := value->>'command_key';
   IF entity IS NULL THEN RETURN NEW; END IF;
 END IF;
 INSERT INTO reliability.outbox(group_id,actor_id,event_type,entity_type,entity_id,source_version)
 VALUES(workspace,actor,kind,TG_ARGV[1],entity,coalesce(version,'')) ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION reliability.capture_change() FROM PUBLIC;
CREATE TRIGGER message_delivery AFTER INSERT ON communication.messages FOR EACH ROW EXECUTE FUNCTION reliability.capture_change('message.sent','message','sender');
CREATE TRIGGER document_delivery AFTER INSERT ON parenting.documents FOR EACH ROW EXECUTE FUNCTION reliability.capture_change('document.reviewed','document','reviewed_by');
CREATE TRIGGER applied_delivery AFTER INSERT ON family.document_commands FOR EACH ROW EXECUTE FUNCTION reliability.capture_change('document.applied','document','actor');
CREATE TRIGGER event_delivery AFTER INSERT ON calendar.events FOR EACH ROW EXECUTE FUNCTION reliability.capture_change('calendar.event.created','calendar_event','actor');
CREATE TRIGGER swap_delivery AFTER INSERT OR UPDATE ON calendar.swaps FOR EACH ROW EXECUTE FUNCTION reliability.capture_change('calendar.swap.requested','care_swap','requester');
CREATE TRIGGER membership_delivery AFTER INSERT ON identity.membership_events FOR EACH ROW EXECUTE FUNCTION reliability.capture_change('group.member.joined','membership','actor_id');
CREATE TRIGGER invitation_delivery AFTER INSERT ON identity.invitations FOR EACH ROW EXECUTE FUNCTION reliability.capture_change('group.invitation.created','invitation','invited_by');
CREATE TRIGGER file_delivery AFTER UPDATE ON storage.files FOR EACH ROW EXECUTE FUNCTION reliability.capture_change('file.ready','file','owner_id');
GRANT USAGE ON SCHEMA activity TO co_parenting_app;
GRANT SELECT ON activity.events TO co_parenting_app;
GRANT USAGE ON SCHEMA reliability,activity TO co_parenting_worker;
GRANT SELECT ON reliability.outbox,activity.events TO co_parenting_worker;
GRANT UPDATE(state,attempts,max_attempts,available_at,lease_until,completed_at,last_error,updated_at) ON reliability.outbox TO co_parenting_worker;
GRANT INSERT ON activity.events TO co_parenting_worker;
