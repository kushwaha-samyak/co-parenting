CREATE SCHEMA authority;
REVOKE ALL ON SCHEMA authority FROM PUBLIC;
CREATE TABLE authority.reviewer_bindings (
 user_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 role text NOT NULL CHECK(role IN ('reviewer','approver')),
 active boolean NOT NULL DEFAULT true,
 appointment_reference text NOT NULL CHECK(appointment_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{2,79}$'),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,role)
);
CREATE TABLE authority.reviewer_binding_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 user_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 role text NOT NULL CHECK(role IN ('reviewer','approver')),
 active boolean NOT NULL,
 appointment_reference text NOT NULL CHECK(appointment_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{2,79}$'),
 operator_reference text NOT NULL CHECK(length(operator_reference) BETWEEN 1 AND 256),
 revision integer NOT NULL CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE family.child_slots (
 id uuid PRIMARY KEY,
 family_id uuid NOT NULL REFERENCES identity.groups(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,family_id)
);
CREATE INDEX child_slots_family ON family.child_slots(family_id,id);
CREATE TABLE authority.cases (
 id uuid PRIMARY KEY,
 public_reference text NOT NULL UNIQUE CHECK(public_reference ~ '^R-[A-F0-9]{16}$'),
 child_id uuid NOT NULL,
 family_id uuid NOT NULL,
 requested_by text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 parent_a text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 parent_b text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 member_a uuid NOT NULL,
 member_b uuid NOT NULL,
 consent_a_at timestamptz,
 consent_b_at timestamptz,
 policy_version text NOT NULL CHECK(length(policy_version) BETWEEN 1 AND 100),
 policy_hash text NOT NULL CHECK(policy_hash ~ '^[a-f0-9]{64}$'),
 status text NOT NULL CHECK(status IN ('waiting_for_parent','queued','under_review','proposed','approved','denied','cancelled','expired')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 assigned_reviewer text REFERENCES identity.users(id) ON DELETE RESTRICT,
 assigned_approver text REFERENCES identity.users(id) ON DELETE RESTRICT,
 current_proposal_id uuid,
 decision_id uuid,
 appeal_of uuid UNIQUE REFERENCES authority.cases(id) ON DELETE RESTRICT,
 appeal_reason text CHECK(appeal_reason IN ('scope_disputed','process_error','new_information','safety_concern')),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 retention_review_due_at timestamptz NOT NULL,
 CHECK(expires_at=created_at+interval '48 hours'),
 FOREIGN KEY(child_id,family_id) REFERENCES family.child_slots(id,family_id) ON DELETE RESTRICT,
 CHECK(parent_a<>parent_b AND requested_by IN (parent_a,parent_b)),
 CHECK((requested_by=parent_a AND consent_a_at IS NOT NULL) OR (requested_by=parent_b AND consent_b_at IS NOT NULL)),
 CHECK(status IN ('waiting_for_parent','cancelled','expired') OR (consent_a_at IS NOT NULL AND consent_b_at IS NOT NULL)),
 CHECK(assigned_reviewer IS NULL OR assigned_reviewer NOT IN (parent_a,parent_b)),
 CHECK(assigned_approver IS NULL OR (assigned_approver NOT IN (parent_a,parent_b) AND assigned_approver<>assigned_reviewer)),
 CHECK((appeal_of IS NULL)=(appeal_reason IS NULL)),
 UNIQUE(id,child_id)
);
CREATE INDEX cases_family ON authority.cases(family_id,id DESC);
CREATE INDEX cases_parent_a ON authority.cases(parent_a,id DESC);
CREATE INDEX cases_parent_b ON authority.cases(parent_b,id DESC);
CREATE INDEX cases_staff_queue ON authority.cases(status,id DESC);
CREATE INDEX cases_reviewer ON authority.cases(assigned_reviewer,id DESC);
CREATE INDEX cases_approver ON authority.cases(assigned_approver,id DESC);
CREATE UNIQUE INDEX cases_one_open_child ON authority.cases(child_id) WHERE status IN ('waiting_for_parent','queued','under_review','proposed');
CREATE TABLE authority.proposals (
 id uuid PRIMARY KEY,
 review_id uuid NOT NULL REFERENCES authority.cases(id) ON DELETE RESTRICT,
 reviewer_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 decision text NOT NULL CHECK(decision IN ('approve_access','deny_access','uphold')),
 reason text NOT NULL CHECK(reason IN ('scope_confirmed','evidence_incomplete','unsupported_scope','contact_restricted','not_authorised','uphold')),
 expires_at timestamptz,
 verification_reference text NOT NULL CHECK(verification_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{2,79}$'),
 checks_passed boolean NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((decision='approve_access')=(expires_at IS NOT NULL)),
 CHECK(decision<>'approve_access' OR checks_passed),
 UNIQUE(id,review_id)
);
CREATE INDEX proposals_review ON authority.proposals(review_id);
CREATE TABLE authority.decisions (
 id uuid PRIMARY KEY,
 review_id uuid NOT NULL UNIQUE REFERENCES authority.cases(id) ON DELETE RESTRICT,
 proposal_id uuid NOT NULL,
 approver_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(proposal_id,review_id) REFERENCES authority.proposals(id,review_id) ON DELETE RESTRICT,
 UNIQUE(id,review_id)
);
ALTER TABLE authority.cases ADD FOREIGN KEY(current_proposal_id,id) REFERENCES authority.proposals(id,review_id) ON DELETE RESTRICT;
ALTER TABLE authority.cases ADD FOREIGN KEY(decision_id,id) REFERENCES authority.decisions(id,review_id) ON DELETE RESTRICT;
CREATE TABLE authority.child_access (
 child_id uuid PRIMARY KEY REFERENCES family.child_slots(id) ON DELETE RESTRICT,
 decision_id uuid NOT NULL REFERENCES authority.decisions(id) ON DELETE RESTRICT,
 revision integer NOT NULL CHECK(revision>0),
 enabled boolean NOT NULL,
 expires_at timestamptz,
 CHECK((enabled AND expires_at IS NOT NULL) OR (NOT enabled AND expires_at IS NULL))
);
CREATE TABLE authority.commands (
 actor_id text NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
 scope text NOT NULL CHECK(length(scope) BETWEEN 1 AND 160),
 key_hash bytea NOT NULL CHECK(octet_length(key_hash)=32),
 body_hash bytea NOT NULL CHECK(octet_length(body_hash)=32),
 receipt jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(actor_id,scope,key_hash)
);
CREATE TABLE family.child_profiles (
 child_id uuid PRIMARY KEY REFERENCES family.child_slots(id) ON DELETE RESTRICT,
 preferred_name text NOT NULL CHECK(preferred_name=btrim(preferred_name) AND char_length(preferred_name) BETWEEN 1 AND 80 AND preferred_name !~ '[[:cntrl:]]'),
 revision integer NOT NULL CHECK(revision>0),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT USAGE ON SCHEMA authority TO co_parenting_app;
GRANT SELECT(user_id,role,active) ON authority.reviewer_bindings TO co_parenting_app;
GRANT SELECT,INSERT ON authority.cases,authority.proposals,authority.decisions,authority.child_access,authority.commands,family.child_slots,family.child_profiles TO co_parenting_app;
GRANT UPDATE(consent_a_at,consent_b_at,status,revision,assigned_reviewer,assigned_approver,current_proposal_id,decision_id) ON authority.cases TO co_parenting_app;
GRANT UPDATE(decision_id,revision,enabled,expires_at) ON authority.child_access TO co_parenting_app;
GRANT UPDATE(preferred_name,revision,updated_at) ON family.child_profiles TO co_parenting_app;

-- Reference-only events reuse the existing bounded outbox, SQS and workflow worker.
ALTER TABLE reliability.outbox DROP CONSTRAINT outbox_event_type_check;
ALTER TABLE reliability.outbox ADD CHECK(event_type IN ('message.sent','document.reviewed','document.applied','calendar.event.created','calendar.swap.requested','calendar.swap.decided','group.member.joined','group.member.removed','group.invitation.created','file.ready','authority.review.changed','authority.review.deadline'));
ALTER TABLE reliability.outbox DROP CONSTRAINT outbox_entity_type_check;
ALTER TABLE reliability.outbox ADD CHECK(entity_type IN ('message','document','calendar_event','care_swap','membership','invitation','file','access_review'));
CREATE FUNCTION authority.capture_review_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_OP='INSERT' OR (NEW.revision<>OLD.revision AND NEW.status<>'expired') THEN
  INSERT INTO reliability.outbox(group_id,actor_id,event_type,entity_type,entity_id,source_version)
  VALUES(NEW.family_id,NEW.requested_by,'authority.review.changed','access_review',NEW.id::text,NEW.revision::text) ON CONFLICT DO NOTHING;
 END IF;
 IF TG_OP='INSERT' THEN
  INSERT INTO reliability.outbox(group_id,actor_id,event_type,entity_type,entity_id,source_version,available_at)
  VALUES(NEW.family_id,NEW.requested_by,'authority.review.deadline','access_review',NEW.id::text,'deadline',NEW.expires_at) ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION authority.capture_review_change() FROM PUBLIC;
CREATE TRIGGER review_delivery AFTER INSERT OR UPDATE ON authority.cases FOR EACH ROW EXECUTE FUNCTION authority.capture_review_change();
CREATE FUNCTION reliability.advance_review_deadline(event bigint) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE authority.cases c SET status='expired',revision=revision+1
 FROM reliability.outbox o WHERE o.id=event AND o.event_type='authority.review.deadline'
 AND o.entity_id=c.id::text AND o.group_id=c.family_id AND c.expires_at<=clock_timestamp()
 AND c.status IN('waiting_for_parent','queued','under_review','proposed');
END $$;
REVOKE ALL ON FUNCTION reliability.advance_review_deadline(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reliability.advance_review_deadline(bigint) TO co_parenting_worker;

CREATE FUNCTION authority.validate_review_write() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE c authority.cases; p authority.proposals; d authority.decisions;
BEGIN
 IF TG_TABLE_NAME='cases' THEN
  IF TG_OP='INSERT' THEN
   IF NEW.status<>'waiting_for_parent' OR NEW.assigned_reviewer IS NOT NULL OR NEW.assigned_approver IS NOT NULL OR NEW.current_proposal_id IS NOT NULL OR NEW.decision_id IS NOT NULL OR NEW.revision<>1 OR (NEW.consent_a_at IS NOT NULL AND NEW.consent_b_at IS NOT NULL) THEN RAISE EXCEPTION 'invalid review intake' USING ERRCODE='23514'; END IF;
  ELSE
   IF NEW.revision<>OLD.revision+1 OR OLD.status IN('approved','denied','cancelled','expired') THEN RAISE EXCEPTION 'invalid review transition' USING ERRCODE='23514'; END IF;
   IF OLD.consent_a_at IS NOT NULL AND NEW.consent_a_at IS DISTINCT FROM OLD.consent_a_at OR OLD.consent_b_at IS NOT NULL AND NEW.consent_b_at IS DISTINCT FROM OLD.consent_b_at THEN RAISE EXCEPTION 'consent is immutable' USING ERRCODE='23514'; END IF;
   IF NEW.status NOT IN('cancelled','expired') AND NEW.expires_at<=clock_timestamp() THEN RAISE EXCEPTION 'review expired' USING ERRCODE='23514'; END IF;
   IF NEW.status='queued' AND OLD.status<>'waiting_for_parent' OR NEW.status='under_review' AND OLD.status NOT IN('queued','under_review','proposed') OR NEW.status='proposed' AND OLD.status NOT IN('under_review','proposed') THEN RAISE EXCEPTION 'invalid review transition' USING ERRCODE='23514'; END IF;
   IF NEW.status IN('approved','denied') THEN
    SELECT * INTO d FROM authority.decisions WHERE id=NEW.decision_id AND review_id=NEW.id;
    IF d.id IS NULL OR OLD.status<>'proposed' THEN RAISE EXCEPTION 'missing independent decision' USING ERRCODE='23514'; END IF;
   END IF;
  END IF;
  IF NEW.status NOT IN('cancelled','expired') AND (NEW.assigned_reviewer IS NOT NULL AND NOT EXISTS(SELECT 1 FROM authority.reviewer_bindings WHERE user_id=NEW.assigned_reviewer AND role='reviewer' AND active) OR NEW.assigned_approver IS NOT NULL AND NOT EXISTS(SELECT 1 FROM authority.reviewer_bindings WHERE user_id=NEW.assigned_approver AND role='approver' AND active) ) THEN RAISE EXCEPTION 'inactive staff assignment' USING ERRCODE='23514'; END IF;
  IF NEW.appeal_of IS NOT NULL AND EXISTS(SELECT 1 FROM authority.cases prior WHERE prior.id=NEW.appeal_of AND (prior.child_id<>NEW.child_id OR prior.family_id<>NEW.family_id OR prior.status NOT IN('approved','denied') OR prior.appeal_of IS NOT NULL OR NEW.assigned_reviewer IN(prior.assigned_reviewer,prior.assigned_approver) OR NEW.assigned_approver IN(prior.assigned_reviewer,prior.assigned_approver))) THEN RAISE EXCEPTION 'appeal requires independent pair' USING ERRCODE='23514'; END IF;
 ELSIF TG_TABLE_NAME='proposals' THEN
  SELECT * INTO c FROM authority.cases WHERE id=NEW.review_id;
  IF c.status<>'under_review' OR c.assigned_reviewer IS DISTINCT FROM NEW.reviewer_id OR c.consent_a_at IS NULL OR c.consent_b_at IS NULL OR c.expires_at<=clock_timestamp() OR NOT EXISTS(SELECT 1 FROM authority.reviewer_bindings WHERE user_id=NEW.reviewer_id AND role='reviewer' AND active) OR NEW.decision='uphold' AND c.appeal_of IS NULL OR NEW.decision='approve_access' AND (NEW.expires_at<=clock_timestamp() OR NEW.expires_at>clock_timestamp()+interval '90 days') THEN RAISE EXCEPTION 'invalid review proposal' USING ERRCODE='23514'; END IF;
 ELSIF TG_TABLE_NAME='decisions' THEN
  SELECT * INTO c FROM authority.cases WHERE id=NEW.review_id;
  SELECT * INTO p FROM authority.proposals WHERE id=NEW.proposal_id;
  IF c.status<>'proposed' OR c.current_proposal_id IS DISTINCT FROM NEW.proposal_id OR p.reviewer_id IS DISTINCT FROM c.assigned_reviewer OR c.assigned_approver IS DISTINCT FROM NEW.approver_id OR p.reviewer_id=NEW.approver_id OR c.consent_a_at IS NULL OR c.consent_b_at IS NULL OR c.expires_at<=clock_timestamp() OR NOT EXISTS(SELECT 1 FROM authority.reviewer_bindings WHERE user_id=NEW.approver_id AND role='approver' AND active) OR NOT EXISTS(SELECT 1 FROM authority.reviewer_bindings WHERE user_id=p.reviewer_id AND role='reviewer' AND active) THEN RAISE EXCEPTION 'invalid independent decision' USING ERRCODE='23514'; END IF;
 ELSIF TG_TABLE_NAME='child_access' THEN
  SELECT * INTO d FROM authority.decisions WHERE id=NEW.decision_id;
  SELECT * INTO c FROM authority.cases WHERE id=d.review_id;
  SELECT * INTO p FROM authority.proposals WHERE id=d.proposal_id;
  IF c.child_id IS DISTINCT FROM NEW.child_id OR p.decision='uphold' OR NEW.enabled IS DISTINCT FROM (p.decision='approve_access') OR NEW.expires_at IS DISTINCT FROM p.expires_at OR TG_OP='INSERT' AND NEW.revision<>1 THEN RAISE EXCEPTION 'grant must match scoped decision' USING ERRCODE='23514'; END IF;
  IF TG_OP='UPDATE' AND (NEW.revision<>OLD.revision+1 OR NEW.decision_id=OLD.decision_id) THEN RAISE EXCEPTION 'invalid grant revision' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION authority.validate_review_write() FROM PUBLIC;
CREATE TRIGGER validate_review BEFORE INSERT OR UPDATE ON authority.cases FOR EACH ROW EXECUTE FUNCTION authority.validate_review_write();
CREATE TRIGGER validate_proposal BEFORE INSERT ON authority.proposals FOR EACH ROW EXECUTE FUNCTION authority.validate_review_write();
CREATE TRIGGER validate_decision BEFORE INSERT ON authority.decisions FOR EACH ROW EXECUTE FUNCTION authority.validate_review_write();
CREATE TRIGGER validate_access BEFORE INSERT OR UPDATE ON authority.child_access FOR EACH ROW EXECUTE FUNCTION authority.validate_review_write();
