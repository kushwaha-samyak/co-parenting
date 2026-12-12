ALTER TABLE identity.users ADD COLUMN preferred_name text
 CHECK (preferred_name IS NULL OR (preferred_name=btrim(preferred_name) AND char_length(preferred_name) BETWEEN 1 AND 120 AND preferred_name !~ '[[:cntrl:]]'));
GRANT UPDATE(preferred_name) ON identity.users TO co_parenting_app;
