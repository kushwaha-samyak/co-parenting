package hosted

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHostedLivenessIsPublicWithoutOpeningPrivateRoutes(t *testing.T) {
	next, err := WithDocs("https://api.example.test", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/healthz" {
			t.Error("private request passed the authentication boundary")
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"status":"ok"}`))
	}))
	if err != nil {
		t.Fatal(err)
	}
	handler, err := New(t.Context(), Config{
		Issuer: "https://identity.example.test", Domain: "https://identity.example.test", BaseURL: "https://api.example.test",
		ClientID: "docs-client", AppClientID: "app-client", Users: testResolver{},
		Subjects: map[string]string{"one": "one@example.test", "two": "two@example.test"},
	}, next)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		method, path string
		status       int
	}{
		{http.MethodGet, "/healthz", http.StatusOK},
		{http.MethodGet, "/healthz/private", http.StatusFound},
		{http.MethodPost, "/healthz", http.StatusFound},
		{http.MethodGet, "/api/v1/session", http.StatusUnauthorized},
	} {
		t.Run(tc.method+tc.path, func(t *testing.T) {
			request := httptest.NewRequest(tc.method, tc.path, nil)
			request.Header.Set("X-Local-Parent", "alex")
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, request)
			if response.Code != tc.status {
				t.Fatalf("status=%d want=%d", response.Code, tc.status)
			}
			if tc.status == http.StatusOK && (response.Body.String() != `{"status":"ok"}` || response.Header().Get("Content-Type") != "application/json" || response.Header().Get("Location") != "") {
				t.Fatal("liveness did not return its JSON result directly")
			}
		})
	}
}
