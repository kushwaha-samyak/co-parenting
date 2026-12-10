package httpapi

import (
	"encoding/json"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestCheckEndpointReturnsAuthoritativeResult(t *testing.T) {
	router := NewRouter()
	req := httptest.NewRequest(http.MethodPost, "/api/v1/message-checks", strings.NewReader(`{"subject":"Hat","body":"You are lazy"}`))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != 200 {
		t.Fatalf("status %d: %s", rec.Code, rec.Body.String())
	}
	var result message.CheckResult
	if err := json.Unmarshal(rec.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if result.Level != "harsh" || !result.ConfirmationRequired || result.Blocked {
		t.Fatalf("result = %+v", result)
	}
}

func TestCheckRejectsAmbiguousAndUnboundedInput(t *testing.T) {
	for _, body := range []string{
		`{}`, `{"body":"   "}`, `{"body":"Hi","sender":"other-parent"}`,
		`{"body":"Hi"} {"body":"Bye"}`, `{"body":"Hi","body":"Bye"}`,
		`{"body":"` + strings.Repeat("a", 8001) + `"}`,
	} {
		t.Run(body[:min(len(body), 60)], func(t *testing.T) {
			rec := httptest.NewRecorder()
			req := httptest.NewRequest("POST", "/api/v1/message-checks", strings.NewReader(body))
			req.Header.Set("Content-Type", "application/json")
			NewRouter().ServeHTTP(rec, req)
			if rec.Code != 400 && rec.Code != 413 {
				t.Fatalf("expected rejection, got %d", rec.Code)
			}
		})
	}
}
