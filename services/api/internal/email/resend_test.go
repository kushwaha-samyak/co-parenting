package email

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestResendPinsIdentityAndDistinguishesAcceptanceFromUnknown(t *testing.T) {
	for _, tc := range []struct {
		status int
		body   string
		state  State
	}{{200, `{"id":"provider-id"}`, Accepted}, {200, `{}`, Unknown}, {429, `{"message":"private"}`, Failed}, {503, `{"message":"private"}`, Unknown}} {
		t.Run(string(tc.state)+tc.body, func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.Header.Get("Idempotency-Key") != "invitation/test/v1" || r.Header.Get("Authorization") != "Bearer test-key" {
					t.Error("missing provider identity")
				}
				body, _ := io.ReadAll(r.Body)
				if !strings.Contains(string(body), "noreply@tesserix.app") || !strings.Contains(string(body), "recipient@example.test") {
					t.Error("wrong recipient or sender")
				}
				w.WriteHeader(tc.status)
				_, _ = w.Write([]byte(tc.body))
			}))
			defer server.Close()
			adapter := Resend{Client: server.Client(), Key: "test-key", endpoint: server.URL}
			result := adapter.Send(context.Background(), Message{Key: "invitation/test/v1", From: "Common Ground <noreply@tesserix.app>", To: "recipient@example.test", Subject: "Invitation", Text: "Join", HTML: "<p>Join</p>"})
			if result.State != tc.state {
				t.Fatalf("result=%+v", result)
			}
			if tc.state == Accepted && result.ID != "provider-id" {
				t.Fatal("missing receipt")
			}
			if strings.Contains(result.Code, "private") {
				t.Fatal("provider payload leaked")
			}
		})
	}
}
