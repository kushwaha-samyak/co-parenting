ALTER TABLE calendar.events ADD COLUMN invitation_mode text NOT NULL DEFAULT 'calendar' CHECK(invitation_mode IN ('calendar','app'));
CREATE TABLE calendar.event_invitations (
 family_id text NOT NULL,
 event_id text NOT NULL,
 creator_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 recipient_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 creator_membership_id uuid NOT NULL,
 recipient_membership_id uuid NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','declined')),
 version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz NOT NULL,
 decided_at timestamptz,
 PRIMARY KEY(family_id,event_id),
 FOREIGN KEY(family_id,event_id) REFERENCES calendar.events(family_id,id) ON DELETE RESTRICT,
 CHECK(creator_id<>recipient_id),
 CHECK((state='pending' AND version=1 AND decided_at IS NULL) OR (state IN ('accepted','declined') AND version=2 AND decided_at IS NOT NULL))
);
CREATE INDEX event_invitations_recipient ON calendar.event_invitations(family_id,recipient_id,(state='pending') DESC,created_at DESC);
GRANT SELECT ON calendar.event_invitations TO co_parenting_app;
GRANT UPDATE(state,version,decided_at) ON calendar.event_invitations TO co_parenting_app;
ALTER TABLE calendar_link.jobs DROP CONSTRAINT jobs_kind_check;
ALTER TABLE calendar_link.jobs ADD CONSTRAINT jobs_kind_check CHECK(kind IN ('export','push','invite'));

CREATE FUNCTION calendar.invitation_deadline(e calendar.events) RETURNS timestamptz LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT CASE WHEN e.local_time IS NULL THEN (e.ends_on+1)::timestamp AT TIME ZONE e.timezone
 ELSE ((e.starts_on+e.local_time) AT TIME ZONE e.timezone)+make_interval(mins=>e.duration_minutes) END
$$;
REVOKE ALL ON FUNCTION calendar.invitation_deadline(calendar.events) FROM PUBLIC;

CREATE OR REPLACE FUNCTION calendar_link.validate_invitation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE recipient record; sender uuid; parent_count integer;
BEGIN
 IF NOT coalesce(NEW.invite_parents,false) THEN
  IF NEW.invited_parent_id IS NOT NULL OR NEW.invited_parent_email IS NOT NULL OR NEW.invitation_mode='app' THEN
   RAISE EXCEPTION 'event invitation requires review' USING ERRCODE='23514',CONSTRAINT='calendar_invitation_review';
  END IF;
  RETURN NEW;
 END IF;
 SELECT count(*) INTO parent_count FROM identity.memberships m WHERE m.group_id::text=NEW.family_id;
 SELECT m.instance_id INTO sender FROM identity.memberships m WHERE m.group_id::text=NEW.family_id AND m.user_id=NEW.actor FOR SHARE;
 SELECT m.instance_id,u.email INTO recipient FROM identity.memberships m JOIN identity.users u ON u.id=m.user_id
 WHERE m.group_id::text=NEW.family_id AND m.user_id=NEW.invited_parent_id AND m.user_id<>NEW.actor FOR SHARE OF m,u;
 IF parent_count<>2 OR sender IS NULL OR recipient.instance_id IS NULL THEN
  RAISE EXCEPTION 'event invitation requires review' USING ERRCODE='23514',CONSTRAINT='calendar_invitation_review';
 END IF;
 IF NEW.invitation_mode='calendar' THEN
  IF NEW.invited_parent_email IS NULL OR recipient.email<>NEW.invited_parent_email OR NOT EXISTS(
   SELECT 1 FROM calendar_link.connections c WHERE c.group_id::text=NEW.family_id AND c.user_id=NEW.actor AND c.membership_id=sender AND c.state='connected' AND c.token IS NOT NULL
  ) THEN RAISE EXCEPTION 'event invitation requires review' USING ERRCODE='23514',CONSTRAINT='calendar_invitation_review'; END IF;
 ELSE
  IF NEW.invited_parent_email IS NOT NULL OR (NEW.local_time IS NOT NULL AND NEW.duration_minutes IS NULL)
   OR calendar.invitation_deadline(NEW)<=clock_timestamp() THEN
   RAISE EXCEPTION 'event invitation requires review' USING ERRCODE='23514',CONSTRAINT='calendar_invitation_review';
  END IF;
 END IF;
 NEW.invited_membership_id:=recipient.instance_id; NEW.creator_membership_id:=sender;
 RETURN NEW;
END $$;

CREATE FUNCTION calendar_link.invitation_members_current(family text,event text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM calendar.event_invitations i
 JOIN identity.memberships a ON a.group_id::text=i.family_id AND a.user_id=i.creator_id AND a.instance_id=i.creator_membership_id
 JOIN identity.memberships b ON b.group_id=a.group_id AND b.user_id=i.recipient_id AND b.instance_id=i.recipient_membership_id
 JOIN identity.groups g ON g.id=a.group_id AND g.kind<>'family_setup'
 WHERE i.family_id=family AND i.event_id=event AND (SELECT count(*) FROM identity.memberships m WHERE m.group_id=a.group_id)=2)
$$;
REVOKE ALL ON FUNCTION calendar_link.invitation_members_current(text,text) FROM PUBLIC;

CREATE FUNCTION calendar_link.enqueue_member_event(family text,event text,member text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e calendar.events; c record; accepted boolean; start_at timestamptz;
BEGIN
 SELECT * INTO e FROM calendar.events x WHERE x.family_id=family AND x.id=event;
 IF NOT FOUND THEN RETURN; END IF;
 IF e.invitation_mode='app' THEN
  IF NOT calendar_link.invitation_members_current(family,event) THEN RETURN; END IF;
  SELECT i.state='accepted' INTO accepted FROM calendar.event_invitations i WHERE i.family_id=family AND i.event_id=event;
  IF member<>e.actor AND NOT(coalesce(accepted,false) AND member=e.invited_parent_id) THEN RETURN; END IF;
 END IF;
 FOR c IN SELECT p.id,p.membership_id,p.state,p.reminder_minutes,p.all_day_time FROM calendar_link.connections p
 JOIN identity.memberships m ON m.group_id=p.group_id AND m.user_id=p.user_id AND m.instance_id=p.membership_id
 JOIN identity.groups g ON g.id=p.group_id AND g.kind<>'family_setup'
 WHERE p.group_id::text=family AND p.user_id=member LOOP
  IF c.state='connected' AND (e.invitation_mode='app' OR NOT coalesce(e.invite_parents,false) OR member=e.actor) THEN
   INSERT INTO calendar_link.jobs(connection_id,membership_id,family_id,event_id,kind) VALUES(c.id,c.membership_id,family,event,'export') ON CONFLICT DO NOTHING;
  END IF;
  IF c.reminder_minutes>=0 THEN
   start_at:=(e.starts_on+coalesce(e.local_time,c.all_day_time)) AT TIME ZONE e.timezone;
   INSERT INTO calendar_link.jobs(connection_id,membership_id,family_id,event_id,kind,target,available_at,expires_at)
   SELECT c.id,c.membership_id,family,event,'push',d.installation_id::text,greatest(clock_timestamp(),start_at-make_interval(mins=>c.reminder_minutes)),start_at+interval '15 minutes'
   FROM calendar_link.devices d WHERE d.user_id=member AND d.active AND d.expires_at>clock_timestamp() AND start_at>clock_timestamp()
   ON CONFLICT DO NOTHING;
  END IF;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION calendar_link.enqueue_member_event(text,text,text) FROM PUBLIC;

CREATE FUNCTION calendar.create_event_invitation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.invitation_mode<>'app' THEN RETURN NEW; END IF;
 INSERT INTO calendar.event_invitations(family_id,event_id,creator_id,recipient_id,creator_membership_id,recipient_membership_id,expires_at)
 VALUES(NEW.family_id,NEW.id,NEW.actor,NEW.invited_parent_id,NEW.creator_membership_id,NEW.invited_membership_id,calendar.invitation_deadline(NEW));
 INSERT INTO calendar_link.connections(user_id,group_id,membership_id)
 SELECT m.user_id,m.group_id,m.instance_id FROM identity.memberships m WHERE m.group_id::text=NEW.family_id AND m.user_id=NEW.invited_parent_id
 ON CONFLICT(user_id,group_id) DO NOTHING;
 INSERT INTO calendar_link.jobs(connection_id,membership_id,family_id,event_id,kind,target,expires_at)
 SELECT c.id,c.membership_id,NEW.family_id,NEW.id,'invite',d.installation_id::text,calendar.invitation_deadline(NEW)
 FROM calendar_link.connections c JOIN calendar_link.devices d ON d.user_id=c.user_id AND d.active AND d.expires_at>clock_timestamp()
 WHERE c.group_id::text=NEW.family_id AND c.user_id=NEW.invited_parent_id AND c.membership_id=NEW.invited_membership_id
 ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION calendar.create_event_invitation() FROM PUBLIC;
CREATE TRIGGER calendar_app_invitation AFTER INSERT ON calendar.events FOR EACH ROW EXECUTE FUNCTION calendar.create_event_invitation();

CREATE OR REPLACE FUNCTION calendar_link.enqueue_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE member text;
BEGIN
 FOR member IN SELECT user_id FROM identity.memberships WHERE group_id::text=NEW.family_id LOOP
  PERFORM calendar_link.enqueue_member_event(NEW.family_id,NEW.id,member);
 END LOOP;
 RETURN NEW;
END $$;

CREATE FUNCTION calendar.guard_event_invitation_decision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF OLD.state<>'pending' OR NEW.state NOT IN ('accepted','declined') OR NEW.version<>OLD.version+1
  OR NEW.decided_at IS NULL OR OLD.expires_at<=clock_timestamp() OR NOT calendar_link.invitation_members_current(OLD.family_id,OLD.event_id) THEN
  RAISE EXCEPTION 'event invitation changed' USING ERRCODE='23514',CONSTRAINT='event_invitation_decision';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION calendar.guard_event_invitation_decision() FROM PUBLIC;
CREATE TRIGGER event_invitation_guard BEFORE UPDATE ON calendar.event_invitations FOR EACH ROW EXECUTE FUNCTION calendar.guard_event_invitation_decision();
CREATE FUNCTION calendar.deliver_event_invitation_decision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE calendar_link.jobs SET state='skipped',last_code='invitation_decided' WHERE family_id=NEW.family_id AND event_id=NEW.event_id AND kind='invite' AND state IN ('pending','leased');
 IF NEW.state='accepted' THEN PERFORM calendar_link.enqueue_member_event(NEW.family_id,NEW.event_id,NEW.recipient_id); END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION calendar.deliver_event_invitation_decision() FROM PUBLIC;
CREATE TRIGGER event_invitation_delivery AFTER UPDATE ON calendar.event_invitations FOR EACH ROW EXECUTE FUNCTION calendar.deliver_event_invitation_decision();

CREATE FUNCTION calendar_link.connect_accepted_invitations() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE i record;
BEGIN
 IF NEW.state='connected' AND OLD.state<>'connected' THEN
  FOR i IN SELECT family_id,event_id FROM calendar.event_invitations WHERE family_id=NEW.group_id::text AND recipient_id=NEW.user_id AND recipient_membership_id=NEW.membership_id AND state='accepted' AND expires_at>clock_timestamp() ORDER BY created_at DESC LIMIT 50 LOOP
   PERFORM calendar_link.enqueue_member_event(i.family_id,i.event_id,NEW.user_id);
  END LOOP;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION calendar_link.connect_accepted_invitations() FROM PUBLIC;
CREATE TRIGGER calendar_accepted_invitations AFTER UPDATE OF state ON calendar_link.connections FOR EACH ROW EXECUTE FUNCTION calendar_link.connect_accepted_invitations();

CREATE OR REPLACE FUNCTION calendar_link.work_projection(work_id bigint, work_attempt integer) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('groupId',c.group_id,'connection',c.id,'kind',j.kind,'target',j.target,'token',encode(c.token,'base64'),
  'deviceToken',encode(d.token,'base64'),'deviceScope',c.user_id,'includeTitle',c.include_title,'quietStart',coalesce(to_char(c.quiet_start,'HH24:MI'),''),
  'quietEnd',coalesce(to_char(c.quiet_end,'HH24:MI'),''),'expiresAt',j.expires_at,
  'eventId',e.id,'date',e.starts_on,'endDate',e.ends_on,'time',coalesce(to_char(e.local_time,'HH24:MI'),''),
  'timezone',e.timezone,'duration',coalesce(e.duration_minutes,0),'inviteEmail',CASE WHEN e.invite_parents AND e.invitation_mode='calendar' THEN e.invited_parent_email ELSE '' END,'title',CASE WHEN c.include_title THEN e.title ELSE '' END)
 FROM calendar_link.jobs j
 JOIN calendar_link.connections c ON c.id=j.connection_id
 JOIN identity.memberships m ON m.group_id=c.group_id AND m.user_id=c.user_id AND m.instance_id=c.membership_id AND m.instance_id=j.membership_id
 JOIN identity.groups g ON g.id=c.group_id AND g.kind<>'family_setup'
 JOIN calendar.events e ON e.family_id=j.family_id AND e.id=j.event_id AND e.family_id=c.group_id::text
 LEFT JOIN calendar_link.devices d ON d.installation_id::text=j.target AND d.user_id=c.user_id AND d.active AND d.expires_at>clock_timestamp()
 WHERE j.id=work_id AND j.attempts=work_attempt AND j.state='leased'
 AND ((e.invitation_mode='app' AND calendar_link.invitation_members_current(e.family_id,e.id) AND (
 (c.user_id=e.actor AND j.kind IN ('export','push')) OR EXISTS(SELECT 1 FROM calendar.event_invitations ai WHERE ai.family_id=e.family_id AND ai.event_id=e.id AND ai.recipient_id=c.user_id AND ((ai.state='accepted' AND j.kind IN ('export','push')) OR (ai.state='pending' AND j.kind='invite' AND ai.expires_at>clock_timestamp())))))
 OR (e.invitation_mode='calendar' AND (j.kind='push' OR NOT coalesce(e.invite_parents,false) OR (c.user_id=e.actor AND c.membership_id=e.creator_membership_id AND (SELECT count(*) FROM identity.memberships gm WHERE gm.group_id=c.group_id)=2 AND EXISTS(
 SELECT 1 FROM identity.memberships im JOIN identity.users iu ON iu.id=im.user_id WHERE im.group_id=c.group_id AND im.user_id=e.invited_parent_id AND im.instance_id=e.invited_membership_id AND iu.email=e.invited_parent_email
)))))
 AND ((j.kind='export'  AND c.state='connected' AND c.token IS NOT NULL)
 OR (j.kind IN ('push','invite') AND (j.kind='invite' OR c.reminder_minutes>=0) AND d.token IS NOT NULL AND j.expires_at>clock_timestamp()))
$$;

CREATE OR REPLACE FUNCTION calendar_link.revoke_work_target(work_id bigint,work_attempt integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE calendar_link.connections c SET state='reconnect_required',token=NULL,updated_at=clock_timestamp()
 FROM calendar_link.jobs j WHERE j.id=work_id AND j.attempts=work_attempt AND j.state='leased' AND j.kind='export' AND j.connection_id=c.id AND j.membership_id=c.membership_id;
 UPDATE calendar_link.devices d SET active=false,token=NULL FROM calendar_link.jobs j
 WHERE j.id=work_id AND j.attempts=work_attempt AND (j.state='leased' OR (j.state='attention' AND j.last_code='push_unknown')) AND j.kind IN ('push','invite') AND d.installation_id::text=j.target AND EXISTS(SELECT 1 FROM calendar_link.connections c WHERE c.id=j.connection_id AND c.user_id=d.user_id AND c.membership_id=j.membership_id);
END $$;
