package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

func TestEveryContractAPIOperationRejectsMissingVerifiedIdentity(t *testing.T) {
	spec, err := openapi3.NewLoader().LoadFromFile("../../../../api/openapi.yaml")
	if err != nil {
		t.Fatal(err)
	}
	router, err := NewRouter(openLocalStore(t))
	if err != nil {
		t.Fatal(err)
	}
	if err = AddCloudRoutes(router, nil, nil); err != nil {
		t.Fatal(err)
	}
	if err := AddAuthorityRoutes(router, nil); err != nil {
		t.Fatal(err)
	}
	if err := AddCalendarRoutes(router, nil); err != nil {
		t.Fatal(err)
	}
	AddActivityRoutes(router, nil)
	if err := AddGovernanceRoutes(router, nil); err != nil {
		t.Fatal(err)
	}
	parameter := regexp.MustCompile(`\{[^}]+\}`)
	checked := 0
	for path, item := range spec.Paths.Map() {
		if !strings.HasPrefix(path, "/api/") {
			continue
		}
		for method := range item.Operations() {
			t.Run(method+" "+path, func(t *testing.T) {
				target := parameter.ReplaceAllString(path, "00000000-0000-4000-8000-000000000001")
				request := httptest.NewRequest(method, target, strings.NewReader(`{}`))
				request.Header.Set("Content-Type", "application/json")
				request.Header.Set("X-Local-Parent", "alex")
				request.Header.Set("X-Group-ID", "00000000-0000-4000-8000-000000000001")
				response := httptest.NewRecorder()
				router.ServeHTTP(response, request)
				var failure contract.Error
				if response.Code != http.StatusUnauthorized || json.Unmarshal(response.Body.Bytes(), &failure) != nil || failure.Code != "session_required" {
					t.Fatalf("operation did not reject spoofed local identity before reaching private input/storage: status %d", response.Code)
				}
			})
			checked++
		}
	}
	if checked == 0 {
		t.Fatal("no protected operations were checked")
	}
	t.Logf("checked %d protected contract operations", checked)
}
