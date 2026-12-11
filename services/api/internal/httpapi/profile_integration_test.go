//go:build integration

package httpapi

import (
	"encoding/json"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestProfileRoutesRequireIdentityAndRejectSubmittedOwnership(t *testing.T) {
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
	app := testdb.App(t, pool)
	users := identity.New(app)
	p, err := users.Resolve(t.Context(), "photo-user", "photo@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	p.Name = "Photo User"
	p.Picture = "https://lh3.googleusercontent.com/photo"
	router, err := NewRouter(family.NewPostgres(app))
	if err != nil {
		t.Fatal(err)
	}
	if err = AddCloudRoutes(router, users, nil); err != nil {
		t.Fatal(err)
	}
	call := func(method, body string, authenticated bool) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "/api/v1/profile", strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-Local-Parent", "jordan")
		r.Header.Set("X-Group-ID", "foreign-workspace")
		if authenticated {
			r = r.WithContext(identity.WithPrincipal(r.Context(), p))
		}
		w := httptest.NewRecorder()
		router.ServeHTTP(w, r)
		return w
	}
	if got := call("GET", "", false); got.Code != 401 {
		t.Fatalf("anonymous: %d", got.Code)
	}
	for _, body := range []string{`{"source":"none","userId":"someone-else"}`, `{"source":"upload","imageBase64":"not an image"}`, `{"source":"google","imageBase64":"extra"}`} {
		if got := call("PUT", body, true); got.Code != 400 {
			t.Fatalf("bad profile input accepted: %d", got.Code)
		}
	}
	if got := call("PUT", `{"source":"none"}`, true); got.Code != 200 {
		t.Fatalf("persist failed: %d %s", got.Code, got.Body)
	}
	got := call("GET", "", true)
	var result contract.Profile
	if err := json.Unmarshal(got.Body.Bytes(), &result); err != nil || got.Code != 200 || result.PhotoSource != contract.ProfilePhotoSourceNone || result.Email != p.User.Email || result.Name != "Photo User" {
		t.Fatalf("profile=%+v status=%d error=%v", result, got.Code, err)
	}
}
