package hosted

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/go-jose/go-jose/v4"
	"golang.org/x/oauth2"
)

type bearerFixture struct {
	handler  http.Handler
	boundary *boundary
	lookups  *atomic.Int32
	sign     func(subject string) string
	clock    *time.Time
}

func newBearerFixture(t *testing.T, userInfoStatus int) bearerFixture {
	t.Helper()
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	lookups := &atomic.Int32{}
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/oauth2/userInfo" {
			json.NewEncoder(w).Encode(jose.JSONWebKeySet{Keys: []jose.JSONWebKey{{Key: &key.PublicKey, KeyID: "test", Algorithm: "RS256", Use: "sig"}}})
			return
		}
		lookups.Add(1)
		if userInfoStatus != http.StatusOK {
			w.WriteHeader(userInfoStatus)
			return
		}
		payload, _ := base64.RawURLEncoding.DecodeString(strings.Split(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "), ".")[1])
		var claims map[string]any
		json.Unmarshal(payload, &claims)
		json.NewEncoder(w).Encode(map[string]any{"sub": claims["sub"], "email": "tester@example.test", "email_verified": true})
	}))
	t.Cleanup(server.Close)
	config := Config{Issuer: server.URL, ClientID: "mobile-client", AppClientID: "app-client", Users: testResolver{}, Domain: server.URL, BaseURL: "https://co-parenting.example.com", Subjects: map[string]string{"subject-one": "tester@example.test", "subject-two": "second@example.test"}}
	handler, err := New(context.WithValue(context.Background(), oauth2.HTTPClient, server.Client()), config, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
	if err != nil {
		t.Fatal(err)
	}
	signer, err := jose.NewSigner(jose.SigningKey{Algorithm: jose.RS256, Key: jose.JSONWebKey{Key: key, KeyID: "test"}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	fixture := bearerFixture{handler: handler, boundary: handler.(*boundary), lookups: lookups, clock: &now}
	fixture.boundary.userInfo.now = func() time.Time { return *fixture.clock }
	serial := 0
	fixture.sign = func(subject string) string {
		serial++
		claims := map[string]any{"iss": server.URL, "sub": subject, "exp": time.Now().Add(time.Hour).Unix(), "iat": time.Now().Unix(), "jti": serial, "client_id": "app-client", "token_use": "access"}
		payload, _ := json.Marshal(claims)
		signed, err := signer.Sign(payload)
		if err != nil {
			t.Fatal(err)
		}
		token, _ := signed.CompactSerialize()
		return token
	}
	return fixture
}

func (f bearerFixture) call(token string) int {
	request := httptest.NewRequest("GET", "https://co-parenting.example.com/api/v1/messages", nil)
	request.Header.Set("Authorization", "Bearer "+token)
	response := httptest.NewRecorder()
	f.handler.ServeHTTP(response, request)
	return response.Code
}

func TestBearerProfileLookupIsReusedBrieflyPerToken(t *testing.T) {
	f := newBearerFixture(t, http.StatusOK)
	first, second := f.sign("subject-one"), f.sign("subject-one")
	for _, token := range []string{first, first, first} {
		if code := f.call(token); code != 200 {
			t.Fatalf("status=%d", code)
		}
	}
	if got := f.lookups.Load(); got != 1 {
		t.Fatalf("same token looked up %d times", got)
	}
	if f.call(second) != 200 || f.lookups.Load() != 2 {
		t.Fatalf("a different token must be verified separately, lookups=%d", f.lookups.Load())
	}
	*f.clock = f.clock.Add(userInfoTTL + time.Second)
	if f.call(first) != 200 || f.lookups.Load() != 3 {
		t.Fatalf("expired entry must be looked up again, lookups=%d", f.lookups.Load())
	}
}

func TestRejectedBearerProfileLookupIsNeverCached(t *testing.T) {
	f := newBearerFixture(t, http.StatusUnauthorized)
	token := f.sign("subject-one")
	for range 3 {
		if code := f.call(token); code != 401 {
			t.Fatalf("status=%d", code)
		}
	}
	if got := f.lookups.Load(); got != 3 {
		t.Fatalf("revoked token lookups=%d", got)
	}
}
