//go:build integration

package storage

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"testing"
)

func TestOwnerControlsSharingAcrossPrivateAndSharedWorkspaces(t *testing.T) {
	admin := testdb.New(t)
	conn, err := admin.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	pool := testdb.App(t, admin)
	users := identity.New(pool)
	a, err := users.Resolve(t.Context(), "sharing-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := users.Resolve(t.Context(), "sharing-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	workspace, err := users.CreateGroup(t.Context(), a.User.Id, "Shared care", "family")
	if err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), a.User.Id, workspace.ID, b.User.Email, "invite")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), b.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	sharedA, err := users.Resolve(t.Context(), a.User.Id, a.User.Email, workspace.ID)
	if err != nil {
		t.Fatal(err)
	}
	sharedB, err := users.Resolve(t.Context(), b.User.Id, b.User.Email, workspace.ID)
	if err != nil {
		t.Fatal(err)
	}
	objects := &testObjects{object: Object{Encrypted: true, DetectedType: "text/plain", ContentType: "text/plain", Size: 4, Checksum: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="}}
	files := New(pool, objects)
	for _, pair := range [][2]identity.Principal{{a, sharedB}, {b, sharedA}} {
		owner, peer := pair[0], pair[1]
		upload, err := files.Prepare(t.Context(), owner, contract.FileInput{Name: "private.txt", ContentType: "text/plain", Size: 4, Checksum: objects.object.Checksum}, "upload")
		if err != nil {
			t.Fatal(err)
		}
		file, err := files.Complete(t.Context(), owner, upload.File.ID)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = files.Link(t.Context(), peer, file.ID); err != identity.ErrNotFound {
			t.Fatalf("private source leaked: %v", err)
		}
		group := workspace.ID
		share := contract.FileCommand{Action: "share", ExpectedRevision: file.Revision, GroupId: &group}
		result, err := files.Manage(t.Context(), owner, file.ID, share, "share")
		if err != nil {
			t.Fatal(err)
		}
		link, err := files.Link(t.Context(), peer, file.ID)
		if err != nil || link.ExpiresIn != 600 {
			t.Fatalf("shared link: %+v %v", link, err)
		}
		page, err := files.List(t.Context(), peer, "")
		if err != nil {
			t.Fatal(err)
		}
		found := false
		for _, item := range page.Files {
			if item.ID == file.ID {
				found = true
				if item.CanEdit || item.CanDelete {
					t.Fatal("default share granted writes")
				}
			}
		}
		if !found {
			t.Fatal("shared file absent")
		}
		name := "renamed.txt"
		rename := contract.FileCommand{Action: "rename", ExpectedRevision: result.Revision, Name: &name}
		if _, err = files.Manage(t.Context(), peer, file.ID, rename, "denied"); err != identity.ErrNotFound {
			t.Fatalf("read-only parent renamed: %v", err)
		}
		if _, err = files.Shares(t.Context(), peer, file.ID); err != identity.ErrNotFound {
			t.Fatalf("peer inspected grants: %v", err)
		}
		yes := true
		share.CanEdit = &yes
		share.ExpectedRevision = result.Revision
		result, err = files.Manage(t.Context(), owner, file.ID, share, "grant-edit")
		if err != nil {
			t.Fatal(err)
		}
		rename.ExpectedRevision = result.Revision
		result, err = files.Manage(t.Context(), peer, file.ID, rename, "rename")
		if err != nil {
			t.Fatal(err)
		}
		replay, err := files.Manage(t.Context(), peer, file.ID, rename, "rename")
		if err != nil || replay != result {
			t.Fatalf("lost response replay: %+v %v", replay, err)
		}
		changed := "changed.txt"
		rename.Name = &changed
		if _, err = files.Manage(t.Context(), peer, file.ID, rename, "rename"); err != identity.ErrConflict {
			t.Fatalf("changed replay: %v", err)
		}
		revoke := contract.FileCommand{Action: "revoke", ExpectedRevision: result.Revision, GroupId: &group}
		result, err = files.Manage(t.Context(), owner, file.ID, revoke, "revoke")
		if err != nil {
			t.Fatal(err)
		}
		if _, err = files.Link(t.Context(), peer, file.ID); err != identity.ErrNotFound {
			t.Fatalf("revoked link issued: %v", err)
		}
		// An old command result must not execute its original grant a second time.
		share.CanEdit = nil
		share.ExpectedRevision = file.Revision
		if _, err = files.Manage(t.Context(), owner, file.ID, share, "share"); err != nil {
			t.Fatal(err)
		}
		if _, err = files.Link(t.Context(), peer, file.ID); err != identity.ErrNotFound {
			t.Fatalf("replay resurrected share: %v", err)
		}
		share.ExpectedRevision = result.Revision
		share.CanDelete = &yes
		result, err = files.Manage(t.Context(), owner, file.ID, share, "grant-delete")
		if err != nil {
			t.Fatal(err)
		}
		removal := contract.FileCommand{Action: "remove", ExpectedRevision: result.Revision}
		if _, err = files.Manage(t.Context(), peer, file.ID, removal, "remove"); err != nil {
			t.Fatal(err)
		}
		if _, err = files.Link(t.Context(), owner, file.ID); err != identity.ErrNotFound {
			t.Fatalf("removed bytes accessible: %v", err)
		}
		if _, err = files.Manage(t.Context(), peer, file.ID, removal, "remove"); err != nil {
			t.Fatalf("remove replay: %v", err)
		}
	}
}

func TestSharingRequiresFreshConsentAfterMembershipRejoinAndRejectsStaleCommands(t *testing.T) {
	admin := testdb.New(t)
	conn, err := admin.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	pool := testdb.App(t, admin)
	users := identity.New(pool)
	a, err := users.Resolve(t.Context(), "rejoin-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := users.Resolve(t.Context(), "rejoin-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), a.User.Id, a.Group.ID, b.User.Email, "first")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), b.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	peer, err := users.Resolve(t.Context(), b.User.Id, b.User.Email, a.Group.ID)
	if err != nil {
		t.Fatal(err)
	}
	objects := &testObjects{object: Object{Encrypted: true, DetectedType: "text/plain", ContentType: "text/plain", Size: 4, Checksum: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="}}
	files := New(pool, objects)
	ticket, err := files.Prepare(t.Context(), a, contract.FileInput{Name: "private.txt", ContentType: "text/plain", Size: 4, Checksum: objects.object.Checksum}, "upload")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = files.Complete(t.Context(), a, ticket.File.ID); err != nil {
		t.Fatal(err)
	}
	cmd := contract.FileCommand{Action: "share", ExpectedRevision: 1, GroupId: &a.Group.ID}
	if _, err = files.Manage(t.Context(), a, ticket.File.ID, cmd, "share"); err != nil {
		t.Fatal(err)
	}
	if err = users.Remove(t.Context(), a.User.Id, a.Group.ID, b.User.Id); err != nil {
		t.Fatal(err)
	}
	if _, err = files.Link(t.Context(), peer, ticket.File.ID); err != identity.ErrNotFound {
		t.Fatalf("stale principal: %v", err)
	}
	invite, err = users.Invite(t.Context(), a.User.Id, a.Group.ID, b.User.Email, "second")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), b.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	if _, err = files.Link(t.Context(), peer, ticket.File.ID); err != identity.ErrNotFound {
		t.Fatalf("rejoin resurrected grant: %v", err)
	}
	if _, err = files.Manage(t.Context(), a, ticket.File.ID, cmd, "stale-new-key"); err != identity.ErrConflict {
		t.Fatalf("stale write: %v", err)
	}
	cmd.ExpectedRevision = 2
	if _, err = files.Manage(t.Context(), a, ticket.File.ID, cmd, "fresh-share"); err != nil {
		t.Fatal(err)
	}
	if _, err = files.Link(t.Context(), peer, ticket.File.ID); err != nil {
		t.Fatal(err)
	}
	var protected bool
	err = pool.QueryRow(t.Context(), `SELECT NOT has_table_privilege(current_user,'storage.file_commands','UPDATE') AND NOT has_table_privilege(current_user,'storage.file_commands','DELETE') AND NOT has_column_privilege(current_user,'storage.files','owner_id','UPDATE')`).Scan(&protected)
	if err != nil || !protected {
		t.Fatalf("runtime can rewrite ownership/audit: %v", err)
	}
	reopened := New(pool, objects)
	page, err := reopened.List(t.Context(), peer, "")
	if err != nil || len(page.Files) != 1 || page.Files[0].Revision != 3 {
		t.Fatalf("reopened file state: %+v %v", page, err)
	}
}
