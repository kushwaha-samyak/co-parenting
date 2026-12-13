package hosted

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"github.com/go-jose/go-jose/v4"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"golang.org/x/oauth2"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestHostedBoundaryVerifiesCredentialsAndReplacesSubmittedActor(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	jwks := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/oauth2/userInfo" {
			parts := strings.Split(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "), ".")
			payload, _ := base64.RawURLEncoding.DecodeString(parts[1])
			var claims map[string]any
			json.Unmarshal(payload, &claims)
			json.NewEncoder(w).Encode(map[string]any{"sub": claims["sub"], "email": "tester@example.test", "email_verified": true})
			return
		}
		json.NewEncoder(w).Encode(jose.JSONWebKeySet{Keys: []jose.JSONWebKey{{Key: &key.PublicKey, KeyID: "test", Algorithm: "RS256", Use: "sig"}}})
	}))
	defer jwks.Close()
	config := Config{Issuer: jwks.URL, ClientID: "mobile-client", AppClientID: "app-client", Users: testResolver{}, Domain: jwks.URL, BaseURL: "https://co-parenting.example.com", Subjects: map[string]string{"subject-one": "tester@example.test", "subject-two": "second@example.test"}}
	auth, err := New(context.WithValue(context.Background(), oauth2.HTTPClient, jwks.Client()), config, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p, _ := identity.FromContext(r.Context())
		json.NewEncoder(w).Encode(map[string]string{"user": p.User.Id, "group": p.Group.ID, "actorHeader": r.Header.Get("X-Local-Parent")})
	}))
	if err != nil {
		t.Fatal(err)
	}
	signer, err := jose.NewSigner(jose.SigningKey{Algorithm: jose.RS256, Key: jose.JSONWebKey{Key: key, KeyID: "test"}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name   string
		change func(map[string]any)
		status int
	}{
		{"allowed", func(c map[string]any) {}, 200},
		{"new Google app user", func(c map[string]any) { c["sub"] = "foreign" }, 200},
		{"expired", func(c map[string]any) { c["exp"] = time.Now().Add(-time.Hour).Unix() }, 401},
		{"wrong issuer", func(c map[string]any) { c["iss"] = "https://foreign.example.com" }, 401},
		{"wrong client", func(c map[string]any) { c["client_id"] = "foreign-client" }, 401},
		{"id token as bearer", func(c map[string]any) { c["token_use"] = "id" }, 401},
	} {
		t.Run(tc.name, func(t *testing.T) {
			claims := map[string]any{"iss": jwks.URL, "sub": "subject-one", "exp": time.Now().Add(time.Minute).Unix(), "iat": time.Now().Unix(), "client_id": "app-client", "token_use": "access"}
			tc.change(claims)
			payload, _ := json.Marshal(claims)
			signed, err := signer.Sign(payload)
			if err != nil {
				t.Fatal(err)
			}
			token, err := signed.CompactSerialize()
			if err != nil {
				t.Fatal(err)
			}
			req := httptest.NewRequest("GET", "https://co-parenting.example.com/api/v1/messages", nil)
			req.Header.Set("Authorization", "Bearer "+token)
			req.Header.Set("X-Local-Parent", "jordan")
			rec := httptest.NewRecorder()
			auth.ServeHTTP(rec, req)
			if rec.Code != tc.status {
				t.Fatalf("status=%d want=%d", rec.Code, tc.status)
			}
			if tc.status == 200 {
				var result map[string]string
				if json.Unmarshal(rec.Body.Bytes(), &result) != nil || result["user"] != claims["sub"] || result["actorHeader"] != "" || result["group"] != "private-"+claims["sub"].(string) {
					t.Fatal("client impersonated another identity or group")
				}
			}
		})
	}
	for _, path := range []string{"/api/v1/messages", "/openapi.yaml", "/"} {
		req := httptest.NewRequest("GET", "https://co-parenting.example.com"+path, nil)
		req.Header.Set("X-Local-Parent", "alex")
		rec := httptest.NewRecorder()
		auth.ServeHTTP(rec, req)
		if rec.Code == 200 {
			t.Fatalf("unauthenticated access to %s", path)
		}
	}
}

func TestSignInBindsStateAndPkceAndRejectsUnsolicitedCallback(t *testing.T) {
	auth, err := New(context.Background(), Config{Issuer: "https://issuer.example.com", ClientID: "pilot", AppClientID: "app-client", Users: testResolver{}, Domain: "https://login.example.com", BaseURL: "https://api.example.com", Subjects: map[string]string{"one": "tester@example.test", "two": "second@example.test"}}, http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	if err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest("GET", "https://api.example.com/login", nil)
	rec := httptest.NewRecorder()
	auth.ServeHTTP(rec, req)
	location, err := url.Parse(rec.Header().Get("Location"))
	if err != nil {
		t.Fatal(err)
	}
	if rec.Code != 302 || location.Host != "login.example.com" || location.Query().Get("code_challenge_method") != "S256" || location.Query().Get("state") == "" || location.Query().Get("nonce") == "" {
		t.Fatal("OAuth request is missing verification bindings")
	}
	for _, cookie := range rec.Result().Cookies() {
		if !cookie.Secure || !cookie.HttpOnly || cookie.Path != "/" || cookie.SameSite != http.SameSiteLaxMode {
			t.Fatal("unsafe OAuth cookie")
		}
	}
	callback := httptest.NewRequest("GET", "https://api.example.com/callback?code=forged&state=forged", nil)
	result := httptest.NewRecorder()
	auth.ServeHTTP(result, callback)
	if result.Code != 400 {
		t.Fatalf("unsolicited callback=%d", result.Code)
	}
}

type testResolver struct{}

func (testResolver) Resolve(ctx context.Context, subject, email, group string) (identity.Principal, error) {
	return identity.Principal{User: contract.User{Id: subject, Email: email}, Group: contract.Group{ID: "private-" + subject, OwnerID: subject, Name: "Private"}}, nil
}

func TestGoogleBrowserSessionAuthorizesAPIWithoutBearerAndRejectsUnsafeRequests(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	jwks := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(jose.JSONWebKeySet{Keys: []jose.JSONWebKey{{Key: &key.PublicKey, KeyID: "browser", Algorithm: "RS256", Use: "sig"}}})
	}))
	defer jwks.Close()
	config := Config{Issuer: jwks.URL, ClientID: "docs", AppClientID: "mobile", Users: staleGroupResolver{}, Domain: jwks.URL, BaseURL: "https://api.example.test", Subjects: map[string]string{"developer": "developer@example.test", "second": "second@example.test"}}
	auth, err := New(context.WithValue(t.Context(), oauth2.HTTPClient, jwks.Client()), config, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) }))
	if err != nil {
		t.Fatal(err)
	}
	signer, err := jose.NewSigner(jose.SigningKey{Algorithm: jose.RS256, Key: jose.JSONWebKey{Key: key, KeyID: "browser"}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name, method, path, origin, subject, email string
		expired                                    bool
		status                                     int
		group                                      string
	}{
		{"read uses signed-in cookie", "GET", "/api/v1/session", "", "developer", "developer@example.test", false, 204, ""},
		{"write uses same cookie", "POST", "/api/v1/messages", config.BaseURL, "developer", "developer@example.test", false, 204, ""},
		{"foreign origin cannot write", "POST", "/api/v1/messages", "https://foreign.example.test", "developer", "developer@example.test", false, 403, ""},
		{"expired session cannot test", "GET", "/api/v1/session", "", "developer", "developer@example.test", true, 401, ""},
		{"ordinary app user cannot read docs", "GET", "/openapi.json", "", "ordinary", "ordinary@example.test", false, 403, ""},
		{"docs subject needs matching email", "GET", "/openapi.json", "", "developer", "ordinary@example.test", false, 403, ""},
		{"location options ignore stale selection", "GET", "/api/v1/location-options", "", "ordinary", "ordinary@example.test", false, 204, "revoked"},
		{"policy acceptance ignores stale selection", "PUT", "/api/v1/profile/policy-acceptance", config.BaseURL, "ordinary", "ordinary@example.test", false, 204, "revoked"},
		{"residence ignores stale selection", "PUT", "/api/v1/profile/residence", config.BaseURL, "ordinary", "ordinary@example.test", false, 204, "revoked"},
		{"residence still requires safe origin", "PUT", "/api/v1/profile/residence", "https://foreign.example.test", "ordinary", "ordinary@example.test", false, 403, "revoked"},
		{"onboarding retains selected membership check", "GET", "/api/v1/onboarding", "", "ordinary", "ordinary@example.test", false, 404, "revoked"},
		{"unknown profile path retains membership check", "GET", "/api/v1/profile/residence/unknown", "", "ordinary", "ordinary@example.test", false, 404, "revoked"},
		{"unknown catalogue path retains membership check", "GET", "/api/v1/location-options/unknown", "", "ordinary", "ordinary@example.test", false, 404, "revoked"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			expiry := time.Now().Add(time.Minute)
			if tc.expired {
				expiry = time.Now().Add(-time.Minute)
			}
			payload, err := json.Marshal(map[string]any{"iss": config.Issuer, "aud": config.ClientID, "sub": tc.subject, "email": tc.email, "email_verified": true, "token_use": "id", "exp": expiry.Unix()})
			if err != nil {
				t.Fatal(err)
			}
			signed, err := signer.Sign(payload)
			if err != nil {
				t.Fatal(err)
			}
			token, err := signed.CompactSerialize()
			if err != nil {
				t.Fatal(err)
			}
			request := httptest.NewRequest(tc.method, config.BaseURL+tc.path, nil)
			request.Header.Set("X-Group-ID", tc.group)
			request.AddCookie(&http.Cookie{Name: "__Host-session", Value: token})
			if tc.origin != "" {
				request.Header.Set("Origin", tc.origin)
			}
			rec := httptest.NewRecorder()
			auth.ServeHTTP(rec, request)
			if rec.Code != tc.status {
				t.Fatalf("status=%d want %d", rec.Code, tc.status)
			}
		})
	}
}

func (testResolver) RememberName(context.Context, identity.Principal) error { return nil }

type staleGroupResolver struct{ testResolver }

func (r staleGroupResolver) Resolve(ctx context.Context, subject, email, group string) (identity.Principal, error) {
	if group != "" {
		return identity.Principal{}, identity.ErrNotFound
	}
	return r.testResolver.Resolve(ctx, subject, email, group)
}
