package httpapi

import (
	"encoding/json"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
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

func TestInAppEventInvitationHTTPDecisionAndReplay(t *testing.T) {
	router := testRouter(t)
	yes := true
	mode := contract.EventInvitationModeApp
	recipient := "jordan"
	date := time.Now().UTC().Add(48 * time.Hour).Format(time.DateOnly)
	in := contract.EventInput{Kind: "Other", Title: "Synthetic invitation", Date: date, EndDate: date, Timezone: "Australia/Melbourne", Participant: "both", InviteParents: &yes, InvitationMode: &mode, InvitedParentId: &recipient}
	body, _ := json.Marshal(in)
	created := calendarRequest(t, router, "POST", "/api/v1/events", string(body), "app-invite", "alex", 201)
	var event contract.CalendarEvent
	if err := json.Unmarshal(created.Body.Bytes(), &event); err != nil {
		t.Fatal(err)
	}
	inbox := calendarRequest(t, router, "GET", "/api/v1/event-invitations", "", "", "jordan", 200)
	var invitations []contract.CalendarEvent
	if err := json.Unmarshal(inbox.Body.Bytes(), &invitations); err != nil || len(invitations) != 1 || invitations[0].Invitation.State != "pending" {
		t.Fatal("missing pending inbox", err)
	}
	path := "/api/v1/events/" + event.ID + "/invitation-decision"
	decision := `{"decision":"accept","version":1}`
	calendarRequest(t, router, "POST", path, decision, "self", "alex", 404)
	result := calendarRequest(t, router, "POST", path, decision, "accept", "jordan", 200)
	replay := calendarRequest(t, router, "POST", path, decision, "accept", "jordan", 200)
	if result.Body.String() != replay.Body.String() {
		t.Fatal("response replay changed")
	}
	if err := json.Unmarshal(result.Body.Bytes(), &event); err != nil || event.Invitation.State != "accepted" || event.Invitation.Version != 2 {
		t.Fatal("acceptance did not persist", err)
	}
	calendarRequest(t, router, "POST", path, `{"decision":"decline","version":1}`, "accept", "jordan", 409)
	calendarRequest(t, router, "POST", path, `{"decision":"decline","version":1}`, "change", "jordan", 409)
	calendarRequest(t, router, "POST", path, `{"decision":"accept","version":1,"recipientId":"forged"}`, "forged", "jordan", 400)
}
