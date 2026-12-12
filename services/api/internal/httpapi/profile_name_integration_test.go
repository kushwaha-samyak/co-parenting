//go:build integration

package httpapi

import (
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

func TestProfileNameHTTPUsesVerifiedIdentityAndRejectsSubmittedUserID(t *testing.T) {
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
	a, err := users.Resolve(t.Context(), "name-http-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := users.Resolve(t.Context(), "name-http-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	router, err := NewRouter(family.NewPostgres(pool))
	if err != nil {
		t.Fatal(err)
	}
	if err := AddCloudRoutes(router, users, storage.New(pool, sharingObjects{})); err != nil {
		t.Fatal(err)
	}
	call := func(p *identity.Principal, method, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, "/api/v1/profile", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		if p != nil {
			req = req.WithContext(identity.WithPrincipal(req.Context(), *p))
		}
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		return rec
	}
	if r := call(nil, "PATCH", `{"name":"Alex"}`); r.Code != 401 {
		t.Fatalf("anonymous update: %d", r.Code)
	}
	for _, body := range []string{`{"name":"Alex","userId":"name-http-b"}`, `{"name":"   "}`, `{"name":"Alex\nParent"}`} {
		if r := call(&a, "PATCH", body); r.Code != 400 {
			t.Fatalf("invalid input: %d", r.Code)
		}
	}
	for range 2 {
		r := call(&a, "PATCH", `{"name":"Alex"}`)
		var profile contract.Profile
		if r.Code != 200 || json.Unmarshal(r.Body.Bytes(), &profile) != nil || profile.Name != "Alex" || profile.UserId == nil || *profile.UserId != a.User.Id {
			t.Fatalf("own name update: %d", r.Code)
		}
	}
	r := call(&b, "GET", "")
	var profile contract.Profile
	if r.Code != 200 || json.Unmarshal(r.Body.Bytes(), &profile) != nil || profile.Name != "" || profile.UserId == nil || *profile.UserId != b.User.Id {
		t.Fatalf("other account profile changed: %d", r.Code)
	}
}
