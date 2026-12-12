//go:build integration

package httpapi

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/storage"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

type sharingObjects struct{}

func (sharingObjects) Upload(context.Context, string, string, int64, string) (storage.Ticket, error) {
	return storage.Ticket{URL: "https://example.test/upload", Headers: map[string]string{}}, nil
}
func (sharingObjects) Head(context.Context, string) (storage.Object, error) {
	return storage.Object{Size: 4, ContentType: "text/plain", DetectedType: "text/plain", Checksum: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", Encrypted: true}, nil
}
func (sharingObjects) Download(context.Context, string, string) (string, error) {
	return "https://example.test/read", nil
}

func TestFileSharingHTTPUsesVerifiedOwnerAndStrictCommandContract(t *testing.T) {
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
	files := storage.New(pool, sharingObjects{})
	a, err := users.Resolve(t.Context(), "http-share-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := users.Resolve(t.Context(), "http-share-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), a.User.Id, a.Group.ID, b.User.Email, "join")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), b.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	b, err = users.Resolve(t.Context(), b.User.Id, b.User.Email, a.Group.ID)
	if err != nil {
		t.Fatal(err)
	}
	router, err := NewRouter(family.NewPostgres(pool))
	if err != nil {
		t.Fatal(err)
	}
	if err = AddCloudRoutes(router, users, files); err != nil {
		t.Fatal(err)
	}
	call := func(p *identity.Principal, method, path, body, key string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Idempotency-Key", key)
		if p != nil {
			req = req.WithContext(identity.WithPrincipal(req.Context(), *p))
		}
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		return rec
	}
	upload := call(&a, "POST", "/api/v1/files/uploads", `{"name":"private.txt","contentType":"text/plain","size":4,"checksum":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="}`, "upload")
	var ticket contract.FileUpload
	if upload.Code != 201 || json.Unmarshal(upload.Body.Bytes(), &ticket) != nil {
		t.Fatalf("upload: %d %s", upload.Code, upload.Body.String())
	}
	path := "/api/v1/files/" + ticket.File.ID
	if r := call(&a, "POST", path+"/complete", "", ""); r.Code != 200 {
		t.Fatalf("complete: %d", r.Code)
	}
	if r := call(&b, "POST", path+"/download", "", ""); r.Code != 404 {
		t.Fatalf("private download: %d", r.Code)
	}
	if r := call(nil, "POST", path+"/manage", `{"action":"remove","expectedRevision":1}`, "unauth"); r.Code != 401 {
		t.Fatalf("authentication: %d", r.Code)
	}
	body := `{"action":"share","expectedRevision":1,"groupId":"` + a.Group.ID + `"}`
	r := call(&a, "POST", path+"/manage", body, "share")
	if r.Code != 200 || !strings.Contains(r.Body.String(), `"revision":2`) {
		t.Fatalf("share route: %d %s", r.Code, r.Body.String())
	}
	if r = call(&b, "POST", path+"/download", "", ""); r.Code != 200 || !strings.Contains(r.Body.String(), `"expiresIn":600`) {
		t.Fatalf("link: %d %s", r.Code, r.Body.String())
	}

	if r = call(&b, "POST", path+"/download?disposition=inline", "", ""); r.Code != 200 {
		t.Fatalf("inline preview: %d", r.Code)
	}
	if r = call(&b, "POST", path+"/download?disposition=unsafe", "", ""); r.Code != 400 {
		t.Fatalf("invalid disposition: %d", r.Code)
	}
	if r = call(&b, "POST", path+"/manage", `{"action":"remove","expectedRevision":2}`, "delete"); r.Code != 404 {
		t.Fatalf("read-only delete: %d", r.Code)
	}
	if r = call(&a, "POST", path+"/manage", `{"action":"remove","expectedRevision":2,"ownerId":"forged"}`, "bad"); r.Code != 400 {
		t.Fatalf("unknown field: %d", r.Code)
	}
	if r = call(&a, "GET", path+"/shares", "", ""); r.Code != 200 || !strings.Contains(r.Body.String(), a.Group.ID) {
		t.Fatalf("grants: %d %s", r.Code, r.Body.String())
	}
	gallery := "/api/v1/files?sort=name&order=asc&kind=document&q=PRIV"
	if r = call(&b, "GET", gallery, "", ""); r.Code != 200 || !strings.Contains(r.Body.String(), "private.txt") {
		t.Fatalf("shared file missing from gallery: %d %s", r.Code, r.Body.String())
	}
	if r = call(&b, "GET", "/api/v1/files?kind=image", "", ""); r.Code != 200 || strings.Contains(r.Body.String(), "private.txt") {
		t.Fatalf("image filter leaked a document: %d %s", r.Code, r.Body.String())
	}
	if r = call(&b, "GET", "/api/v1/files?sort=owner", "", ""); r.Code != 400 {
		t.Fatalf("invalid sort: %d", r.Code)
	}
	if r = call(&a, "POST", path+"/manage", `{"action":"remove","expectedRevision":2}`, "remove"); r.Code != 200 {
		t.Fatalf("remove from gallery: %d %s", r.Code, r.Body.String())
	}
	for _, p := range []*identity.Principal{&a, &b} {
		if r = call(p, "GET", gallery, "", ""); r.Code != 200 || strings.Contains(r.Body.String(), "private.txt") {
			t.Fatalf("removed file still in gallery: %d %s", r.Code, r.Body.String())
		}
	}
}
