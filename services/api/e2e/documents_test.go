package e2e

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

func TestAppliedPlanSurvivesProcessRestartWithOriginalMessageCheck(t *testing.T) {
	binary := filepath.Join(t.TempDir(), "api")
	build := exec.CommandContext(t.Context(), "go", "build", "-o", binary, "../cmd/api")
	if output, err := build.CombinedOutput(); err != nil {
		t.Fatalf("build: %v\n%s", err, output)
	}
	path := filepath.Join(t.TempDir(), "family.json")
	url, stop := launch(t, binary, path)
	raw, err := os.ReadFile("../testdata/reviewed-plan.json")
	if err != nil {
		t.Fatal(err)
	}
	var saved contract.DocumentResult
	decodeResponse(t, apiRequest(t, url, "POST", "/api/v1/documents", string(raw), "review", 201), &saved)
	var empty contract.CareMonth
	decodeResponse(t, apiRequest(t, url, "GET", "/api/v1/care-calendar?month=2026-12", "", "", 200), &empty)
	if empty.DocumentID != "" || empty.AlexNights != 0 {
		t.Fatal("reference plan affected care")
	}
	applyPath := "/api/v1/documents/" + saved.Document.ID + "/apply"
	applyBody := `{"confirmed":true,"expectedRevision":1}`
	applied := apiRequest(t, url, "POST", applyPath, applyBody, "apply", 200)
	apiRequest(t, url, "POST", "/api/v1/messages", `{"subject":"Swap","body":"Could we swap tomorrow?","confirmed":true}`, "stale", 409)
	var check contract.CheckResult
	decodeResponse(t, apiRequest(t, url, "POST", "/api/v1/message-checks", `{"subject":"Swap","body":"Could we swap tomorrow?"}`, "", 200), &check)
	if check.DocumentID != saved.Document.ID || !check.ConfirmationRequired || !strings.Contains(check.Issues[0].Reason, "72 hours") {
		t.Fatalf("check = %+v", check)
	}
	draft := contract.Draft{Subject: "Swap", Body: "Could we swap tomorrow?", Confirmed: true, CheckedDocumentID: saved.Document.ID}
	body, err := json.Marshal(draft)
	if err != nil {
		t.Fatal(err)
	}
	sent := apiRequest(t, url, "POST", "/api/v1/messages", string(body), "send", 201)
	stop()
	url, stop = launch(t, binary, path)
	defer stop()
	var library contract.DocumentLibrary
	decodeResponse(t, apiRequest(t, url, "GET", "/api/v1/documents", "", "", 200), &library)
	if len(library.Documents) != 1 || library.AppliedDocumentID != saved.Document.ID || library.Revision != 2 {
		t.Fatalf("restarted library = %+v", library)
	}
	var month contract.CareMonth
	decodeResponse(t, apiRequest(t, url, "GET", "/api/v1/care-calendar?month=2026-12", "", "", 200), &month)
	if month.DocumentID != saved.Document.ID || month.AlexNights != 14 || len(month.Handovers) != 4 {
		t.Fatalf("restarted care = %+v", month)
	}
	if replay := apiRequest(t, url, "POST", applyPath, applyBody, "apply", 200); string(replay) != string(applied) {
		t.Fatal("apply replay changed across restart")
	}
	if replay := apiRequest(t, url, "POST", "/api/v1/messages", string(body), "send", 201); string(replay) != string(sent) {
		t.Fatal("message replay changed across restart")
	}
	var messages []contract.Message
	decodeResponse(t, apiRequest(t, url, "GET", "/api/v1/messages", "", "", 200), &messages)
	if len(messages) != 1 || messages[0].Check.DocumentID != saved.Document.ID || messages[0].Body != draft.Body {
		t.Fatalf("persisted checked message = %+v", messages)
	}
}

func decodeResponse[T any](t *testing.T, content []byte, result *T) {
	t.Helper()
	if err := json.Unmarshal(content, result); err != nil {
		t.Fatal(err)
	}
}

func apiRequest(t *testing.T, url, method, path, body, key string, status int, actor ...string) []byte {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
	defer cancel()
	request, err := http.NewRequestWithContext(ctx, method, url+path, strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	request.Header.Set("Content-Type", "application/json")
	parent := "alex"
	if len(actor) > 0 {
		parent = actor[0]
	}
	request.Header.Set("X-Local-Parent", parent)
	request.Header.Set("Idempotency-Key", key)
	response, err := http.DefaultClient.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	content, err := io.ReadAll(response.Body)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != status {
		t.Fatalf("%s %s: %d, want %d: %s", method, path, response.StatusCode, status, content)
	}
	return content
}
