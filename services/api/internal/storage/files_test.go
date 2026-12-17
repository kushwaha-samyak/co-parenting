//go:build integration

package storage

import (
	"context"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"strings"
	"testing"
)

type testObjects struct {
	object     Object
	keys       []string
	onDownload func()
}

func (o *testObjects) Upload(ctx context.Context, key, contentType string, size int64, checksum string) (Ticket, error) {
	o.keys = append(o.keys, key)
	return Ticket{URL: "https://private.example.test/upload", Headers: map[string]string{}}, nil
}
func (o *testObjects) Head(context.Context, string) (Object, error) { return o.object, nil }
func (o *testObjects) Download(context.Context, string, string) (string, error) {
	if o.onDownload != nil {
		o.onDownload()
	}
	return "https://private.example.test/read", nil
}

func TestFilesRequireMembershipAndVerifiedUploadBeforeSharedDownload(t *testing.T) {
	pool := testdb.New(t)
	conn, err := pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	pool = testdb.App(t, pool)
	users := identity.New(pool)
	alice, err := users.Resolve(t.Context(), "files-alice", "alice@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	bob, err := users.Resolve(t.Context(), "files-bob", "bob@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	objects := &testObjects{}
	files := New(pool, objects)
	input := contract.FileInput{Name: "synthetic.txt", ContentType: "text/plain", Size: 4, Checksum: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="}
	upload, err := files.Prepare(t.Context(), alice, input, "upload-one")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(objects.keys[0], "groups/"+alice.Group.ID+"/files/") {
		t.Fatal("object escaped its group prefix")
	}
	if _, err := files.Link(t.Context(), bob, upload.File.ID, "attachment"); err != identity.ErrNotFound {
		t.Fatal("foreign file disclosed")
	}
	if _, err := files.Link(t.Context(), alice, upload.File.ID, "attachment"); err != ErrPending {
		t.Fatal("unverified object exposed")
	}
	objects.object = Object{Encrypted: true, DetectedType: "text/plain", Size: 5, ContentType: "text/plain", Checksum: input.Checksum}
	if _, err := files.Complete(t.Context(), alice, upload.File.ID); err != ErrMismatch {
		t.Fatal("wrong object accepted")
	}
	objects.object.Size = 4
	objects.object.DetectedType = "application/x-msdownload"
	if _, err := files.Complete(t.Context(), alice, upload.File.ID); err != ErrMismatch {
		t.Fatal("declared MIME bypassed byte sniffing")
	}
	objects.object.DetectedType = "text/plain"
	if _, err := files.Complete(t.Context(), alice, upload.File.ID); err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), alice.User.Id, alice.Group.ID, bob.User.Email, "share")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := users.Accept(t.Context(), bob.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	shared, err := users.Resolve(t.Context(), bob.User.Id, bob.User.Email, alice.Group.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := files.Link(t.Context(), shared, upload.File.ID, "attachment"); err != identity.ErrNotFound {
		t.Fatalf("membership alone disclosed a private upload: %v", err)
	}
	if _, err := files.Retry(t.Context(), shared, upload.File.ID); err != identity.ErrNotFound {
		t.Fatal("another member overwrote a file")
	}
	if err := users.Remove(t.Context(), alice.User.Id, alice.Group.ID, bob.User.Id); err != nil {
		t.Fatal(err)
	}
	if _, err := files.Link(t.Context(), shared, upload.File.ID, "attachment"); err != identity.ErrNotFound {
		t.Fatal("revoked member obtained a new access link")
	}
}

func TestWordAndExcelUploadsReopenInTheLibraryAsDocuments(t *testing.T) {
	pool := testdb.New(t)
	conn, err := pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	pool = testdb.App(t, pool)
	alice, err := identity.New(pool).Resolve(t.Context(), "files-alice", "alice@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	objects := &testObjects{}
	files := New(pool, objects)
	for _, kind := range []string{wordType, excelType, oldWordType, oldExcelType} {
		input := contract.FileInput{Name: "synthetic", ContentType: contract.FileInputContentType(kind), Size: 4, Checksum: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="}
		upload, err := files.Prepare(t.Context(), alice, input, kind)
		if err != nil {
			t.Fatal(err)
		}
		objects.object = Object{Encrypted: true, DetectedType: "application/zip", Size: 4, ContentType: kind, Checksum: input.Checksum}
		if _, err := files.Complete(t.Context(), alice, upload.File.ID); err != ErrMismatch {
			t.Fatalf("unverified %s accepted: %v", kind, err)
		}
		objects.object.DetectedType = kind
		if _, err := files.Complete(t.Context(), alice, upload.File.ID); err != nil {
			t.Fatal(err)
		}
	}
	page, err := files.List(t.Context(), alice, Query{Kind: "document"})
	if err != nil || len(page.Files) != 4 {
		t.Fatalf("documents=%d err=%v", len(page.Files), err)
	}
}
