package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

func cloudRouter(t *testing.T) *gin.Engine {
	t.Helper()
	router := gin.New()
	router.Use(func(c *gin.Context) {
		c.Request = c.Request.WithContext(identity.WithPrincipal(c.Request.Context(), identity.Principal{}))
	})
	if err := AddCloudRoutes(router, nil, nil); err != nil {
		t.Fatal(err)
	}
	return router
}

func TestCloudRoutesRejectMalformedBodiesAsInvalidInput(t *testing.T) {
	routes := []struct{ method, path string }{
		{http.MethodPost, "/api/v1/groups"},
		{http.MethodPost, "/api/v1/groups/g1/invitations"},
		{http.MethodPost, "/api/v1/invitations/i1/accept"},
		{http.MethodPost, "/api/v1/files/uploads"},
		{http.MethodPut, "/api/v1/profile"},
	}
	for _, route := range routes {
		t.Run(route.method+" "+route.path, func(t *testing.T) {
			request := httptest.NewRequest(route.method, route.path, strings.NewReader(`{bad`))
			request.Header.Set("Content-Type", "application/json")
			response := httptest.NewRecorder()
			cloudRouter(t).ServeHTTP(response, request)
			if response.Code != http.StatusBadRequest || !strings.Contains(response.Body.String(), `"invalid_input"`) {
				t.Fatalf("status=%d body=%s", response.Code, response.Body.String())
			}
		})
	}
}

func TestCloudRoutesRejectOversizedBodiesAsTooLarge(t *testing.T) {
	request := httptest.NewRequest(http.MethodPost, "/api/v1/groups", strings.NewReader(`{"name":"`+strings.Repeat("a", 5000)+`"}`))
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	cloudRouter(t).ServeHTTP(response, request)
	if response.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("status=%d body=%s", response.Code, response.Body.String())
	}
}

func TestHostedRouterIgnoresLocalActorHeaderWithoutVerifiedIdentity(t *testing.T) {
	store := openLocalStore(t)
	router, err := NewRouter(store)
	if err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest(http.MethodGet, "/api/v1/messages", nil)
	request.Header.Set("X-Local-Parent", "alex")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	if response.Code != http.StatusUnauthorized || !strings.Contains(response.Body.String(), `"session_required"`) {
		t.Fatalf("status=%d body=%s", response.Code, response.Body.String())
	}
}
