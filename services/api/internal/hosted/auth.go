package hosted

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/coreos/go-oidc/v3/oidc"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"golang.org/x/oauth2"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// Config binds the pilot to one issuer, client and two pre-provisioned subjects.
type Resolver interface {
	Resolve(context.Context, string, string, string) (identity.Principal, error)
	RememberName(context.Context, identity.Principal) error
}
type Config struct {
	Issuer, ClientID, AppClientID, Domain, BaseURL string
	Users                                          Resolver
	Subjects                                       map[string]string
}
type boundary struct {
	client     *http.Client
	config     Config
	id, access *oidc.IDTokenVerifier
	oauth      oauth2.Config
	next       http.Handler
	userInfo   userInfoCache
}

// New wraps every hosted route, including documentation, with verified identity.
func New(ctx context.Context, c Config, next http.Handler) (http.Handler, error) {
	if !strings.HasPrefix(c.Issuer, "https://") || c.ClientID == "" || !strings.HasPrefix(c.BaseURL, "https://") || !strings.HasPrefix(c.Domain, "https://") || len(c.Subjects) != 2 || c.AppClientID == "" || c.Users == nil {
		return nil, fmt.Errorf("incomplete hosted identity configuration")
	}
	for sub, email := range c.Subjects {
		if sub == "" || !strings.Contains(email, "@") {
			return nil, fmt.Errorf("invalid documentation subject binding")
		}
	}
	keys := oidc.NewRemoteKeySet(ctx, c.Issuer+"/.well-known/jwks.json")
	client := &http.Client{Timeout: 5 * time.Second}
	if custom, ok := ctx.Value(oauth2.HTTPClient).(*http.Client); ok {
		client = custom
	}
	return &boundary{client: client, config: c, next: next, userInfo: newUserInfoCache(), id: oidc.NewVerifier(c.Issuer, keys, &oidc.Config{ClientID: c.ClientID, SupportedSigningAlgs: []string{"RS256"}}), access: oidc.NewVerifier(c.Issuer, keys, &oidc.Config{SkipClientIDCheck: true, SupportedSigningAlgs: []string{"RS256"}}), oauth: oauth2.Config{ClientID: c.ClientID, RedirectURL: c.BaseURL + "/callback", Scopes: []string{"openid", "email"}, Endpoint: oauth2.Endpoint{AuthURL: c.Domain + "/oauth2/authorize", TokenURL: c.Domain + "/oauth2/token", AuthStyle: oauth2.AuthStyleInParams}}}, nil
}

func (b *boundary) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; form-action 'self'")
	if r.Method == http.MethodGet && (r.URL.Path == "/healthz" || r.URL.Path == "/calendar/callback") {
		b.next.ServeHTTP(w, r)
		return
	}
	if (r.Method == "GET" || r.Method == "HEAD") && (r.URL.Path == "/about" || r.URL.Path == "/privacy" || r.URL.Path == "/terms" || r.URL.Path == "/join") {
		b.next.ServeHTTP(w, r)
		return
	}
	if r.Method == "GET" && r.URL.Path == "/login" {
		b.login(w, r)
		return
	}
	if r.Method == "GET" && r.URL.Path == "/callback" {
		b.callback(w, r)
		return
	}
	if r.URL.Path == "/logout" && r.Method == "POST" {
		if r.Header.Get("Origin") != b.config.BaseURL {
			http.Error(w, "Forbidden", 403)
			return
		}
		cookie(w, "session", "", -1)
		http.Redirect(w, r, b.config.Domain+"/logout?client_id="+url.QueryEscape(b.config.ClientID)+"&logout_uri="+url.QueryEscape(b.config.BaseURL+"/login"), 303)
		return
	}
	principal, status := b.authenticate(r)
	if status != 0 {
		if !strings.HasPrefix(r.URL.Path, "/api/") && status == 401 {
			http.Redirect(w, r, "/login", 302)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		code, message := "session_required", "Sign in with Google to continue."
		if status == 403 {
			code, message = "access_denied", "This account cannot access the API documentation or this request could not be verified."
		}
		if status == 404 {
			code, message = "group_unavailable", "This workspace is unavailable. Return to your own workspace."
		}
		if status == 503 {
			code, message = "identity_unavailable", "Sign-in could not be checked. Check your connection and retry."
		}
		json.NewEncoder(w).Encode(map[string]string{"code": code, "message": message})
		return
	}
	request := r.Clone(r.Context())
	request.Header = r.Header.Clone()
	request.Header.Del("X-Local-Parent")
	request.Header.Del("X-Local-Family")
	request = request.WithContext(identity.WithPrincipal(request.Context(), principal))
	b.next.ServeHTTP(w, request)
}

func (b *boundary) authenticate(r *http.Request) (identity.Principal, int) {
	deny := func(status int) (identity.Principal, int) { return identity.Principal{}, status }
	authorization := r.Header.Get("Authorization")
	var token *oidc.IDToken
	var err error
	bearer := authorization != ""
	if bearer {
		if !strings.HasPrefix(authorization, "Bearer ") {
			return deny(401)
		}
		token, err = b.access.Verify(r.Context(), strings.TrimPrefix(authorization, "Bearer "))
	} else {
		session, e := r.Cookie("__Host-session")
		if e != nil {
			return deny(401)
		}
		if r.Method != "GET" && r.Method != "HEAD" && r.Header.Get("Origin") != b.config.BaseURL {
			return deny(403)
		}
		token, err = b.id.Verify(r.Context(), session.Value)
	}
	if err != nil || token.Subject == "" {
		return deny(401)
	}
	var claims struct {
		Use           string `json:"token_use"`
		Client        string `json:"client_id"`
		Email         string `json:"email"`
		EmailVerified bool   `json:"email_verified"`
	}
	if token.Claims(&claims) != nil {
		return deny(401)
	}
	if bearer && (claims.Use != "access" || (claims.Client != b.config.ClientID && claims.Client != b.config.AppClientID)) {
		return deny(401)
	}
	if !bearer && (claims.Use != "id" || !claims.EmailVerified) {
		return deny(401)
	}
	api := strings.HasPrefix(r.URL.Path, "/api/")
	if !api {
		if _, ok := b.config.Subjects[token.Subject]; !ok {
			return deny(403)
		}
	}
	email := strings.ToLower(strings.TrimSpace(claims.Email))
	var name, picture string
	if bearer {
		info, status := b.profile(r.Context(), authorization, token)
		if status != 0 {
			return deny(status)
		}
		email, name, picture = info.Email, info.Name, info.Picture
	}
	if !api {
		if email != strings.ToLower(b.config.Subjects[token.Subject]) {
			return deny(403)
		}
		return identity.Principal{}, 0
	}
	group := ""
	accountScope := r.URL.Path == "/api/v1/profile" || r.URL.Path == "/api/v1/parents" ||
		r.URL.Path == "/api/v1/profile/residence" || r.URL.Path == "/api/v1/profile/policy-acceptance" || r.URL.Path == "/api/v1/location-options"
	if !accountScope && !strings.HasPrefix(r.URL.Path, "/api/v1/groups") && !strings.HasPrefix(r.URL.Path, "/api/v1/invitations") {
		values := r.Header.Values("X-Group-ID")
		if len(values) > 1 {
			return deny(400)
		}
		group = r.Header.Get("X-Group-ID")
	}
	principal, err := b.config.Users.Resolve(r.Context(), token.Subject, email, group)
	if err != nil {
		if errors.Is(err, identity.ErrNotFound) {
			return deny(404)
		}
		return deny(503)
	}
	principal.Name, principal.Picture = name, picture
	if err := b.config.Users.RememberName(r.Context(), principal); err != nil {
		return deny(503)
	}
	return principal, 0
}

// profile returns the verified Cognito profile for an access token, reusing a recent lookup for the same token.
func (b *boundary) profile(ctx context.Context, authorization string, token *oidc.IDToken) (userInfo, int) {
	if cached, ok := b.userInfo.get(authorization); ok {
		return cached, 0
	}
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	request, err := http.NewRequestWithContext(ctx, "GET", b.config.Domain+"/oauth2/userInfo", nil)
	if err != nil {
		return userInfo{}, 503
	}
	request.Header.Set("Authorization", authorization)
	response, err := b.client.Do(request)
	if err != nil {
		return userInfo{}, 503
	}
	defer response.Body.Close()
	if response.StatusCode == 401 {
		return userInfo{}, 401
	}
	if response.StatusCode != 200 {
		return userInfo{}, 503
	}
	var raw struct {
		Subject  string          `json:"sub"`
		Name     string          `json:"name"`
		Picture  string          `json:"picture"`
		Email    string          `json:"email"`
		Verified json.RawMessage `json:"email_verified"`
	}
	if json.NewDecoder(io.LimitReader(response.Body, 65536)).Decode(&raw) != nil || raw.Subject != token.Subject {
		return userInfo{}, 401
	}
	if verified := string(raw.Verified) == "true" || string(raw.Verified) == `"true"`; !verified || raw.Email == "" {
		return userInfo{}, 401
	}
	info := userInfo{Name: raw.Name, Picture: raw.Picture, Email: strings.ToLower(strings.TrimSpace(raw.Email))}
	b.userInfo.put(authorization, info, token.Expiry)
	return info, 0
}

func cookie(w http.ResponseWriter, name, value string, maxAge int) {
	http.SetCookie(w, &http.Cookie{Name: "__Host-" + name, Value: value, Path: "/", HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode, MaxAge: maxAge})
}
func (b *boundary) login(w http.ResponseWriter, r *http.Request) {
	state, verifier, nonce := rand.Text(), oauth2.GenerateVerifier(), rand.Text()
	cookie(w, "state", state, 300)
	cookie(w, "verifier", verifier, 300)
	cookie(w, "nonce", nonce, 300)
	http.Redirect(w, r, b.oauth.AuthCodeURL(state, oauth2.S256ChallengeOption(verifier), oauth2.SetAuthURLParam("nonce", nonce), oauth2.SetAuthURLParam("identity_provider", "Google")), 302)
}
func (b *boundary) callback(w http.ResponseWriter, r *http.Request) {
	state, e1 := r.Cookie("__Host-state")
	verifier, e2 := r.Cookie("__Host-verifier")
	nonce, e3 := r.Cookie("__Host-nonce")
	cookie(w, "state", "", -1)
	cookie(w, "verifier", "", -1)
	cookie(w, "nonce", "", -1)
	if e1 != nil || e2 != nil || e3 != nil || state.Value == "" || subtle.ConstantTimeCompare([]byte(state.Value), []byte(r.URL.Query().Get("state"))) != 1 || r.URL.Query().Get("code") == "" {
		http.Error(w, "Sign-in expired. Return to /login.", 400)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	tokens, err := b.oauth.Exchange(ctx, r.URL.Query().Get("code"), oauth2.VerifierOption(verifier.Value))
	if err != nil {
		http.Error(w, "Sign-in failed. Return to /login.", 401)
		return
	}
	raw, ok := tokens.Extra("id_token").(string)
	if !ok {
		http.Error(w, "Sign-in failed", 401)
		return
	}
	id, err := b.id.Verify(ctx, raw)
	if err != nil {
		http.Error(w, "Sign-in failed", 401)
		return
	}
	var claims struct {
		Nonce         string `json:"nonce"`
		Use           string `json:"token_use"`
		EmailVerified bool   `json:"email_verified"`
		Email         string `json:"email"`
	}
	if id.Claims(&claims) != nil || claims.Nonce != nonce.Value || claims.Use != "id" || !claims.EmailVerified {
		http.Error(w, "Sign-in failed", 401)
		return
	}
	if allowed, ok := b.config.Subjects[id.Subject]; !ok || !strings.EqualFold(allowed, claims.Email) {
		http.Error(w, "This account has no development access.", 403)
		return
	}
	cookie(w, "session", raw, int(time.Until(id.Expiry).Seconds()))
	http.Redirect(w, r, "/", 303)
}
