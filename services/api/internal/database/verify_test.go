//go:build integration

package database

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"testing"
)

func TestSchemaVerificationProvesLedgerTablesAndLeastPrivilege(t *testing.T) {
	for _, damage := range []string{"invitation-guard-disabled", "invitation-delivery-disabled", "invitation-version-grant", "extra-ledger-entry", "calendar-app-queue-insert", "calendar-trigger-disabled", "calendar-worker-token-read", "authority-missing-insert", "authority-role-update", "authority-validation-disabled", "authority-worker-child-read", "family-kind-update", "family-limit-disabled", "family-removal-disabled", "profile-missing-name-update", "profile-id-update", "missing-table", "excess-privilege", "changed-checksum", "missing-insert", "photo-owner-update", "photo-missing-insert", "file-audit-update", "file-owner-update", "missing-file-grants"} {
		t.Run(damage, func(t *testing.T) {
			pool := testdb.New(t)
			conn, err := pool.Acquire(t.Context())
			if err != nil {
				t.Fatal(err)
			}
			defer conn.Release()
			if err := Migrate(t.Context(), conn.Conn()); err != nil {
				t.Fatal(err)
			}
			report, err := Verify(t.Context(), conn.Conn())
			if err != nil || report.Database != pool.Config().ConnConfig.Database || len(report.Migrations) != 16 || len(report.Schemas) != 12 || !report.RuntimePermissionsVerified {
				t.Fatalf("%+v %v", report, err)
			}
			sql := `DROP TABLE calendar.commands`
			if damage == "invitation-guard-disabled" {
				sql = `ALTER TABLE calendar.event_invitations DISABLE TRIGGER event_invitation_guard`
			}
			if damage == "invitation-delivery-disabled" {
				sql = `ALTER TABLE calendar.event_invitations DISABLE TRIGGER event_invitation_delivery`
			}
			if damage == "invitation-version-grant" {
				sql = `REVOKE UPDATE(version) ON calendar.event_invitations FROM co_parenting_app`
			}
			if damage == "extra-ledger-entry" {
				sql = `INSERT INTO migration.schema_versions(name,checksum) VALUES('9999_foreign.sql','not-canonical')`
			}
			if damage == "calendar-app-queue-insert" {
				sql = `GRANT INSERT ON calendar_link.jobs TO co_parenting_app`
			}
			if damage == "calendar-trigger-disabled" {
				sql = `ALTER TABLE calendar.events DISABLE TRIGGER calendar_external_effects`
			}

			if damage == "calendar-worker-token-read" {
				sql = `GRANT SELECT ON calendar_link.connections TO co_parenting_worker`
			}
			if damage == "authority-missing-insert" {
				sql = `REVOKE INSERT ON authority.decisions FROM co_parenting_app`
			}
			if damage == "authority-role-update" {
				sql = `GRANT UPDATE ON authority.reviewer_bindings TO co_parenting_app`
			}
			if damage == "authority-validation-disabled" {
				sql = `ALTER TABLE authority.decisions DISABLE TRIGGER validate_decision`
			}
			if damage == "authority-worker-child-read" {
				sql = `GRANT SELECT ON family.child_profiles TO co_parenting_worker`
			}
			if damage == "family-kind-update" {
				sql = `GRANT UPDATE(kind) ON identity.groups TO co_parenting_app`
			}
			if damage == "family-limit-disabled" {
				sql = `ALTER TABLE identity.memberships DISABLE TRIGGER family_setup_member_limit`
			}
			if damage == "family-removal-disabled" {
				sql = `ALTER TABLE identity.memberships DISABLE TRIGGER family_setup_member_protection`
			}
			if damage == "profile-missing-name-update" {
				sql = `REVOKE UPDATE(preferred_name) ON identity.users FROM co_parenting_app`
			}
			if damage == "profile-id-update" {
				sql = `GRANT UPDATE(id) ON identity.users TO co_parenting_app`
			}
			if damage == "file-audit-update" {
				sql = `GRANT UPDATE ON storage.file_commands TO co_parenting_app`
			}
			if damage == "file-owner-update" {
				sql = `GRANT UPDATE(owner_id) ON storage.files TO co_parenting_app`
			}
			if damage == "missing-file-grants" {
				sql = `DROP TABLE storage.file_share_members`
			}

			if damage == "photo-owner-update" {
				sql = `GRANT UPDATE(user_id) ON identity.profile_photos TO co_parenting_app`
			}
			if damage == "photo-missing-insert" {
				sql = `REVOKE INSERT ON identity.profile_photos FROM co_parenting_app`
			}
			if damage == "missing-insert" {
				sql = `REVOKE INSERT ON calendar.events FROM co_parenting_app`
			}
			if damage == "excess-privilege" {
				sql = `GRANT UPDATE ON calendar.events TO co_parenting_app`
			}
			if damage == "changed-checksum" {
				sql = `UPDATE migration.schema_versions SET checksum='changed'`
			}
			if _, err := conn.Exec(t.Context(), sql); err != nil {
				t.Fatal(err)
			}
			if _, err := Verify(t.Context(), conn.Conn()); err == nil {
				t.Fatal("accepted", damage)
			}
		})
	}
}

func TestCanonicalVerificationIncludesAppliedCalendarConnectionSchema(t *testing.T) {
	pool := testdb.New(t)
	conn, err := pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	if err := Migrate(t.Context(), conn.Conn()); err != nil {
		t.Fatal(err)
	}
	report, err := Verify(t.Context(), conn.Conn())
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := report.Migrations["0014_calendar_connections.sql"]; !ok {
		t.Fatal("already-applied calendar migration absent from canonical verification")
	}
	for _, table := range []string{"calendar_link.connections", "calendar_link.devices", "calendar_link.jobs"} {
		found := false
		for _, actual := range report.Tables {
			if actual == table {
				found = true
			}
		}
		if !found {
			t.Fatalf("canonical verification omits %s", table)
		}
	}
}
