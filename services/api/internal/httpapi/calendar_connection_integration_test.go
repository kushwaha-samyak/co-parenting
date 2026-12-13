//go:build integration

package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/calendarlink"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"golang.org/x/oauth2"
)

// This is protocol/database acceptance with synthetic providers, not Google/APNs runtime acceptance.
func TestCalendarFromAuthorisedHTTPThroughClosedAppDeliveryToBothParents(t *testing.T) {
	admin := testdb.New(t)
	conn, err := admin.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	app := testdb.App(t, admin)
	users := identity.New(app)
	a, err := users.Resolve(t.Context(), "calendar-http-a", "first@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := users.Resolve(t.Context(), "calendar-http-b", "second@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), a.User.Id, a.Group.ID, b.User.Email, "join")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), b.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	b, err = users.Resolve(t.Context(), b.User.Id, b.User.Email, a.Group.ID)
	if err != nil {
		t.Fatal(err)
	}
	var mu sync.Mutex
	var stored *calendarlink.ProviderEvent
	inserts, pushes, exchanges := 0, 0, 0
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.URL.Path == "/token":
			if err := r.ParseForm(); err != nil {
				t.Error(err)
			}
			if r.Form.Get("code_verifier") == "" {
				t.Error("PKCE verifier missing")
			}
			exchanges++
			json.NewEncoder(w).Encode(map[string]any{"access_token": "synthetic-access", "refresh_token": "synthetic-refresh", "token_type": "Bearer", "expires_in": 3600, "scope": calendarlink.CalendarScope})
		case r.URL.Path == "/push":
			var body map[string]any
			if json.NewDecoder(r.Body).Decode(&body) != nil {
				t.Error("invalid push body")
			}
			if strings.Contains(body["body"].(string), "School meeting") {
				t.Error("private title in push")
			}
			pushes++
			w.Write([]byte(`{"data":{"status":"ok","id":"synthetic-ticket"}}`))
		case r.Method == "GET":
			if stored == nil {
				w.WriteHeader(404)
				return
			}
			json.NewEncoder(w).Encode(stored)
		case r.Method == "POST":
			var event calendarlink.ProviderEvent
			if json.NewDecoder(r.Body).Decode(&event) != nil {
				t.Error("invalid provider event")
			}
			if r.URL.Query().Get("sendUpdates") != "all" || len(event.Attendees) != 1 || event.Attendees[0].Email != b.User.Email {
				t.Error("unreviewed group invitation")
			}
			stored = &event
			inserts++
			w.WriteHeader(503) // committed, response lost
		default:
			w.WriteHeader(400)
		}
	}))
	defer provider.Close()
	vault, err := calendarlink.NewVault(make([]byte, 32))
	if err != nil {
		t.Fatal(err)
	}
	google := calendarlink.Google{API: provider.URL, Client: provider.Client(), OAuth: oauth2.Config{ClientID: "synthetic-client", ClientSecret: "synthetic-client-secret", RedirectURL: "https://app.example.invalid/calendar/callback", Scopes: []string{calendarlink.CalendarScope}, Endpoint: oauth2.Endpoint{AuthURL: provider.URL + "/authorize", TokenURL: provider.URL + "/token", AuthStyle: oauth2.AuthStyleInParams}}}
	service := calendarlink.New(app, vault, google, nil)
	router, err := NewRouter(family.NewPostgres(app))
	if err != nil {
		t.Fatal(err)
	}
	if err = AddCalendarRoutes(router, service); err != nil {
		t.Fatal(err)
	}
	call := func(p identity.Principal, method, path string, input any, want int) *httptest.ResponseRecorder {
		t.Helper()
		raw, _ := json.Marshal(input)
		req := httptest.NewRequest(method, path, strings.NewReader(string(raw)))
		req = req.WithContext(identity.WithPrincipal(req.Context(), p))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Idempotency-Key", "same-event")
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != want {
			t.Fatalf("%s %s status=%d want=%d: %s", method, path, rec.Code, want, rec.Body.String())
		}
		return rec
	}
	for _, p := range []identity.Principal{a, b} {
		var auth contract.CalendarAuthorization
		rec := call(p, "POST", "/api/v1/calendar-connection/authorizations", map[string]bool{"confirmed": true}, 201)
		if json.Unmarshal(rec.Body.Bytes(), &auth) != nil {
			t.Fatal("missing auth response")
		}
		parsed, _ := url.Parse(auth.Url)
		if parsed.Query().Get("code_challenge_method") != "S256" || parsed.Query().Get("scope") != calendarlink.CalendarScope {
			t.Fatal("wrong provider authority")
		}
		call(p, "POST", "/api/v1/calendar-connection/authorizations/complete", map[string]string{"state": strings.Repeat("x", 32), "code": "synthetic-code"}, 409)
		rec = call(p, "POST", "/api/v1/calendar-connection/authorizations/complete", map[string]string{"state": auth.State, "code": "synthetic-code"}, 200)
		if strings.Contains(rec.Body.String(), "synthetic-refresh") {
			t.Fatal("provider credential leaked to phone")
		}
		call(p, "POST", "/api/v1/calendar-connection/authorizations/complete", map[string]string{"state": auth.State, "code": "synthetic-code"}, 200)
		call(p, "PUT", "/api/v1/calendar-connection", contract.CalendarPreferences{AllDayTime: "09:00", ReminderMinutes: 15}, 200)
	}
	call(a, "PUT", "/api/v1/notification-devices/5298adab-2596-4097-a629-689c54b62815", map[string]string{"token": "ExpoPushToken[first_synthetic_phone]"}, 204)
	call(b, "PUT", "/api/v1/notification-devices/8298adab-2596-4097-a629-689c54b62815", map[string]string{"token": "ExpoPushToken[second_synthetic_phone]"}, 204)
	start := time.Now().UTC().Add(5 * time.Minute)
	duration := 45
	yes := true
	id, email := b.User.Id, b.User.Email
	input := contract.EventInput{Date: start.Format(time.DateOnly), EndDate: start.Format(time.DateOnly), Time: start.Format("15:04"), Timezone: "UTC", DurationMinutes: &duration, Title: "School meeting", Kind: "School", Participant: "both", InviteParents: &yes, InvitedParentId: &id, InvitedParentEmail: &email}
	first := call(a, "POST", "/api/v1/events", input, 201)
	again := call(a, "POST", "/api/v1/events", input, 201)
	if first.Body.String() != again.Body.String() {
		t.Fatal("replay changed original event")
	}
	// Neither mobile client performs another read until after these worker runs.
	worker := calendarlink.New(testdb.Worker(t, admin), vault, google, calendarlink.ExpoPush{Endpoint: provider.URL + "/push", Client: provider.Client()})
	for i := range 4 {
		if err = worker.Dispatch(t.Context(), time.Now().Add(time.Duration(i)*time.Minute)); err != nil {
			t.Fatal(err)
		}
	}
	mu.Lock()
	if inserts != 1 || pushes != 2 || exchanges != 2 {
		t.Errorf("duplicate or missing delivery: inserts=%d pushes=%d exchanges=%d", inserts, pushes, exchanges)
	}
	mu.Unlock()
	var original contract.CalendarEvent
	json.Unmarshal(first.Body.Bytes(), &original)
	rec := call(b, "GET", "/api/v1/events?month="+start.Format("2006-01"), nil, 200)
	if !strings.Contains(rec.Body.String(), original.ID) {
		t.Fatal("other parent could not reopen shared event")
	}
	rec = call(a, "GET", "/api/v1/calendar-exports", nil, 200)
	if !strings.Contains(rec.Body.String(), `"state":"done"`) {
		t.Fatal("destination acknowledgement not persisted")
	}
	call(a, "DELETE", "/api/v1/calendar-connection", nil, 200)
	call(a, "DELETE", "/api/v1/notification-devices/5298adab-2596-4097-a629-689c54b62815", nil, 204)
}
