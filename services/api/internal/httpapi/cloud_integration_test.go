//go:build integration

package httpapi

import (
	"encoding/json"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/delivery"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestCloudSessionAndMessageActorComeFromVerifiedContextAndMembership(t *testing.T) {
	pool := testdb.New(t)
	conn, err := pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	pool = testdb.App(t, pool)
	users := identity.New(pool)
	alice, err := users.Resolve(t.Context(), "cloud-alice", "alice@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	bob, err := users.Resolve(t.Context(), "cloud-bob", "bob@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	router, err := NewRouter(family.NewPostgres(pool))
	if err != nil {
		t.Fatal(err)
	}
	AddActivityRoutes(router, delivery.New(pool))
	call := func(p identity.Principal, method, path, body string) *httptest.ResponseRecorder {
		request := httptest.NewRequest(method, path, strings.NewReader(body))
		request = request.WithContext(identity.WithPrincipal(request.Context(), p))
		request.Header.Set("X-Local-Parent", "jordan")
		request.Header.Set("X-Group-ID", alice.Group.ID)
		request.Header.Set("Content-Type", "application/json")
		request.Header.Set("Idempotency-Key", "same-command")
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)
		return response
	}
	if result := call(alice, "GET", "/api/v1/activity", ""); result.Code != 200 || !strings.Contains(result.Body.String(), `"items":[]`) {
		t.Fatalf("activity: %d %s", result.Code, result.Body.String())
	}
	forged := bob
	forged.Group = alice.Group
	if result := call(forged, "GET", "/api/v1/activity", ""); result.Code != 404 {
		t.Fatal("activity accepted forged membership")
	}
	if result := call(alice, "GET", "/api/v1/activity?cursor=bad", ""); result.Code != 400 {
		t.Fatal("invalid cursor accepted")
	}
	session := call(alice, "GET", "/api/v1/session", "")
	var current contract.Session
	if json.Unmarshal(session.Body.Bytes(), &current) != nil || session.Code != 200 || current.User == nil || current.Group == nil || current.User.Id != alice.User.Id || current.Group.ID != alice.Group.ID {
		t.Fatalf("session=%d %s", session.Code, session.Body.String())
	}
	sent := call(alice, "POST", "/api/v1/messages", `{"subject":"Test","body":"Please pack the hat","confirmed":false}`)
	if sent.Code != 201 {
		t.Fatalf("send=%d %s", sent.Code, sent.Body.String())
	}
	var message contract.Message
	if json.Unmarshal(sent.Body.Bytes(), &message) != nil || message.Sender != alice.User.Id {
		t.Fatal("submitted actor replaced verified identity")
	}
	foreign := call(bob, "GET", "/api/v1/messages", "")
	if foreign.Code != 200 || strings.TrimSpace(foreign.Body.String()) != "[]" {
		t.Fatal("private message leaked to another account")
	}
	invite, err := users.Invite(t.Context(), alice.User.Id, alice.Group.ID, bob.User.Email, "share")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := users.Accept(t.Context(), bob.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	shared, err := users.Resolve(t.Context(), bob.User.Id, bob.User.Email, alice.Group.ID)
	if err != nil {
		t.Fatal(err)
	}
	if result := call(shared, "GET", "/api/v1/messages", ""); result.Code != 200 || !strings.Contains(result.Body.String(), message.ID) {
		t.Fatal("accepted member cannot read shared records")
	}
	if err := users.Remove(t.Context(), alice.User.Id, alice.Group.ID, bob.User.Id); err != nil {
		t.Fatal(err)
	}
	if result := call(shared, "GET", "/api/v1/messages", ""); result.Code != 404 {
		t.Fatal("stale request context bypassed revoked membership")
	}
}
