package httpapi

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCalendarConnectionRequiresVerifiedIdentityAndConfiguredProvider(t *testing.T) {
	router, err := NewRouter(nil)
	if err != nil {
		t.Fatal(err)
	}
	if err = AddCalendarRoutes(router, nil); err != nil {
		t.Fatal(err)
	}
	for _, authenticated := range []bool{false, true} {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/calendar-connection", nil)
		want := 401
		if authenticated {
			want = 503
			req = req.WithContext(identity.WithPrincipal(req.Context(), identity.Principal{User: contract.User{Id: "synthetic"}}))
		}
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != want {
			t.Fatal("incorrect boundary", rec.Code)
		}
	}
}
func TestCalendarCallbackOnlyRedirectsBoundedCodesToFixedApp(t *testing.T) {
	for _, path := range []string{"/calendar/callback?state=short&code=test", "/calendar/callback?state=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&code=a&code=b"} {
		rec := httptest.NewRecorder()
		CalendarCallback(rec, httptest.NewRequest("GET", path, nil))
		if rec.Code != 400 {
			t.Fatal("malformed callback accepted")
		}
	}
	rec := httptest.NewRecorder()
	CalendarCallback(rec, httptest.NewRequest("GET", "/calendar/callback?state=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&code=synthetic", nil))
	if rec.Code != 302 || rec.Header().Get("Location") != "commonground://calendar-connect?code=synthetic&state=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" {
		t.Fatal("callback escaped fixed app destination")
	}
}
