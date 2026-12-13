ALTER TABLE identity.groups ADD COLUMN kind text NOT NULL DEFAULT 'workspace' CHECK (kind IN ('workspace','family_setup'));

CREATE FUNCTION identity.limit_family_setup_members() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 PERFORM 1 FROM identity.groups WHERE id=NEW.group_id AND kind='family_setup' FOR UPDATE;
 IF FOUND AND NOT EXISTS(SELECT 1 FROM identity.memberships WHERE group_id=NEW.group_id AND user_id=NEW.user_id)
 AND (SELECT count(*) FROM identity.memberships WHERE group_id=NEW.group_id)>=2 THEN
  RAISE EXCEPTION USING ERRCODE='P7501', MESSAGE='family_setup_full';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION identity.limit_family_setup_members() FROM PUBLIC;
CREATE TRIGGER family_setup_member_limit BEFORE INSERT ON identity.memberships FOR EACH ROW EXECUTE FUNCTION identity.limit_family_setup_members();

CREATE FUNCTION identity.protect_family_setup_members() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 PERFORM 1 FROM identity.groups WHERE id=OLD.group_id AND kind='family_setup' FOR UPDATE;
 IF FOUND THEN RAISE EXCEPTION USING ERRCODE='P7502', MESSAGE='family_authority_review_required'; END IF;
 RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION identity.protect_family_setup_members() FROM PUBLIC;
CREATE TRIGGER family_setup_member_protection BEFORE DELETE ON identity.memberships FOR EACH ROW EXECUTE FUNCTION identity.protect_family_setup_members();
