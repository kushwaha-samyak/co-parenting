-- Forward-only: capture application performed by a combined review/apply command.
CREATE OR REPLACE FUNCTION reliability.capture_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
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
   IF left(value->>'operation',5)<>'apply' AND NOT (value->>'operation'='create' AND value #>> '{result,document,status}'='applied') THEN RETURN NEW; END IF;
   entity := value #>> '{result,document,id}';
   version := value->>'command_key';
   IF entity IS NULL THEN RETURN NEW; END IF;
 END IF;
 INSERT INTO reliability.outbox(group_id,actor_id,event_type,entity_type,entity_id,source_version)
 VALUES(workspace,actor,kind,TG_ARGV[1],entity,coalesce(version,'')) ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION reliability.capture_change() FROM PUBLIC;
