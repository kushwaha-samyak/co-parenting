package httpapi

import (
	"encoding/json"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSharedEventHTTPFlowAndImmutableReplay(t *testing.T) {
	router := testRouter(t)
	input := contract.EventInput{Kind: "School", Title: "School concert", Date: "2026-12-18", EndDate: "2026-12-18", Time: "16:00", Timezone: "Australia/Melbourne", Participant: "both", Notes: "Bring a hat"}
	body, err := json.Marshal(input)
	if err != nil {
		t.Fatal(err)
	}
	request := func(method, path, body, key, actor string, status int) *httptest.ResponseRecorder {
		return calendarRequest(t, router, method, path, body, key, actor, status)
	}
	first := request("POST", "/api/v1/events", string(body), "shared-event", "alex", 201)
	replay := request("POST", "/api/v1/events", string(body), "shared-event", "alex", 201)
	if first.Body.String() != replay.Body.String() {
		t.Fatal("replayed event changed")
	}
	listed := request("GET", "/api/v1/events?month=2026-12", "", "", "jordan", 200)
	var events []contract.CalendarEvent
	if err := json.Unmarshal(listed.Body.Bytes(), &events); err != nil || len(events) != 1 || events[0].CreatedBy != "alex" || events[0].Details.Title != "School concert" {
		t.Fatalf("events=%+v %v", events, err)
	}
	request("POST", "/api/v1/events", strings.Replace(string(body), "School concert", "Changed", 1), "shared-event", "alex", 409)
	request("GET", "/api/v1/events?month=2026-13", "", "", "alex", 400)
	request("GET", "/api/v1/events?month=2026-12", "", "", "", 400)
	request("POST", "/api/v1/events", strings.TrimSuffix(string(body), "}")+`,"family":"foreign"}`, "bad-event", "alex", 400)
	empty := request("GET", "/api/v1/events?month=2027-01", "", "", "alex", 200)
	if empty.Body.String() != "[]" {
		t.Fatalf("other month=%s", empty.Body.String())
	}
}
