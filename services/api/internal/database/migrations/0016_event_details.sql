ALTER TABLE calendar.events ADD COLUMN travel_checklist text[] CHECK(
 travel_checklist IS NULL OR (
  kind='Travel' AND cardinality(travel_checklist)<=8
  AND travel_checklist <@ ARRAY['dates_shared','transport_booked','contact_shared','health_ready','passport_valid','entry_checked','insurance_arranged','consent_checked']
  AND (travel_scope='overseas' OR NOT travel_checklist && ARRAY['passport_valid','entry_checked','insurance_arranged','consent_checked'])
 )
);
ALTER TABLE calendar.events ADD COLUMN itinerary jsonb CHECK(
 itinerary IS NULL OR CASE WHEN kind='Travel' AND jsonb_typeof(itinerary)='array' THEN jsonb_array_length(itinerary) BETWEEN 1 AND 12 ELSE false END
);
CREATE TABLE calendar.event_attachments (
 family_id text NOT NULL,
 event_id text NOT NULL,
 file_id uuid NOT NULL REFERENCES storage.files(id) ON DELETE RESTRICT,
 attached_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(family_id,event_id,file_id),
 FOREIGN KEY(family_id,event_id) REFERENCES calendar.events(family_id,id) ON DELETE RESTRICT
);
CREATE INDEX event_attachments_file ON calendar.event_attachments(file_id);
GRANT SELECT,INSERT ON calendar.event_attachments TO co_parenting_app;
ALTER TABLE storage.files DROP CONSTRAINT files_content_type_check;
ALTER TABLE storage.files ADD CONSTRAINT files_content_type_check CHECK(content_type IN (
 'application/pdf','image/jpeg','image/png','text/plain',
 'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
 'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
));
