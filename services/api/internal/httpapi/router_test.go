package httpapi

import (
	"encoding/json"
	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func TestCheckEndpointReturnsAuthoritativeResult(t *testing.T) {
	router := testRouter(t)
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
			testRouter(t).ServeHTTP(rec, req)
			if rec.Code != 400 && rec.Code != 413 {
				t.Fatalf("expected rejection, got %d", rec.Code)
			}
		})
	}
}

func TestSendAndListPersistImmutableLocalMessages(t *testing.T) {
	router := testRouter(t)
	send := func(body, key, parent string) *httptest.ResponseRecorder {
		req := httptest.NewRequest("POST", "/api/v1/messages", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Local-Parent", parent)
		req.Header.Set("Idempotency-Key", key)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		return rec
	}
	body := `{"subject":"Hat","body":"Could you pack the hat?","confirmed":false}`
	first := send(body, "same-command", "alex")
	if first.Code != 201 {
		t.Fatalf("send %d: %s", first.Code, first.Body.String())
	}
	replay := send(body, "same-command", "alex")
	if replay.Code != 201 || replay.Body.String() != first.Body.String() {
		t.Fatalf("replay %d: %s", replay.Code, replay.Body.String())
	}
	req := httptest.NewRequest("GET", "/api/v1/messages", nil)
	req.Header.Set("X-Local-Parent", "jordan")
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	var messages []message.Message
	if err := json.Unmarshal(rec.Body.Bytes(), &messages); err != nil {
		t.Fatal(err)
	}
	if rec.Code != 200 || len(messages) != 1 || messages[0].Sender != "alex" {
		t.Fatalf("list %d: %s", rec.Code, rec.Body.String())
	}
	for _, test := range []struct {
		body, key, parent string
		status            int
	}{
		{body, "different", "unknown", 400},
		{body, "", "alex", 400},
		{`{"subject":"Hat","body":"Changed text","confirmed":false}`, "same-command", "alex", 409},
		{`{"subject":"Hat","body":"You are lazy","confirmed":false}`, "warn", "alex", 409},
		{`{"subject":"Hat","body":"Fuck you","confirmed":true}`, "blocked", "alex", 422},
	} {
		if response := send(test.body, test.key, test.parent); response.Code != test.status {
			t.Fatalf("send status %d, want %d: %s", response.Code, test.status, response.Body.String())
		}
	}
	for _, method := range []string{"PUT", "DELETE", "PATCH"} {
		req := httptest.NewRequest(method, "/api/v1/messages/any-id", nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != 404 {
			t.Fatalf("immutable route unexpectedly exposed: %s %d", method, rec.Code)
		}
	}
}

func testRouter(t *testing.T) *gin.Engine {
	t.Helper()
	store, err := family.Open(filepath.Join(t.TempDir(), "messages.json"))
	if err != nil {
		t.Fatal(err)
	}
	router, err := NewRouter(store)
	if err != nil {
		t.Fatal(err)
	}
	return router
}
