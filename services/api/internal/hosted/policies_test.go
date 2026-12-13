package hosted

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/governance"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPublicNoticesMatchTheExactAcceptanceContent(t *testing.T) {
	next, err := WithDocs("https://api.example.test", http.NotFoundHandler())
	if err != nil {
		t.Fatal(err)
	}
	handler, err := New(t.Context(), Config{Issuer: "https://identity.example.test", Domain: "https://identity.example.test", BaseURL: "https://api.example.test", ClientID: "docs", AppClientID: "app", Users: testResolver{}, Subjects: map[string]string{"one": "one@example.test", "two": "two@example.test"}}, next)
	if err != nil {
		t.Fatal(err)
	}
	policies := governance.CurrentPolicies()
	for path, doc := range map[string]string{"/privacy": policies.Privacy.Sections[1].Text, "/terms": policies.Terms.Sections[0].Text} {
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, httptest.NewRequest("GET", path, nil))
		if rec.Code != 200 || !strings.Contains(rec.Body.String(), policies.ContentHash) || !strings.Contains(rec.Body.String(), doc) {
			t.Fatalf("public notice differs from acceptance source: %s %d", path, rec.Code)
		}
	}
}
