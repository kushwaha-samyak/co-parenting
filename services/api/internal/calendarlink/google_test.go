package calendarlink

import (
	"encoding/json"
	"golang.org/x/oauth2"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestGoogleLostResponseRecoversOneOwnedEvent(t *testing.T) {
	var stored *ProviderEvent
	inserts := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.URL.Path, "/calendars/primary/events") {
			t.Error("unexpected provider path")
			w.WriteHeader(400)
			return
		}
		if r.Method == "GET" {
			if stored == nil {
				w.WriteHeader(404)
				return
			}
			json.NewEncoder(w).Encode(stored)
			return
		}
		inserts++
		var e ProviderEvent
		json.NewDecoder(r.Body).Decode(&e)
		stored = &e
		// The provider commits but its response is lost.
		w.WriteHeader(503)
	}))
	defer server.Close()
	google := Google{API: server.URL, Client: server.Client()}
	event := ProviderEvent{ID: strings.Repeat("a", 64), Summary: "Common Ground event", Start: EventTime{Date: "2027-01-01"}, End: EventTime{Date: "2027-01-02"}}
	if err := google.Ensure(t.Context(), "synthetic", event); err == nil {
		t.Fatal("reported success from lost response")
	}
	if err := google.Ensure(t.Context(), "synthetic", event); err != nil {
		t.Fatal(err)
	}
	if inserts != 1 {
		t.Fatal("duplicated provider event")
	}
	stored.Summary = "External edit"
	if err := google.Ensure(t.Context(), "synthetic", event); err != ErrConflict {
		t.Fatal("silently overwrote external edit", err)
	}
}

func TestVaultBindsCredentialsToConnection(t *testing.T) {
	vault, err := NewVault(make([]byte, 32))
	if err != nil {
		t.Fatal(err)
	}
	encrypted, err := vault.Seal("account-a", []byte("synthetic credential"))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(encrypted), "synthetic credential") {
		t.Fatal("plaintext stored")
	}
	if _, err := vault.Open("account-b", encrypted); err == nil {
		t.Fatal("credential crossed accounts")
	}
	decoded, err := vault.Open("account-a", encrypted)
	if err != nil || string(decoded) != "synthetic credential" {
		t.Fatal("credential could not reopen")
	}
}

func TestGoogleConsentMustActuallyGrantCalendarScope(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"access_token":"synthetic","refresh_token":"synthetic-refresh","token_type":"Bearer","scope":"openid email"}`))
	}))
	defer server.Close()
	google := Google{Client: server.Client(), OAuth: oauth2.Config{ClientID: "synthetic", Endpoint: oauth2.Endpoint{TokenURL: server.URL, AuthStyle: oauth2.AuthStyleInParams}}}
	if _, err := google.Exchange(t.Context(), "synthetic-code", oauth2.GenerateVerifier()); err != ErrReconnect {
		t.Fatal("connection accepted without calendar grant", err)
	}
}
