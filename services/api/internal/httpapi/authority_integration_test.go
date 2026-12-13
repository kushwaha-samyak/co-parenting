//go:build integration

package httpapi

import (
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/authority"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

func TestReviewHTTPValidatesBothConsentsStrictContractsAndPrivateStaffProjection(t *testing.T) {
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
	pool := testdb.App(t, admin)
	users := identity.New(pool)
	people := []identity.Principal{}
	for _, subject := range []string{"a", "b", "foreign", "reviewer", "approver"} {
		p, err := users.Resolve(t.Context(), "http-authority-"+subject, subject+"@example.test", "")
		if err != nil {
			t.Fatal(err)
		}
		people = append(people, p)
	}
	group, err := users.CreateFamilySetup(t.Context(), people[0].User.Id, "Synthetic family", "family")
	if err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), people[0].User.Id, group.ID, people[1].User.Email, "invite")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := users.Accept(t.Context(), people[1].User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	for i, role := range []string{"reviewer", "approver"} {
		if _, err := admin.Exec(t.Context(), `INSERT INTO authority.reviewer_bindings(user_id,role,appointment_reference) VALUES($1,$2,'synthetic-appointment')`, people[i+3].User.Id, role); err != nil {
			t.Fatal(err)
		}
	}
	people[0].Group = group
	people[1].Group = group
	router, err := NewRouter(family.NewPostgres(pool))
	if err != nil {
		t.Fatal(err)
	}
	if err := AddAuthorityRoutes(router, authority.New(pool, time.Now)); err != nil {
		t.Fatal(err)
	}
	schemas, err := requestSchemas()
	if err != nil {
		t.Fatal(err)
	}
	call := func(who int, method, path string, body any, key, schema string, want int) map[string]any {
		t.Helper()
		encoded, _ := json.Marshal(body)
		req := httptest.NewRequest(method, path, strings.NewReader(string(encoded)))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Idempotency-Key", key)
		if who >= 0 {
			req = req.WithContext(identity.WithPrincipal(req.Context(), people[who]))
		}
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != want {
			t.Fatalf("%s wanted %d received %d: %s", path, want, rec.Code, rec.Body.String())
		}
		var result map[string]any
		if err := json.Unmarshal(rec.Body.Bytes(), &result); err != nil {
			t.Fatal(err)
		}
		if err := schemas[schema].Value.VisitJSON(result); err != nil {
			t.Fatalf("invalid %s wire response: %v", schema, err)
		}
		if who >= 0 && rec.Header().Get("Cache-Control") != "private, no-store" {
			t.Fatal("private response can be cached")
		}
		return result
	}
	call(-1, "GET", "/api/v1/reviewer/reviews", nil, "", "Error", 401)
	policy := call(0, "GET", "/api/v1/authority-policy", nil, "", "AuthorityReviewPolicy", 200)
	input := map[string]any{"consented": true, "policyVersion": policy["version"], "policyHash": policy["contentHash"]}
	path := "/api/v1/families/" + group.ID + "/access-reviews"
	input["parentId"] = people[1].User.Id
	call(0, "POST", path, input, "request", "Error", 400)
	delete(input, "parentId")
	r := call(0, "POST", path, input, "request", "AccessReviewReceipt", 201)
	id, child := r["reviewId"].(string), r["childId"].(string)
	call(2, "GET", "/api/v1/access-reviews/"+id, nil, "", "Error", 404)
	call(0, "GET", "/api/v1/children/"+child, nil, "", "Error", 403)
	consent := map[string]any{"consented": true, "policyVersion": policy["version"], "policyHash": policy["contentHash"], "expectedRevision": 1}
	call(0, "POST", "/api/v1/access-reviews/"+id+"/consent", consent, "self", "Error", 403)
	r = call(1, "POST", "/api/v1/access-reviews/"+id+"/consent", consent, "other", "AccessReviewReceipt", 200)
	claim := map[string]any{"confirmed": true, "expectedRevision": r["revision"], "policyVersion": policy["version"], "policyHash": policy["contentHash"], "duty": "reviewer"}
	r = call(3, "POST", "/api/v1/reviewer/reviews/"+id+"/claim", claim, "claim", "AccessReviewReceipt", 200)
	detail := call(3, "GET", "/api/v1/reviewer/reviews/"+id, nil, "", "StaffAccessReview", 200)
	if len(detail["participants"].([]any)) != 2 {
		t.Fatal("staff missing participants")
	}
	expiry := time.Now().Add(time.Hour).UTC().Format(time.RFC3339)
	proposal := map[string]any{"confirmed": true, "expectedRevision": r["revision"], "decision": "approve_access", "reason": "scope_confirmed", "expiresAt": expiry, "verificationReference": "synthetic-private-evidence-ref", "identityChecked": true, "authorityChecked": true, "contactChecked": true, "jurisdictionChecked": true, "minimisationChecked": true}
	r = call(3, "POST", "/api/v1/reviewer/reviews/"+id+"/proposal", proposal, "proposal", "AccessReviewReceipt", 200)
	parent := call(0, "GET", "/api/v1/access-reviews/"+id, nil, "", "ParentAccessReview", 200)
	raw, _ := json.Marshal(parent)
	if strings.Contains(string(raw), "evidence") || strings.Contains(string(raw), people[3].User.Id) {
		t.Fatal("staff evidence or identity leaked to parent")
	}
	claim["duty"] = "approver"
	claim["expectedRevision"] = r["revision"]
	r = call(4, "POST", "/api/v1/reviewer/reviews/"+id+"/claim", claim, "approver", "AccessReviewReceipt", 200)
	call(4, "POST", "/api/v1/reviewer/reviews/"+id+"/decision", map[string]any{"confirmed": true, "expectedRevision": r["revision"], "expectedAccessRevision": 0}, "decision", "AccessReviewReceipt", 200)
	childInput := map[string]any{"preferredName": "Synthetic child", "expectedRevision": 0, "accessRevision": 1, "confirmedShare": true, "birthYear": 2020}
	call(0, "PUT", "/api/v1/children/"+child, childInput, "save", "Error", 400)
	delete(childInput, "birthYear")
	call(0, "PUT", "/api/v1/children/"+child, childInput, "save", "ChildProfileReceipt", 200)
	reopened := call(1, "GET", "/api/v1/children/"+child, nil, "", "ReviewedChildProfile", 200)
	if fmt.Sprint(reopened["preferredName"]) != "Synthetic child" {
		t.Fatal("child profile readback missing")
	}
}
