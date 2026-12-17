package database

import (
	"context"
	"crypto/sha256"
	"fmt"
	"github.com/jackc/pgx/v5"
	"slices"
)

// Report is schema metadata only; it never includes credentials or application records.
type Report struct {
	Database                   string            `json:"database"`
	Role                       string            `json:"role"`
	Schemas                    []string          `json:"schemas"`
	Tables                     []string          `json:"tables"`
	Migrations                 map[string]string `json:"migrations"`
	RuntimePermissionsVerified bool              `json:"runtimePermissionsVerified"`
}

// Verify proves the canonical migration ledger, required tables and runtime grants.
// It is read-only and runs through the migration role, not the application role.
func Verify(ctx context.Context, conn *pgx.Conn) (Report, error) {
	report := Report{Schemas: []string{"calendar_link", "authority", "governance", "activity", "reliability", "calendar", "communication", "family", "identity", "migration", "parenting", "storage"}, Tables: []string{"calendar.event_invitations", "calendar.event_attachments", "calendar_link.connections", "calendar_link.devices", "calendar_link.jobs", "authority.reviewer_bindings", "authority.reviewer_binding_events", "authority.cases", "authority.proposals", "authority.decisions", "authority.child_access", "authority.commands", "family.child_slots", "family.child_profiles", "governance.countries", "governance.australian_subdivisions", "governance.residences", "governance.care_declarations", "governance.commands", "reliability.outbox", "reliability.invitation_emails", "activity.events", "family.households", "family.document_commands", "communication.messages", "parenting.documents", "identity.users", "identity.profile_photos", "identity.groups", "identity.memberships", "identity.invitations", "identity.membership_events", "storage.files", "storage.file_shares", "storage.file_share_members", "storage.file_commands", "calendar.events", "calendar.swaps", "calendar.commands", "migration.schema_versions"}, Migrations: map[string]string{}}
	if err := conn.QueryRow(ctx, `SELECT current_database(),current_user`).Scan(&report.Database, &report.Role); err != nil {
		return report, fmt.Errorf("read database identity")
	}
	rows, err := conn.Query(ctx, `SELECT name,checksum FROM migration.schema_versions ORDER BY name`)
	if err != nil {
		return report, fmt.Errorf("read migration ledger")
	}
	ledger, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) ([2]string, error) {
		var item [2]string
		err := row.Scan(&item[0], &item[1])
		return item, err
	})
	if err != nil {
		return report, err
	}
	files, err := migrations.ReadDir("migrations")
	if err != nil {
		return report, err
	}
	if len(ledger) != len(files) {
		return report, fmt.Errorf("migration ledger count mismatch")
	}
	for _, file := range files {
		content, err := migrations.ReadFile("migrations/" + file.Name())
		if err != nil {
			return report, err
		}
		sum := fmt.Sprintf("%x", sha256.Sum256(content))
		if !slices.Contains(ledger, [2]string{file.Name(), sum}) {
			return report, fmt.Errorf("canonical migration checksum mismatch: %s", file.Name())
		}
		report.Migrations[file.Name()] = sum
	}
	for _, table := range report.Tables {
		var exists bool
		if err := conn.QueryRow(ctx, `SELECT to_regclass($1) IS NOT NULL`, table).Scan(&exists); err != nil || !exists {
			return report, fmt.Errorf("required table missing: %s", table)
		}
	}
	var constraints bool
	if err := conn.QueryRow(ctx, `SELECT
 (SELECT count(*) FROM pg_constraint WHERE conrelid='calendar.events'::regclass AND contype='p')=1 AND
 (SELECT count(*) FROM pg_constraint WHERE conrelid='calendar.swaps'::regclass AND contype='f')=7 AND
 (SELECT count(*) FROM pg_constraint WHERE conrelid='calendar.swaps'::regclass AND contype='c')>=9 AND
 (SELECT count(*) FROM pg_constraint WHERE conrelid='calendar.commands'::regclass AND contype='p')=1`).Scan(&constraints); err != nil || !constraints {
		return report, fmt.Errorf("calendar constraints not verified")
	}
	var permissions bool
	if err := conn.QueryRow(ctx, `SELECT
 has_table_privilege('co_parenting_app','identity.profile_photos','SELECT') AND
 has_table_privilege('co_parenting_app','identity.profile_photos','INSERT') AND
 has_column_privilege('co_parenting_app','identity.profile_photos','image_data','UPDATE') AND
 NOT has_column_privilege('co_parenting_app','identity.profile_photos','user_id','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','identity.profile_photos','DELETE') AND
 has_table_privilege('co_parenting_app','calendar.event_attachments','SELECT') AND
 has_table_privilege('co_parenting_app','calendar.event_attachments','INSERT') AND
 NOT has_table_privilege('co_parenting_app','calendar.event_attachments','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','calendar.event_attachments','DELETE') AND
 has_table_privilege('co_parenting_app','calendar.event_invitations','SELECT') AND
 has_column_privilege('co_parenting_app','calendar.event_invitations','state','UPDATE') AND
 has_column_privilege('co_parenting_app','calendar.event_invitations','version','UPDATE') AND
 has_column_privilege('co_parenting_app','calendar.event_invitations','decided_at','UPDATE') AND
 (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgenabled='O' AND
 ((tgrelid='calendar.event_invitations'::regclass AND tgname IN ('event_invitation_guard','event_invitation_delivery')) OR
  (tgrelid='calendar.events'::regclass AND tgname='calendar_app_invitation') OR
  (tgrelid='calendar_link.connections'::regclass AND tgname='calendar_accepted_invitations')))=4 AND
 NOT has_column_privilege('co_parenting_app','calendar.event_invitations','recipient_id','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','calendar.event_invitations','INSERT') AND
 NOT has_table_privilege('co_parenting_app','calendar.event_invitations','DELETE') AND
 NOT has_table_privilege('co_parenting_worker','calendar.event_invitations','SELECT') AND
 has_table_privilege('co_parenting_app','calendar.events','SELECT') AND has_table_privilege('co_parenting_app','calendar.events','INSERT') AND
 NOT has_table_privilege('co_parenting_app','calendar.events','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','calendar.events','DELETE') AND
 has_column_privilege('co_parenting_app','calendar.swaps','decision_by','UPDATE') AND
 NOT has_column_privilege('co_parenting_app','calendar.swaps','requester','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','calendar.swaps','DELETE') AND
 has_table_privilege('co_parenting_app','calendar.commands','SELECT') AND has_table_privilege('co_parenting_app','calendar.commands','INSERT') AND has_table_privilege('co_parenting_app','calendar.swaps','SELECT') AND has_table_privilege('co_parenting_app','calendar.swaps','INSERT') AND
 NOT has_table_privilege('co_parenting_app','calendar.commands','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','calendar.commands','DELETE') AND
 NOT has_table_privilege('co_parenting_app','migration.schema_versions','SELECT') AND
 NOT has_schema_privilege('co_parenting_app','calendar','CREATE') AND
 NOT has_table_privilege('co_parenting_app','communication.messages','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','parenting.documents','UPDATE')`).Scan(&permissions); err != nil || !permissions {
		return report, fmt.Errorf("runtime schema privileges not verified")
	}
	var delivery bool
	if err := conn.QueryRow(ctx, `SELECT
     has_table_privilege('co_parenting_app','activity.events','SELECT') AND NOT has_table_privilege('co_parenting_app','activity.events','INSERT') AND
     NOT has_table_privilege('co_parenting_app','reliability.outbox','UPDATE') AND NOT has_table_privilege('co_parenting_app','reliability.outbox','INSERT') AND
     has_table_privilege('co_parenting_worker','reliability.outbox','SELECT') AND has_table_privilege('co_parenting_worker','activity.events','INSERT') AND
     NOT has_table_privilege('co_parenting_worker','activity.events','UPDATE') AND NOT has_column_privilege('co_parenting_worker','reliability.outbox','actor_id','UPDATE') AND
     NOT has_table_privilege('co_parenting_worker','communication.messages','SELECT') AND NOT has_schema_privilege('co_parenting_worker','reliability','CREATE') AND
     (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgname=ANY(ARRAY['message_delivery','document_delivery','applied_delivery','event_delivery','swap_delivery','membership_delivery','invitation_delivery','file_delivery']))=8`).Scan(&delivery); err != nil || !delivery {
		return report, fmt.Errorf("durable delivery grants or triggers not verified")
	}
	var filesProtected bool
	if err := conn.QueryRow(ctx, `SELECT
 has_table_privilege('co_parenting_app','storage.file_shares','SELECT') AND
 has_table_privilege('co_parenting_app','storage.file_shares','INSERT') AND
 has_table_privilege('co_parenting_app','storage.file_share_members','SELECT') AND
 has_table_privilege('co_parenting_app','storage.file_share_members','INSERT') AND
 has_table_privilege('co_parenting_app','storage.file_commands','SELECT') AND
 has_table_privilege('co_parenting_app','storage.file_commands','INSERT') AND
 NOT has_table_privilege('co_parenting_app','storage.file_commands','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','storage.file_commands','DELETE') AND
 NOT has_column_privilege('co_parenting_app','storage.files','owner_id','UPDATE') AND
 NOT has_column_privilege('co_parenting_app','identity.memberships','instance_id','UPDATE') AND
 has_column_privilege('co_parenting_app','identity.invitations','revoked_at','UPDATE')`).Scan(&filesProtected); err != nil || !filesProtected {
		return report, fmt.Errorf("file ownership, sharing or audit grants not verified")
	}
	var emailProtected bool
	if err := conn.QueryRow(ctx, `SELECT
 has_column_privilege('co_parenting_app','identity.users','display_name','UPDATE') AND
 has_column_privilege('co_parenting_app','reliability.invitation_emails','state','SELECT') AND
 NOT has_table_privilege('co_parenting_app','reliability.invitation_emails','INSERT') AND
 NOT has_table_privilege('co_parenting_app','reliability.invitation_emails','UPDATE') AND
 has_column_privilege('co_parenting_worker','reliability.invitation_emails','state','UPDATE') AND
 NOT has_column_privilege('co_parenting_worker','reliability.invitation_emails','from_address','UPDATE') AND
 NOT has_table_privilege('co_parenting_worker','reliability.invitation_emails','DELETE') AND
 NOT has_column_privilege('co_parenting_worker','identity.invitations','email','UPDATE') AND
 NOT has_table_privilege('co_parenting_worker','identity.users','SELECT') AND
 EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='invitation_email_queue' AND NOT tgisinternal)`).Scan(&emailProtected); err != nil || !emailProtected {
		return report, fmt.Errorf("directory or invitation email grants not verified")
	}
	var profileProtected bool
	if err := conn.QueryRow(ctx, `SELECT has_column_privilege('co_parenting_app','identity.users','preferred_name','UPDATE') AND NOT has_column_privilege('co_parenting_app','identity.users','id','UPDATE')`).Scan(&profileProtected); err != nil || !profileProtected {
		return report, fmt.Errorf("profile name or immutable user identifier grants not verified")
	}
	var governanceProtected bool
	if err := conn.QueryRow(ctx, `SELECT
  has_table_privilege('co_parenting_app','governance.countries','SELECT') AND
  NOT has_table_privilege('co_parenting_app','governance.countries','INSERT') AND
  NOT has_table_privilege('co_parenting_app','governance.australian_subdivisions','UPDATE') AND
  has_table_privilege('co_parenting_app','governance.residences','INSERT') AND
  has_column_privilege('co_parenting_app','governance.residences','country_code','UPDATE') AND
  NOT has_column_privilege('co_parenting_app','governance.residences','user_id','UPDATE') AND
  NOT has_table_privilege('co_parenting_app','governance.residences','DELETE') AND
  has_table_privilege('co_parenting_app','governance.care_declarations','INSERT') AND
  has_column_privilege('co_parenting_app','governance.care_declarations','revision','UPDATE') AND
  NOT has_column_privilege('co_parenting_app','governance.care_declarations','membership_id','UPDATE') AND
  NOT has_table_privilege('co_parenting_app','governance.care_declarations','DELETE') AND
  has_table_privilege('co_parenting_app','governance.commands','SELECT') AND
  has_table_privilege('co_parenting_app','governance.commands','INSERT') AND
  NOT has_table_privilege('co_parenting_app','governance.commands','UPDATE') AND
  NOT has_table_privilege('co_parenting_app','governance.commands','DELETE') AND
  NOT has_schema_privilege('co_parenting_app','governance','CREATE') AND
  NOT has_schema_privilege('co_parenting_worker','governance','USAGE') AND
  NOT has_table_privilege('co_parenting_worker','governance.residences','SELECT') AND
  (SELECT count(*) FROM pg_constraint WHERE conrelid='governance.residences'::regclass AND contype='f')=2 AND
  (SELECT count(*) FROM pg_constraint WHERE conrelid='governance.care_declarations'::regclass AND contype='f')=3 AND
  (SELECT count(*) FROM pg_constraint WHERE conrelid='governance.care_declarations'::regclass AND contype='p')=1 AND
  (SELECT count(*) FROM governance.countries)=249 AND
  (SELECT count(*) FROM governance.australian_subdivisions)=8 AND
  (SELECT count(*) FROM pg_constraint WHERE conrelid='governance.commands'::regclass AND contype='c')>=4
 `).Scan(&governanceProtected); err != nil || !governanceProtected {
		return report, fmt.Errorf("governance constraints or runtime grants not verified")
	}
	var familyProtected bool
	if err := conn.QueryRow(ctx, `SELECT
 NOT has_column_privilege('co_parenting_app','identity.groups','kind','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','identity.groups','DELETE') AND
 NOT has_function_privilege('co_parenting_app','identity.limit_family_setup_members()','EXECUTE') AND
 NOT has_function_privilege('co_parenting_app','identity.protect_family_setup_members()','EXECUTE') AND
 (SELECT count(*) FROM pg_trigger WHERE tgrelid='identity.memberships'::regclass AND NOT tgisinternal AND tgenabled='O' AND ((tgname='family_setup_member_limit' AND tgfoid='identity.limit_family_setup_members()'::regprocedure) OR (tgname='family_setup_member_protection' AND tgfoid='identity.protect_family_setup_members()'::regprocedure)))=2 AND
 EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid='identity.groups'::regclass AND attname='kind' AND attnotnull AND atttypid='text'::regtype)`).Scan(&familyProtected); err != nil || !familyProtected {
		return report, fmt.Errorf("restricted family setup protections not verified")
	}
	var authorityProtected bool
	if err := conn.QueryRow(ctx, `SELECT
 has_column_privilege('co_parenting_app','authority.reviewer_bindings','active','SELECT') AND
 has_table_privilege('co_parenting_app','authority.cases','SELECT') AND has_table_privilege('co_parenting_app','authority.cases','INSERT') AND
 has_table_privilege('co_parenting_app','authority.decisions','INSERT') AND
 has_table_privilege('co_parenting_app','family.child_profiles','INSERT') AND
 has_column_privilege('co_parenting_app','family.child_profiles','preferred_name','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','authority.reviewer_bindings','INSERT') AND
 NOT has_table_privilege('co_parenting_app','authority.reviewer_bindings','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','authority.reviewer_bindings','DELETE') AND
 NOT has_column_privilege('co_parenting_app','authority.reviewer_bindings','appointment_reference','SELECT') AND
 NOT has_table_privilege('co_parenting_app','authority.reviewer_binding_events','SELECT') AND
 NOT has_table_privilege('co_parenting_app','authority.reviewer_binding_events','INSERT') AND
 NOT has_table_privilege('co_parenting_app','authority.decisions','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','authority.proposals','UPDATE') AND
 NOT has_column_privilege('co_parenting_app','authority.cases','policy_hash','UPDATE') AND
 NOT has_column_privilege('co_parenting_app','authority.cases','expires_at','UPDATE') AND
 NOT has_column_privilege('co_parenting_app','authority.cases','member_a','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','authority.commands','UPDATE') AND
 NOT has_table_privilege('co_parenting_app','authority.commands','DELETE') AND
 NOT has_schema_privilege('co_parenting_app','authority','CREATE') AND
 NOT has_schema_privilege('co_parenting_worker','authority','USAGE') AND
 NOT has_table_privilege('co_parenting_worker','family.child_profiles','SELECT') AND
 NOT has_function_privilege('co_parenting_app','reliability.advance_review_deadline(bigint)','EXECUTE') AND
 has_function_privilege('co_parenting_worker','reliability.advance_review_deadline(bigint)','EXECUTE') AND
 (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgenabled='O' AND (
 (tgname='validate_review' AND tgrelid='authority.cases'::regclass AND tgfoid='authority.validate_review_write()'::regprocedure) OR
 (tgname='validate_proposal' AND tgrelid='authority.proposals'::regclass AND tgfoid='authority.validate_review_write()'::regprocedure) OR
 (tgname='validate_decision' AND tgrelid='authority.decisions'::regclass AND tgfoid='authority.validate_review_write()'::regprocedure) OR
 (tgname='validate_access' AND tgrelid='authority.child_access'::regclass AND tgfoid='authority.validate_review_write()'::regprocedure) OR
 (tgname='review_delivery' AND tgrelid='authority.cases'::regclass AND tgfoid='authority.capture_review_change()'::regprocedure)))=5 AND
 (SELECT prosecdef AND proconfig=ARRAY['search_path=pg_catalog'] FROM pg_proc WHERE oid='reliability.advance_review_deadline(bigint)'::regprocedure)

 `).Scan(&authorityProtected); err != nil || !authorityProtected {
		return report, fmt.Errorf("authority protections not verified")
	}
	var calendarProtected bool
	if err := conn.QueryRow(ctx, `SELECT
 has_function_privilege('co_parenting_worker','calendar_link.work_projection(bigint,integer)','EXECUTE') AND
 NOT has_function_privilege('co_parenting_app','calendar_link.work_projection(bigint,integer)','EXECUTE') AND
 NOT has_table_privilege('co_parenting_worker','calendar.events','SELECT') AND
 NOT has_table_privilege('co_parenting_worker','calendar_link.connections','SELECT') AND
 NOT has_table_privilege('co_parenting_worker','calendar_link.devices','SELECT') AND
 NOT has_table_privilege('co_parenting_app','calendar_link.jobs','INSERT') AND
 NOT has_schema_privilege('co_parenting_app','calendar_link','CREATE') AND
 NOT has_schema_privilege('co_parenting_worker','calendar_link','CREATE') AND
 (SELECT prosecdef AND proconfig=ARRAY['search_path=pg_catalog'] FROM pg_proc WHERE oid='calendar_link.work_projection(bigint,integer)'::regprocedure) AND
 (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgenabled='O' AND tgname IN ('calendar_external_effects','calendar_invitation_review'))=2`).Scan(&calendarProtected); err != nil || !calendarProtected {
		return report, fmt.Errorf("calendar projection privileges not verified")
	}
	report.RuntimePermissionsVerified = true
	return report, nil
}
