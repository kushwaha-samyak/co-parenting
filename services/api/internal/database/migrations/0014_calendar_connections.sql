-- Additive calendar projections; roll forward without removing existing family records.
ALTER TABLE calendar.events ADD COLUMN duration_minutes integer CHECK(duration_minutes BETWEEN 1 AND 1440);
ALTER TABLE calendar.events ADD COLUMN invite_parents boolean;
ALTER TABLE calendar.events ADD COLUMN invited_parent_id text REFERENCES identity.users(id) ON DELETE RESTRICT;
ALTER TABLE calendar.events ADD COLUMN invited_parent_email text;
ALTER TABLE calendar.events ADD COLUMN invited_membership_id uuid;
ALTER TABLE calendar.events ADD COLUMN creator_membership_id uuid;
CREATE SCHEMA calendar_link;
REVOKE ALL ON SCHEMA calendar_link FROM PUBLIC;
CREATE TABLE calendar_link.connections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 group_id uuid NOT NULL REFERENCES identity.groups(id) ON DELETE RESTRICT,
 membership_id uuid NOT NULL,
 state text NOT NULL DEFAULT 'disconnected' CHECK(state IN ('disconnected','authorizing','connected','reconnect_required')),
 token bytea,
 oauth_hash text NOT NULL DEFAULT '',
 oauth_verifier bytea,
 oauth_until timestamptz,
 oauth_claimed boolean NOT NULL DEFAULT false,
 completion_hash text NOT NULL DEFAULT '',
 include_title boolean NOT NULL DEFAULT false,
 reminder_minutes integer NOT NULL DEFAULT -1 CHECK(reminder_minutes IN (-1,0,15,30,60,1440)),
 all_day_time time NOT NULL DEFAULT '09:00',
 quiet_start time,
 quiet_end time,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(user_id,group_id),
 CHECK((quiet_start IS NULL)=(quiet_end IS NULL))
);
CREATE INDEX calendar_connections_group ON calendar_link.connections(group_id,user_id);
CREATE TABLE calendar_link.devices (
 installation_id uuid PRIMARY KEY,
 user_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 token_hash text NOT NULL CHECK(length(token_hash)=64),
 token bytea,
 expires_at timestamptz NOT NULL,
 active boolean NOT NULL DEFAULT true
);
CREATE INDEX calendar_devices_account ON calendar_link.devices(user_id) WHERE active;
CREATE INDEX calendar_devices_token ON calendar_link.devices(token_hash) WHERE active;
CREATE TABLE calendar_link.jobs (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 connection_id uuid NOT NULL REFERENCES calendar_link.connections(id) ON DELETE RESTRICT,
 membership_id uuid NOT NULL,
 family_id text NOT NULL,
 event_id text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('export','push')),
 target text NOT NULL DEFAULT '',
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','leased','done','failed','skipped','attention')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 8),
 available_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz,
 last_code text NOT NULL DEFAULT '' CHECK(last_code ~ '^[a-z_]{0,40}$'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(connection_id,family_id,event_id,kind,target),
 FOREIGN KEY(family_id,event_id) REFERENCES calendar.events(family_id,id) ON DELETE RESTRICT
);
CREATE INDEX calendar_jobs_due ON calendar_link.jobs(available_at,id) WHERE state IN ('pending','leased');
CREATE INDEX calendar_jobs_connection ON calendar_link.jobs(connection_id,id DESC);
CREATE UNIQUE INDEX calendar_one_connection_lease ON calendar_link.jobs(connection_id) WHERE state='leased';
CREATE INDEX calendar_jobs_event ON calendar_link.jobs(family_id,event_id);

CREATE FUNCTION calendar_link.validate_invitation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE recipient record; sender uuid; parent_count integer;
BEGIN
 IF NOT coalesce(NEW.invite_parents,false) THEN
  IF NEW.invited_parent_id IS NOT NULL OR NEW.invited_parent_email IS NOT NULL THEN
   RAISE EXCEPTION 'event invitation requires review' USING ERRCODE='23514',CONSTRAINT='calendar_invitation_review';
  END IF;
  RETURN NEW;
 END IF;
 SELECT count(*) INTO parent_count FROM identity.memberships m WHERE m.group_id::text=NEW.family_id;
 SELECT m.instance_id INTO sender FROM identity.memberships m JOIN calendar_link.connections c ON c.user_id=m.user_id AND c.group_id=m.group_id AND c.membership_id=m.instance_id AND c.state='connected' AND c.token IS NOT NULL
 WHERE m.group_id::text=NEW.family_id AND m.user_id=NEW.actor FOR SHARE OF m,c;
 SELECT m.instance_id,u.email INTO recipient FROM identity.memberships m JOIN identity.users u ON u.id=m.user_id
 WHERE m.group_id::text=NEW.family_id AND m.user_id=NEW.invited_parent_id AND m.user_id<>NEW.actor FOR SHARE OF m,u;
 IF parent_count<>2 OR sender IS NULL OR recipient.instance_id IS NULL OR recipient.email<>NEW.invited_parent_email THEN
  RAISE EXCEPTION 'event invitation requires review' USING ERRCODE='23514',CONSTRAINT='calendar_invitation_review';
 END IF;
 NEW.invited_membership_id:=recipient.instance_id; NEW.creator_membership_id:=sender;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION calendar_link.validate_invitation() FROM PUBLIC;
CREATE TRIGGER calendar_invitation_review BEFORE INSERT ON calendar.events FOR EACH ROW EXECUTE FUNCTION calendar_link.validate_invitation();

CREATE FUNCTION calendar_link.enqueue_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c record; start_at timestamptz;
BEGIN
 FOR c IN SELECT p.* FROM calendar_link.connections p
 JOIN identity.memberships m ON m.group_id=p.group_id AND m.user_id=p.user_id AND m.instance_id=p.membership_id
 JOIN identity.groups g ON g.id=p.group_id AND g.kind<>'family_setup'
 WHERE p.group_id::text=NEW.family_id LOOP
  IF c.state='connected' AND (NOT coalesce(NEW.invite_parents,false) OR c.user_id=NEW.actor) THEN
   INSERT INTO calendar_link.jobs(connection_id,membership_id,family_id,event_id,kind) VALUES(c.id,c.membership_id,NEW.family_id,NEW.id,'export') ON CONFLICT DO NOTHING;
  END IF;
  IF c.reminder_minutes>=0 THEN
   start_at := (NEW.starts_on+coalesce(NEW.local_time,c.all_day_time)) AT TIME ZONE NEW.timezone;
   INSERT INTO calendar_link.jobs(connection_id,membership_id,family_id,event_id,kind,target,available_at,expires_at)
   SELECT c.id,c.membership_id,NEW.family_id,NEW.id,'push',d.installation_id::text,
     greatest(clock_timestamp(),start_at-make_interval(mins=>c.reminder_minutes)),start_at+interval '15 minutes'
   FROM calendar_link.devices d WHERE d.user_id=c.user_id AND d.active AND d.expires_at>clock_timestamp() AND start_at>clock_timestamp()
   ON CONFLICT DO NOTHING;
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION calendar_link.enqueue_event() FROM PUBLIC;
CREATE TRIGGER calendar_external_effects AFTER INSERT ON calendar.events FOR EACH ROW EXECUTE FUNCTION calendar_link.enqueue_event();

CREATE FUNCTION calendar_link.work_projection(work_id bigint, work_attempt integer) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('groupId',c.group_id,'connection',c.id,'kind',j.kind,'target',j.target,'token',encode(c.token,'base64'),
  'deviceToken',encode(d.token,'base64'),'deviceScope',c.user_id,'includeTitle',c.include_title,'quietStart',coalesce(to_char(c.quiet_start,'HH24:MI'),''),
  'quietEnd',coalesce(to_char(c.quiet_end,'HH24:MI'),''),'expiresAt',j.expires_at,
  'eventId',e.id,'date',e.starts_on,'endDate',e.ends_on,'time',coalesce(to_char(e.local_time,'HH24:MI'),''),
  'timezone',e.timezone,'duration',coalesce(e.duration_minutes,0),'inviteEmail',CASE WHEN e.invite_parents THEN e.invited_parent_email ELSE '' END,'title',CASE WHEN c.include_title THEN e.title ELSE '' END)
 FROM calendar_link.jobs j
 JOIN calendar_link.connections c ON c.id=j.connection_id
 JOIN identity.memberships m ON m.group_id=c.group_id AND m.user_id=c.user_id AND m.instance_id=c.membership_id AND m.instance_id=j.membership_id
 JOIN identity.groups g ON g.id=c.group_id AND g.kind<>'family_setup'
 JOIN calendar.events e ON e.family_id=j.family_id AND e.id=j.event_id AND e.family_id=c.group_id::text
 LEFT JOIN calendar_link.devices d ON d.installation_id::text=j.target AND d.user_id=c.user_id AND d.active AND d.expires_at>clock_timestamp()
 WHERE j.id=work_id AND j.attempts=work_attempt AND j.state='leased'
 AND (j.kind='push' OR NOT coalesce(e.invite_parents,false) OR (c.user_id=e.actor AND c.membership_id=e.creator_membership_id AND (SELECT count(*) FROM identity.memberships gm WHERE gm.group_id=c.group_id)=2 AND EXISTS(
 SELECT 1 FROM identity.memberships im JOIN identity.users iu ON iu.id=im.user_id WHERE im.group_id=c.group_id AND im.user_id=e.invited_parent_id AND im.instance_id=e.invited_membership_id AND iu.email=e.invited_parent_email
)))
 AND ((j.kind='export'  AND c.state='connected' AND c.token IS NOT NULL)
 OR (j.kind='push' AND c.reminder_minutes>=0 AND d.token IS NOT NULL AND j.expires_at>clock_timestamp()))
$$;
REVOKE ALL ON FUNCTION calendar_link.work_projection(bigint,integer) FROM PUBLIC;
GRANT USAGE ON SCHEMA calendar_link TO co_parenting_app,co_parenting_worker;
GRANT SELECT,INSERT ON calendar_link.connections,calendar_link.devices TO co_parenting_app;
GRANT UPDATE(state,token,oauth_hash,oauth_verifier,oauth_until,oauth_claimed,completion_hash,include_title,reminder_minutes,all_day_time,quiet_start,quiet_end,updated_at,membership_id) ON calendar_link.connections TO co_parenting_app;
GRANT UPDATE(user_id,token_hash,token,expires_at,active) ON calendar_link.devices TO co_parenting_app;
GRANT SELECT ON calendar_link.jobs TO co_parenting_app,co_parenting_worker;
GRANT UPDATE(state,last_code) ON calendar_link.jobs TO co_parenting_app;
GRANT UPDATE(state,attempts,available_at,last_code) ON calendar_link.jobs TO co_parenting_worker;
GRANT EXECUTE ON FUNCTION calendar_link.work_projection(bigint,integer) TO co_parenting_worker;

CREATE FUNCTION calendar_link.update_work_credential(work_id bigint,work_attempt integer,old_token bytea,new_token bytea) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH changed AS(
 UPDATE calendar_link.connections c SET token=new_token,updated_at=clock_timestamp()
 FROM calendar_link.jobs j,identity.memberships m
 WHERE j.id=work_id AND j.attempts=work_attempt AND j.state='leased' AND j.kind='export' AND j.connection_id=c.id
 AND c.state='connected' AND c.token=old_token AND m.group_id=c.group_id AND m.user_id=c.user_id AND m.instance_id=c.membership_id AND m.instance_id=j.membership_id
 RETURNING c.id) SELECT EXISTS(SELECT 1 FROM changed)
$$;
CREATE FUNCTION calendar_link.revoke_work_target(work_id bigint,work_attempt integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE calendar_link.connections c SET state='reconnect_required',token=NULL,updated_at=clock_timestamp()
 FROM calendar_link.jobs j WHERE j.id=work_id AND j.attempts=work_attempt AND j.state='leased' AND j.kind='export' AND j.connection_id=c.id AND j.membership_id=c.membership_id;
 UPDATE calendar_link.devices d SET active=false,token=NULL FROM calendar_link.jobs j
 WHERE j.id=work_id AND j.attempts=work_attempt AND j.state='leased' AND j.kind='push' AND d.installation_id::text=j.target AND EXISTS(SELECT 1 FROM calendar_link.connections c WHERE c.id=j.connection_id AND c.user_id=d.user_id AND c.membership_id=j.membership_id);
END $$;
REVOKE ALL ON FUNCTION calendar_link.update_work_credential(bigint,integer,bytea,bytea),calendar_link.revoke_work_target(bigint,integer) FROM PUBLIC;
REVOKE UPDATE ON calendar_link.connections,calendar_link.devices FROM co_parenting_worker;
GRANT EXECUTE ON FUNCTION calendar_link.update_work_credential(bigint,integer,bytea,bytea),calendar_link.revoke_work_target(bigint,integer) TO co_parenting_worker;

CREATE FUNCTION calendar_link.expire_credentials() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE calendar_link.devices SET active=false,token=NULL WHERE expires_at<=clock_timestamp() AND token IS NOT NULL;
 UPDATE calendar_link.connections SET oauth_hash='',oauth_verifier=NULL,oauth_until=NULL,completion_hash='' WHERE oauth_until<=clock_timestamp();
END $$;
REVOKE ALL ON FUNCTION calendar_link.expire_credentials() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION calendar_link.expire_credentials() TO co_parenting_worker;
