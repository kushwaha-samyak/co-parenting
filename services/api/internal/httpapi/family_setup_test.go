package httpapi

import (
	"encoding/json"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers/legacy"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

func TestRestrictedFamilyDeniesEveryLegacyDomainOperationBeforeInputOrStorage(t *testing.T) {
	spec, err := openapi3.NewLoader().LoadFromFile("../../../../api/openapi.yaml")
	if err != nil {
		t.Fatal(err)
	}
	contractRouter, err := legacy.NewRouter(spec)
	if err != nil {
		t.Fatal(err)
	}
	router, err := NewRouter(nil)
	if err != nil {
		t.Fatal(err)
	}
	if err := AddCloudRoutes(router, nil, nil); err != nil {
		t.Fatal(err)
	}
	if err := AddCalendarRoutes(router, nil); err != nil {
		t.Fatal(err)
	}
	AddActivityRoutes(router, nil)
	kind := identity.FamilySetupKind
	principal := identity.Principal{User: contract.User{Id: "declared-parent", Email: "parent@example.test"}, Group: contract.Group{ID: "00000000-0000-4000-8000-000000000001", Kind: &kind}}
	parameter := regexp.MustCompile(`\{[^}]+\}`)
	protected := map[string]bool{"Messages": true, "Documents": true, "Calendar": true}
	checked := 0
	for path, item := range spec.Paths.Map() {
		if !strings.HasPrefix(path, "/api/") {
			continue
		}
		for method, operation := range item.Operations() {
			deny := false
			for _, tag := range operation.Tags {
				deny = deny || protected[tag]
			}
			if !deny {
				continue
			}
			t.Run(method+" "+path, func(t *testing.T) {
				target := parameter.ReplaceAllString(path, "00000000-0000-4000-8000-000000000001")
				request := httptest.NewRequest(method, "http://127.0.0.1:8080"+target, strings.NewReader(`{}`))
				request = request.WithContext(identity.WithPrincipal(request.Context(), principal))
				request.Header.Set("Content-Type", "application/json")
				response := httptest.NewRecorder()
				router.ServeHTTP(response, request)
				var failure contract.Error
				if response.Code != 403 || json.Unmarshal(response.Body.Bytes(), &failure) != nil || failure.Code != "family_authority_review_required" {
					t.Fatal("legacy domain was reachable without reviewed family authority")
				}
				route, parameters, err := contractRouter.FindRoute(request)
				if err != nil {
					t.Fatal(err)
				}
				input := &openapi3filter.RequestValidationInput{Request: request, PathParams: parameters, Route: route}
				output := &openapi3filter.ResponseValidationInput{RequestValidationInput: input, Status: response.Code, Header: response.Header(), Options: &openapi3filter.Options{IncludeResponseStatus: true}}
				output.SetBodyBytes(response.Body.Bytes())
				if err := openapi3filter.ValidateResponse(t.Context(), output); err != nil {
					t.Fatal(err)
				}
			})
			checked++
		}
	}
	if checked == 0 {
		t.Fatal("no legacy domain operations checked")
	}
	t.Logf("checked %d restricted-family operation denials", checked)
}
