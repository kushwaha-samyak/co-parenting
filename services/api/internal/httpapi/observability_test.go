package httpapi

import (
	"bytes"
	"context"
	"errors"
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
