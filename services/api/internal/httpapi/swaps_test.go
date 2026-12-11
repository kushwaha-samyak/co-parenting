package httpapi

import (
	"encoding/json"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"net/http/httptest"
	"os"
	"testing"
	"time"
)

func TestSwapHTTPRequiresRecipientAndKeepsOriginalCommandResults(t *testing.T) {
	router := testRouter(t)
	request := func(method, path, body, key, actor string, status int) *httptest.ResponseRecorder {
		return calendarRequest(t, router, method, path, body, key, actor, status)
	}
	raw, err := os.ReadFile("../../testdata/reviewed-plan.json")
	if err != nil {
		t.Fatal(err)
	}
	var plan contract.DocumentInput
	if err := json.Unmarshal(raw, &plan); err != nil {
		t.Fatal(err)
	}
	plan.Apply = true
	raw, err = json.Marshal(plan)
	if err != nil {
		t.Fatal(err)
	}
	created := request("POST", "/api/v1/documents", string(raw), "apply-plan", "alex", 201)
	var saved contract.DocumentResult
	if err := json.Unmarshal(created.Body.Bytes(), &saved); err != nil {
		t.Fatal(err)
	}
	zone, err := time.LoadLocation("Australia/Melbourne")
	if err != nil {
		t.Fatal(err)
	}
	date := time.Now().In(zone).AddDate(0, 0, 20).Format(time.DateOnly)
	body, err := json.Marshal(contract.SwapInput{Date: date, Reason: "Could I take care for the concert?", CheckedDocumentID: saved.Document.ID})
	if err != nil {
		t.Fatal(err)
	}
	request("POST", "/api/v1/swap-checks", string(body), "", "alex", 200)
	initial := request("POST", "/api/v1/swaps", string(body), "request-swap", "alex", 201)
	var swap contract.CareSwap
	if err := json.Unmarshal(initial.Body.Bytes(), &swap); err != nil || swap.Status != "requested" || swap.RequestMessageID == "" {
		t.Fatalf("swap=%+v %v", swap, err)
	}
	path := "/api/v1/swaps/" + swap.ID + "/decision"
	decision := `{"decision":"agreed","expectedVersion":1}`
	request("POST", path, decision, "self-agree", "alex", 403)
	request("POST", path, `{"decision":"agreed","expectedVersion":2}`, "stale-decision", "jordan", 409)
	agreed := request("POST", path, decision, "agree-swap", "jordan", 200)
	if again := request("POST", path, decision, "agree-swap", "jordan", 200); again.Body.String() != agreed.Body.String() {
		t.Fatal("decision replay changed")
	}
	if again := request("POST", "/api/v1/swaps", string(body), "request-swap", "alex", 201); again.Body.String() != initial.Body.String() {
		t.Fatal("request replay changed after agreement")
	}
	listed := request("GET", "/api/v1/swaps?month="+date[:7], "", "", "jordan", 200)
	var swaps []contract.CareSwap
	if err := json.Unmarshal(listed.Body.Bytes(), &swaps); err != nil || len(swaps) != 1 || swaps[0].Status != "agreed" || swaps[0].Decision == nil {
		t.Fatalf("swaps=%+v %v", swaps, err)
	}
	request("POST", "/api/v1/swaps/unavailable/decision", decision, "missing", "jordan", 404)
	records := request("GET", "/api/v1/messages", "", "", "jordan", 200)
	var messages []contract.Message
	if err := json.Unmarshal(records.Body.Bytes(), &messages); err != nil || len(messages) != 2 || messages[1].ID != swaps[0].Decision.MessageID {
		t.Fatalf("messages=%+v %v", messages, err)
	}
}
