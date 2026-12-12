-- Additive: existing invitations never become email jobs automatically.
ALTER TABLE identity.users ADD COLUMN display_name text NOT NULL DEFAULT '' CHECK(length(display_name)<=120);
CREATE INDEX users_name_prefix ON identity.users(lower(display_name) text_pattern_ops) WHERE display_name<>'';
GRANT UPDATE(display_name) ON identity.users TO co_parenting_app;
ALTER TABLE identity.invitations ADD COLUMN email_requested boolean NOT NULL DEFAULT false;
ALTER TABLE identity.invitations ADD COLUMN recipient_id text REFERENCES identity.users(id) ON DELETE RESTRICT;
CREATE TABLE reliability.invitation_emails (
 invitation_id uuid PRIMARY KEY REFERENCES identity.invitations(id) ON DELETE RESTRICT,
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','sending','accepted','unknown','failed','cancelled')),
 provider text NOT NULL DEFAULT '' CHECK(provider IN ('','ses','resend')),
 template_version integer NOT NULL DEFAULT 1 CHECK(template_version=1),
 from_address text NOT NULL DEFAULT 'Common Ground <noreply@tesserix.app>' CHECK(from_address='Common Ground <noreply@tesserix.app>'),
 join_url text NOT NULL DEFAULT 'https://co-parenting-dev.tesserix.app/join' CHECK(join_url='https://co-parenting-dev.tesserix.app/join'),
 started_at timestamptz,
 completed_at timestamptz,
 provider_id text NOT NULL DEFAULT '' CHECK(length(provider_id)<=256),
 error_code text NOT NULL DEFAULT '' CHECK(error_code ~ '^[a-z_]{0,64}$'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invitation_emails_due ON reliability.invitation_emails(created_at) WHERE state='queued';
CREATE FUNCTION reliability.queue_invitation_email() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.email_requested THEN
  INSERT INTO reliability.invitation_emails(invitation_id) VALUES(NEW.id);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION reliability.queue_invitation_email() FROM PUBLIC;
CREATE TRIGGER invitation_email_queue AFTER INSERT ON identity.invitations FOR EACH ROW EXECUTE FUNCTION reliability.queue_invitation_email();
GRANT USAGE ON SCHEMA reliability TO co_parenting_app;
GRANT SELECT(invitation_id,state) ON reliability.invitation_emails TO co_parenting_app;
GRANT SELECT ON reliability.invitation_emails TO co_parenting_worker;
GRANT UPDATE(state,provider,started_at,completed_at,provider_id,error_code) ON reliability.invitation_emails TO co_parenting_worker;
GRANT USAGE ON SCHEMA identity TO co_parenting_worker;
GRANT SELECT(id,group_id,invited_by,email,expires_at,accepted_by,revoked_at,recipient_id) ON identity.invitations TO co_parenting_worker;
GRANT SELECT(group_id,user_id) ON identity.memberships TO co_parenting_worker;
GRANT SELECT(id,owner_id) ON identity.groups TO co_parenting_worker;

GRANT SELECT(id,email) ON identity.users TO co_parenting_worker;
