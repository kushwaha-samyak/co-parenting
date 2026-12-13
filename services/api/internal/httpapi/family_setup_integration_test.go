//go:build integration

package httpapi

import (
	"encoding/json"
	"errors"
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

func TestFamilySetupIsCreatedByVerifiedAccountAndReopensAsRestricted(t *testing.T) {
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
	parent, err := users.Resolve(t.Context(), "setup-parent", "parent@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	parent.Name = "Authorised provider name"
	if err := users.RememberName(t.Context(), parent); err != nil {
		t.Fatal(err)
	}
	router, err := NewRouter(family.NewPostgres(pool))
	if err != nil {
		t.Fatal(err)
	}
	if err := AddCloudRoutes(router, users, nil); err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest("POST", "/api/v1/families", strings.NewReader(`{"name":"Two homes"}`))
	request = request.WithContext(identity.WithPrincipal(request.Context(), parent))
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Idempotency-Key", "family-setup-one")
	request.Header.Set("X-Local-Parent", "jordan")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	var created contract.Group
	if response.Code != 201 || json.Unmarshal(response.Body.Bytes(), &created) != nil {
		t.Fatalf("family create status=%d", response.Code)
	}
	if created.Name != "Two homes" || created.OwnerID != parent.User.Id || !strings.Contains(response.Body.String(), `"kind":"family_setup"`) {
		t.Fatal("family type or verified creator missing")
	}
	current, err := users.Resolve(t.Context(), parent.User.Id, parent.User.Email, created.ID)
	if err != nil {
		t.Fatal(err)
	}
	encoded, err := json.Marshal(current.Group)
	if err != nil || !strings.Contains(string(encoded), `"kind":"family_setup"`) {
		t.Fatal("family restriction lost on reopen")
	}
	rosterRequest := httptest.NewRequest("GET", "/api/v1/groups/"+created.ID+"/members", nil)
	rosterRequest = rosterRequest.WithContext(identity.WithPrincipal(rosterRequest.Context(), current))
	roster := httptest.NewRecorder()
	router.ServeHTTP(roster, rosterRequest)
	if roster.Code != 200 || !strings.Contains(roster.Body.String(), `"name":"Authorised provider name"`) {
		t.Fatal("authorised family roster name was not returned through HTTP")
	}
	for _, path := range []string{"/api/v1/messages", "/api/v1/documents", "/api/v1/care-calendar?month=2027-01", "/api/v1/files"} {
		request := httptest.NewRequest("GET", path, nil)
		request = request.WithContext(identity.WithPrincipal(request.Context(), current))
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)
		if response.Code != 403 || !strings.Contains(response.Body.String(), `"family_authority_review_required"`) {
			t.Fatalf("restricted family reached %s: status=%d", path, response.Code)
		}
	}
	ctx := identity.WithPrincipal(t.Context(), current)
	if _, err := family.NewPostgres(pool).ReadMessages(ctx, created.ID); !errors.Is(err, identity.ErrFamilyReview) {
		t.Fatal("domain read bypassed family authority restriction")
	}
}

func TestPrivateWorkspaceCannotShareFilesIntoARestrictedFamily(t *testing.T) {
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
	owner, err := users.Resolve(t.Context(), "private-file-owner", "owner@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	setup, err := users.CreateFamilySetup(t.Context(), owner.User.Id, "Two homes", "family")
	if err != nil {
		t.Fatal(err)
	}
	files := storage.New(pool, sharingObjects{})
	upload, err := files.Prepare(t.Context(), owner, contract.FileInput{Name: "synthetic.txt", ContentType: "text/plain", Size: 4, Checksum: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="}, "upload")
	if err != nil {
		t.Fatal(err)
	}
	file, err := files.Complete(t.Context(), owner, upload.File.ID)
	if err != nil {
		t.Fatal(err)
	}
	_, err = files.Manage(t.Context(), owner, file.ID, contract.FileCommand{Action: "share", ExpectedRevision: file.Revision, GroupId: &setup.ID}, "share-family")
	if !errors.Is(err, identity.ErrFamilyReview) {
		t.Fatal("private workspace shared a file into unreviewed family")
	}
}
