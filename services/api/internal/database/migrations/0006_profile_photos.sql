CREATE TABLE identity.profile_photos (
 user_id text PRIMARY KEY REFERENCES identity.users(id) ON DELETE RESTRICT,
 source text NOT NULL CHECK(source IN ('google','upload','none')),
 image_data bytea,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((source='upload' AND image_data IS NOT NULL AND octet_length(image_data) BETWEEN 1 AND 524288) OR (source<>'upload' AND image_data IS NULL))
);
GRANT SELECT,INSERT ON identity.profile_photos TO co_parenting_app;
GRANT UPDATE(source,image_data,updated_at) ON identity.profile_photos TO co_parenting_app;
