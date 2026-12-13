//go:build integration

package httpapi

import (
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/governance"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

func TestGovernanceHTTPEnforcesPrivateScopeStrictInputsAndWireContracts(t *testing.T) {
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
	a, err := users.Resolve(t.Context(), "gov-http-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := users.Resolve(t.Context(), "gov-http-b", "b@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	router, err := NewRouter(family.NewPostgres(pool))
	if err != nil {
		t.Fatal(err)
	}
	if err := AddGovernanceRoutes(router, governance.New(pool)); err != nil {
		t.Fatal(err)
	}
	schemas, err := requestSchemas()
	if err != nil {
		t.Fatal(err)
	}
	call := func(p *identity.Principal, method, path, body, key, schema string, want int) map[string]any {
		t.Helper()
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Idempotency-Key", key)
		if p != nil {
			req = req.WithContext(identity.WithPrincipal(req.Context(), *p))
		}
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != want {
			t.Fatalf("%s %s: wanted %d, received %d (%s)", method, path, want, rec.Code, rec.Body.String())
		}
		var value map[string]any
		if err := json.Unmarshal(rec.Body.Bytes(), &value); err != nil {
			t.Fatal(err)
		}
		if err := schemas[schema].Value.VisitJSON(value); err != nil {
			t.Fatalf("%s response violates %s: %v", path, schema, err)
		}
		if p != nil && rec.Header().Get("Cache-Control") != "private, no-store" {
			t.Fatal("private setup response can be cached")
		}
		return value
	}
	call(nil, "GET", "/api/v1/onboarding", "", "", "Error", 401)
	catalogue := call(&a, "GET", "/api/v1/location-options", "", "", "LocationCatalogue", 200)
	if len(catalogue["countries"].([]any)) != 249 || len(catalogue["australianSubdivisions"].([]any)) != 8 {
		t.Fatal("incomplete location catalogue")
	}
	initial := call(&a, "GET", "/api/v1/onboarding", "", "", "GovernanceOnboarding", 200)
	if initial["setupRequired"] != true || initial["residence"] != nil {
		t.Fatal("missing setup was fabricated")
	}
	policy := call(&a, "GET", "/api/v1/profile/policy-acceptance", "", "", "PolicyAcceptance", 200)
	if policy["acceptedAt"] != nil {
		t.Fatal("unchecked acceptance fabricated")
	}
	bundle := policy["policy"].(map[string]any)
	acceptanceBody, _ := json.Marshal(map[string]any{"version": bundle["version"], "contentHash": bundle["contentHash"], "privacyAcknowledged": true, "termsAccepted": true})
	ack := string(acceptanceBody)
	call(&a, "PUT", "/api/v1/profile/policy-acceptance", strings.Replace(ack, `"termsAccepted":true`, `"termsAccepted":false`, 1), "policy-key", "Error", 400)
	call(&a, "PUT", "/api/v1/profile/policy-acceptance", ack, "", "Error", 400)
	accepted := call(&a, "PUT", "/api/v1/profile/policy-acceptance", ack, "policy-key", "PolicyAcceptance", 200)
	if accepted["acceptedAt"] == nil {
		t.Fatal("missing server receipt")
	}
	if reopened := call(&a, "GET", "/api/v1/profile/policy-acceptance", "", "", "PolicyAcceptance", 200); reopened["acceptedAt"] != accepted["acceptedAt"] {
		t.Fatal("acceptance did not reopen")
	}
	if other := call(&b, "GET", "/api/v1/profile/policy-acceptance", "", "", "PolicyAcceptance", 200); other["acceptedAt"] != nil {
		t.Fatal("another adult's acceptance was disclosed")
	}
	valid := `{"location":{"countryCode":"AU","subdivision":"AU-VIC"},"expectedRevision":0}`
	for _, body := range []string{
		`{}`, `{"location":{"countryCode":"AU"},"expectedRevision":0}`,
		`{"location":{"countryCode":"AU","subdivision":"Victoria"},"expectedRevision":0}`,
		`{"location":{"countryCode":"ZZ","subdivision":"somewhere"},"expectedRevision":0}`,
		`{"location":{"countryCode":"AU","subdivision":"AU-VIC"},"expectedRevision":0,"userId":"gov-http-b"}`,
		`{"location":{"countryCode":"AU","subdivision":"AU-VIC"},"expectedRevision":0,"expectedRevision":0}`,
		`{"location":{"countryCode":"GB","subdivision":"line\nbreak"},"expectedRevision":0}`,
	} {
		call(&a, "PUT", "/api/v1/profile/residence", body, "invalid", "Error", 400)
	}
	call(&a, "PUT", "/api/v1/profile/residence", valid, "", "Error", 400)
	call(&a, "PUT", "/api/v1/profile/residence", valid, "save-one", "GovernanceReceipt", 200)
	call(&a, "PUT", "/api/v1/profile/residence", valid, "save-one", "GovernanceReceipt", 200)
	changed := strings.ReplaceAll(valid, "AU-VIC", "AU-NSW")
	if failure := call(&a, "PUT", "/api/v1/profile/residence", changed, "save-one", "Error", 409); failure["code"] != "command_conflict" {
		t.Fatal("changed command did not conflict")
	}
	if failure := call(&a, "PUT", "/api/v1/profile/residence", changed, "new-command", "Error", 409); failure["code"] != "stale_revision" {
		t.Fatal("stale command was accepted")
	}
	if other := call(&b, "GET", "/api/v1/onboarding", "", "", "GovernanceOnboarding", 200); other["residence"] != nil {
		t.Fatal("another adult's residence was disclosed")
	}
	ctx := initial["careContext"].(map[string]any)
	membership := ctx["membershipId"].(string)
	care := `{"location":{"countryCode":"AU","subdivision":"AU-VIC"},"expectedRevision":0,"membershipId":"` + membership + `"}`
	call(&a, "PUT", "/api/v1/groups/"+b.Group.ID+"/care-declaration", care, "care-one", "Error", 404)
	call(&a, "GET", "/api/v1/groups/"+b.Group.ID+"/care-context", "", "", "Error", 404)
	call(&a, "PUT", "/api/v1/groups/"+a.Group.ID+"/care-declaration", care, "care-one", "GovernanceReceipt", 200)
	setup := call(&a, "GET", "/api/v1/onboarding", "", "", "GovernanceOnboarding", 200)
	if setup["setupRequired"] != false {
		t.Fatal("completed declarations did not reopen")
	}
	context := call(&a, "GET", "/api/v1/groups/"+a.Group.ID+"/care-context", "", "", "CareContext", 200)
	if context["status"] != "review_required" || context["authorityVerified"] != false || context["guidanceAvailable"] != false || context["location"] != nil {
		t.Fatal("declaration conferred authority or disclosed location")
	}
	call(&a, "PUT", "/api/v1/profile/residence", strings.Repeat(" ", 4097), "large", "Error", 413)
}
