package e2e

import (
	"encoding/json"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

func TestCalendarCommandsAndAgreedCareSurviveAPIProcessRestart(t *testing.T) {
	binary := filepath.Join(t.TempDir(), "api")
	if output, err := exec.CommandContext(t.Context(), "go", "build", "-o", binary, "../cmd/api").CombinedOutput(); err != nil {
		t.Fatalf("build: %v\n%s", err, output)
	}
	file := filepath.Join(t.TempDir(), "family.json")
	url, stop := launch(t, binary, file)
	raw, err := os.ReadFile("../testdata/reviewed-plan.json")
	if err != nil {
		t.Fatal(err)
	}
	var document contract.DocumentResult
	decodeResponse(t, apiRequest(t, url, "POST", "/api/v1/documents", string(raw), "plan", 201), &document)
	apiRequest(t, url, "POST", "/api/v1/documents/"+document.Document.ID+"/apply", `{"confirmed":true,"expectedRevision":1}`, "apply", 200)
	location, err := time.LoadLocation("Australia/Melbourne")
	if err != nil {
		t.Fatal(err)
	}
	date := time.Now().In(location).AddDate(0, 0, 7).Format(time.DateOnly)
	month := date[:7]
	carePath := "/api/v1/care-calendar?month=" + month
	before := apiRequest(t, url, "GET", carePath, "", "", 200)
	eventInput := contract.EventInput{Kind: "School", Title: "Synthetic concert", Date: date, EndDate: date, Time: "16:00", Timezone: "Australia/Melbourne", Participant: "child", CheckedDocumentID: document.Document.ID}
	eventBody, _ := json.Marshal(eventInput)
	event := apiRequest(t, url, "POST", "/api/v1/events", string(eventBody), "event", 201)
	if got := apiRequest(t, url, "GET", carePath, "", "", 200); string(got) != string(before) {
		t.Fatal("ordinary event changed care")
	}
	input := contract.SwapInput{Date: date, Reason: "Could we change care for the concert?", CheckedDocumentID: document.Document.ID}
	body, _ := json.Marshal(input)
	request := apiRequest(t, url, "POST", "/api/v1/swaps", string(body), "request", 201)
	var swap contract.CareSwap
	decodeResponse(t, request, &swap)
	if got := apiRequest(t, url, "GET", carePath, "", "", 200); string(got) != string(before) {
		t.Fatal("request changed care")
	}
	decisionPath := "/api/v1/swaps/" + swap.ID + "/decision"
	decisionBody := `{"decision":"agreed","expectedVersion":1}`
	apiRequest(t, url, "POST", decisionPath, decisionBody, "self-agree", 403)
	decision := apiRequest(t, url, "POST", decisionPath, decisionBody, "decision", 200, "jordan")
	finalCare := apiRequest(t, url, "GET", carePath, "", "", 200, "jordan")
	var original, agreed contract.CareMonth
	decodeResponse(t, before, &original)
	decodeResponse(t, finalCare, &agreed)
	delta := 1
	if swap.To == "jordan" {
		delta = -1
	}
	if agreed.AlexNights != original.AlexNights+delta {
		t.Fatal("agreement did not transfer exactly one overnight")
	}
	stop()
	url, stop = launch(t, binary, file)
	defer stop()
	if got := apiRequest(t, url, "GET", carePath, "", "", 200, "jordan"); string(got) != string(finalCare) {
		t.Fatal("care changed across process restart")
	}
	for _, command := range []struct {
		path, body, key, actor string
		status                 int
		want                   []byte
	}{
		{"/api/v1/events", string(eventBody), "event", "alex", 201, event},
		{"/api/v1/swaps", string(body), "request", "alex", 201, request},
		{decisionPath, decisionBody, "decision", "jordan", 200, decision},
	} {
		if got := apiRequest(t, url, "POST", command.path, command.body, command.key, command.status, command.actor); string(got) != string(command.want) {
			t.Fatal("restart changed original command result:", command.path)
		}
	}
	var messages []contract.Message
	decodeResponse(t, apiRequest(t, url, "GET", "/api/v1/messages", "", "", 200, "jordan"), &messages)
	if len(messages) != 2 || messages[0].ID != swap.RequestMessageID {
		t.Fatal("written records were lost or duplicated")
	}
	var records []contract.CalendarEvent
	decodeResponse(t, apiRequest(t, url, "GET", "/api/v1/events?month="+month, "", "", 200, "jordan"), &records)
	if len(records) != 1 || records[0].Details.Title != "Synthetic concert" {
		t.Fatal("event lost or duplicated")
	}
}
