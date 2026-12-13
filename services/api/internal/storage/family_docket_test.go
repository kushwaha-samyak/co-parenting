//go:build integration

package storage

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"testing"
)

func TestPersonalAndFamilyDocketDestinations(t *testing.T) {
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
	a, err := users.Resolve(t.Context(), "docket-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := users.Resolve(t.Context(), "docket-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	outsider, err := users.Resolve(t.Context(), "docket-c", "c@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	family, err := users.CreateFamilySetup(t.Context(), a.User.Id, "Synthetic family", "family")
	if err != nil {
		t.Fatal(err)
	}
	familyA, err := users.Resolve(t.Context(), a.User.Id, a.User.Email, family.ID)
	if err != nil {
		t.Fatal(err)
	}
	objects := &testObjects{object: Object{Encrypted: true, DetectedType: "text/plain", ContentType: "text/plain", Size: 4, Checksum: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="}}
	files := New(pool, objects)
	input := contract.FileInput{Name: "private.txt", ContentType: "text/plain", Size: 4, Checksum: objects.object.Checksum}
	private, err := files.Prepare(t.Context(), familyA, input, "private")
	if err != nil {
		t.Fatal(err)
	}
	if private.File.GroupID != a.Group.ID {
		t.Fatal("personal upload used the active family rather than its owner's personal context")
	}
	if _, err = files.Complete(t.Context(), familyA, private.File.ID); err != nil {
		t.Fatal(err)
	}
	input.Name = "family.txt"
	input.FamilyID = &family.ID
	direct, err := files.Prepare(t.Context(), familyA, input, "family-upload")
	if err != nil {
		t.Fatal(err)
	}
	if direct.File.GroupID != family.ID || direct.File.FamilyID == nil {
		t.Fatal("family destination was not retained")
	}
	if _, err = files.Complete(t.Context(), familyA, direct.File.ID); err != nil {
		t.Fatal(err)
	}
	// A later accepted parent automatically receives docket access, never personal uploads.
	invite, err := users.Invite(t.Context(), a.User.Id, family.ID, b.User.Email, "invite")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), b.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	familyB, err := users.Resolve(t.Context(), b.User.Id, b.User.Email, family.ID)
	if err != nil {
		t.Fatal(err)
	}
	page, err := files.List(t.Context(), familyB, Query{FamilyID: family.ID})
	if err != nil {
		t.Fatal(err)
	}
	if len(page.Files) != 1 || page.Files[0].ID != direct.File.ID {
		t.Fatalf("docket leaked or omitted files: %+v", page.Files)
	}
	if page.Files[0].CanEdit || page.Files[0].CanDelete {
		t.Fatal("membership transferred source ownership")
	}
	if _, err = files.Link(t.Context(), familyB, direct.File.ID, "inline"); err != nil {
		t.Fatal(err)
	}
	if _, err = files.Link(t.Context(), familyB, private.File.ID, "inline"); err != identity.ErrNotFound {
		t.Fatalf("private source leaked: %v", err)
	}
	if _, err = files.List(t.Context(), outsider, Query{FamilyID: family.ID}); err != identity.ErrNotFound {
		t.Fatalf("foreign docket disclosed: %v", err)
	}
	if _, err = files.Link(t.Context(), outsider, direct.File.ID, "inline"); err != identity.ErrNotFound {
		t.Fatalf("foreign download disclosed: %v", err)
	}
	input.FamilyID = nil
	if _, err = files.Prepare(t.Context(), familyA, input, "family-upload"); err != identity.ErrConflict {
		t.Fatalf("reservation destination changed on replay: %v", err)
	}
	pending, err := files.Prepare(t.Context(), familyA, contract.FileInput{Name: "pending.txt", ContentType: "text/plain", Size: 4, Checksum: objects.object.Checksum, FamilyID: &family.ID}, "pending-family")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = files.Link(t.Context(), familyB, pending.File.ID, "inline"); err != identity.ErrNotFound {
		t.Fatalf("pending source disclosed: %v", err)
	}
	objects.object.Size = 5
	if _, err = files.Complete(t.Context(), familyA, pending.File.ID); err != ErrMismatch {
		t.Fatalf("mismatched bytes accepted: %v", err)
	}
	objects.object.Size = 4
	personalPage, err := files.List(t.Context(), familyA, Query{Scope: "personal"})
	if err != nil || len(personalPage.Files) != 1 || personalPage.Files[0].ID != private.File.ID {
		t.Fatalf("personal destination mixed family sources: %+v %v", personalPage.Files, err)
	}
	allow := true
	if _, err = files.Manage(t.Context(), familyA, private.File.ID, contract.FileCommand{Action: "share", GroupId: &family.ID, ExpectedRevision: private.File.Revision, CanEdit: &allow}, "escalate"); err != identity.ErrInvalid {
		t.Fatalf("family ownership escalated: %v", err)
	}
	shared, err := files.Manage(t.Context(), familyA, private.File.ID, contract.FileCommand{Action: "share", GroupId: &family.ID, ExpectedRevision: private.File.Revision}, "share-private")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = files.Link(t.Context(), familyB, private.File.ID, "inline"); err != nil {
		t.Fatalf("explicit family share unavailable: %v", err)
	}
	page, err = files.List(t.Context(), familyB, Query{FamilyID: family.ID})
	if err != nil || len(page.Files) != 2 {
		t.Fatalf("family filter omitted share or disclosed pending source: %+v %v", page.Files, err)
	}
	_, err = files.Manage(t.Context(), familyA, private.File.ID, contract.FileCommand{Action: "revoke", GroupId: &family.ID, ExpectedRevision: shared.Revision}, "stop-private-share")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = files.Link(t.Context(), familyB, private.File.ID, "inline"); err != identity.ErrNotFound {
		t.Fatalf("revoked share reopened: %v", err)
	}
	if _, err = files.Manage(t.Context(), familyA, direct.File.ID, contract.FileCommand{Action: "revoke", GroupId: &family.ID, ExpectedRevision: direct.File.Revision}, "false-unshare"); err != identity.ErrInvalid {
		t.Fatalf("implicit sharing falsely revoked: %v", err)
	}

}
