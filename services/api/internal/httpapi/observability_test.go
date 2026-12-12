package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"github.com/gin-gonic/gin"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
)

func captureLogs(t *testing.T) *bytes.Buffer {
	t.Helper()
	var output bytes.Buffer
	original := slog.Default()
	slog.SetDefault(slog.New(slog.NewJSONHandler(&output, nil)))
	t.Cleanup(func() { slog.SetDefault(original) })
	return &output
}

type failingBackend struct{ *family.Store }

func (failingBackend) ReadMessages(context.Context, string) ([]message.Message, error) {
	return nil, errors.New("connection to db.internal refused for family private-family-name")
}

func TestUnmappedErrorsAreLoggedWithoutPayloadAndReturnGenericContract(t *testing.T) {
	logs := captureLogs(t)
	router, err := NewRouter(failingBackend{openLocalStore(t)}, WithLocalActors())
	if err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest(http.MethodGet, "/api/v1/messages", nil)
	request.Header.Set("X-Local-Parent", "alex")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	if response.Code != http.StatusServiceUnavailable || strings.Contains(response.Body.String(), "db.internal") {
		t.Fatalf("status=%d body=%s", response.Code, response.Body.String())
	}
	id := response.Header().Get("X-Request-Id")
	if id == "" || !strings.Contains(logs.String(), id) || !strings.Contains(logs.String(), `"route":"/api/v1/messages"`) {
		t.Fatalf("request id %q missing from logs: %s", id, logs.String())
	}
	if strings.Contains(logs.String(), "db.internal") || strings.Contains(logs.String(), "private-family-name") {
		t.Fatalf("log leaked error text: %s", logs.String())
	}
}

func TestMappedErrorsAreNotLoggedAsFailures(t *testing.T) {
	logs := captureLogs(t)
	request := httptest.NewRequest(http.MethodPost, "/api/v1/message-checks", strings.NewReader(`{`))
	request.Header.Set("Content-Type", "application/json")
	testRouter(t).ServeHTTP(httptest.NewRecorder(), request)
	if strings.Contains(logs.String(), "unmapped request error") {
		t.Fatalf("client error logged as failure: %s", logs.String())
	}
}

func TestJSONNestingBeyondLimitIsRejected(t *testing.T) {
	deep := `{"subject":"a","body":"b","x":` + strings.Repeat("[", 40) + strings.Repeat("]", 40) + `}`
	request := httptest.NewRequest(http.MethodPost, "/api/v1/message-checks", strings.NewReader(deep))
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	testRouter(t).ServeHTTP(response, request)
	if response.Code != http.StatusBadRequest {
		t.Fatalf("status=%d", response.Code)
	}
}

type privatePanicBackend struct{ *family.Store }

func (privatePanicBackend) ReadMessages(context.Context, string) ([]message.Message, error) {
	panic("private-child-name synthetic-token private-parent@example.test")
}

func TestPanicRecoveryLogsOnlyStructuredOperationalMetadata(t *testing.T) {
	logs := captureLogs(t)
	var recoveryOutput bytes.Buffer
	original := gin.DefaultErrorWriter
	gin.DefaultErrorWriter = &recoveryOutput
	t.Cleanup(func() { gin.DefaultErrorWriter = original })
	router, err := NewRouter(privatePanicBackend{openLocalStore(t)}, WithLocalActors())
	if err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest(http.MethodGet, "/api/v1/messages?q=private-search", nil)
	request.Header.Set("X-Local-Parent", "alex")
	request.Header.Set("Cookie", "__Host-session=private-cookie")
	request.Header.Set("Authorization", "Bearer private-bearer")
	request.Header.Set("X-Parent-Email", "private-header@example.test")
	request.Header.Set("X-Request-Id", "private-caller-id")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	for _, secret := range []string{"private-child-name", "synthetic-token", "private-parent@example.test", "private-search", "private-cookie", "private-bearer", "private-header@example.test", "private-caller-id"} {
		if strings.Contains(logs.String()+recoveryOutput.String()+response.Body.String(), secret) {
			t.Fatalf("panic handling disclosed synthetic private marker %q", secret)
		}
	}
	if recoveryOutput.Len() != 0 {
		t.Fatal("panic handler emitted an unstructured diagnostic")
	}
	if response.Code != 500 || !strings.Contains(response.Body.String(), `"code":"internal_error"`) {
		t.Fatalf("panic response did not use a safe error contract: status %d", response.Code)
	}
	var event map[string]any
	decoder := json.NewDecoder(logs)
	found := false
	for decoder.Decode(&event) == nil {
		if event["msg"] == "request panic" {
			found = true
			if event["request_id"] != response.Header().Get(requestHeader) || event["route"] != "/api/v1/messages" {
				t.Fatal("panic diagnostic lacks safe request correlation")
			}
		}
	}
	if !found {
		t.Fatal("panic was not recorded as a structured operational event")
	}
}

func TestRequestLogsDoNotRecordUntrustedMethodPathsHeadersOrBodies(t *testing.T) {
	logs := captureLogs(t)
	router := testRouter(t)
	request := httptest.NewRequest("private-method", "/private-child-name?q=private-query", strings.NewReader("private-body"))
	request.Header.Set("X-Request-Id", "private-header")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	var event map[string]any
	if err := json.Unmarshal(logs.Bytes(), &event); err != nil {
		t.Fatal(err)
	}
	if event["method"] != "OTHER" || event["route"] != "" || event["status"] != float64(404) {
		t.Fatal("request diagnostic included an untrusted method or path")
	}
	if strings.Contains(logs.String(), "private-") {
		t.Fatal("request diagnostic disclosed private request values")
	}
}
