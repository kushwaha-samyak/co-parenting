package httpapi

import (
	"encoding/json"
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers/legacy"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

func TestReviewedDocumentHTTPFlowChangesCalendarAndSendChecks(t *testing.T) {
	router := testRouter(t)
	specification, err := openapi3.NewLoader().LoadFromData([]byte(contract.Specification))
	if err != nil {
		t.Fatal(err)
	}
	if err := specification.Validate(t.Context()); err != nil {
		t.Fatal(err)
	}
	contractRouter, err := legacy.NewRouter(specification)
	if err != nil {
		t.Fatal(err)
	}
	request := func(method, path, body, key string, status int) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, "http://127.0.0.1:8080"+path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Local-Parent", "alex")
		req.Header.Set("Idempotency-Key", key)
		route, params, err := contractRouter.FindRoute(req)
		if err != nil {
			t.Fatal(err)
		}
		validation := &openapi3filter.RequestValidationInput{Request: req, Route: route, PathParams: params}
		if err := openapi3filter.ValidateRequest(t.Context(), validation); err != nil {
			t.Fatalf("request contract: %v", err)
		}
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != status {
			t.Fatalf("%s %s: %d, want %d: %s", method, path, rec.Code, status, rec.Body.String())
		}
		response := &openapi3filter.ResponseValidationInput{RequestValidationInput: validation, Status: rec.Code, Header: rec.Header(), Options: &openapi3filter.Options{IncludeResponseStatus: true}}
		response.SetBodyBytes(rec.Body.Bytes())
		if err := openapi3filter.ValidateResponse(t.Context(), response); err != nil {
			t.Fatalf("response contract: %v", err)
		}
		return rec
	}
	raw, err := os.ReadFile("../../testdata/reviewed-plan.json")
	if err != nil {
		t.Fatal(err)
	}
	saved := request("POST", "/api/v1/documents", string(raw), "review", 201)
	var result contract.DocumentResult
	if err := json.Unmarshal(saved.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	reference := request("GET", "/api/v1/documents", "", "", 200)
	var library contract.DocumentLibrary
	if err := json.Unmarshal(reference.Body.Bytes(), &library); err != nil {
		t.Fatal(err)
	}
	if library.AppliedDocumentID != "" || library.Revision != 1 {
		t.Fatalf("reference applied itself: %+v", library)
	}
	request("POST", "/api/v1/documents/"+result.Document.ID+"/apply", `{"confirmed":true,"expectedRevision":1}`, "apply", 200)
	calendar := request("GET", "/api/v1/care-calendar?month=2026-12", "", "", 200)
	var month contract.CareMonth
	if err := json.Unmarshal(calendar.Body.Bytes(), &month); err != nil {
		t.Fatal(err)
	}
	if month.DocumentID != result.Document.ID || month.AlexNights != 14 || len(month.Handovers) != 4 {
		t.Fatalf("care = %+v", month)
	}
	request("POST", "/api/v1/messages", `{"subject":"Swap","body":"Could we swap tomorrow?","confirmed":true}`, "stale", 409)
	preview := request("POST", "/api/v1/message-checks", `{"subject":"Swap","body":"Could we swap tomorrow?"}`, "", 200)
	var check contract.CheckResult
	if err := json.Unmarshal(preview.Body.Bytes(), &check); err != nil {
		t.Fatal(err)
	}
	if check.DocumentID != result.Document.ID || !strings.Contains(check.Issues[0].Reason, "72 hours") {
		t.Fatalf("check = %+v", check)
	}
	draft := contract.Draft{Subject: "Swap", Body: "Could we swap tomorrow?", CheckedDocumentID: result.Document.ID}
	body, err := json.Marshal(draft)
	if err != nil {
		t.Fatal(err)
	}
	request("POST", "/api/v1/messages", string(body), "unconfirmed", 409)
	draft.Confirmed = true
	body, err = json.Marshal(draft)
	if err != nil {
		t.Fatal(err)
	}
	sent := request("POST", "/api/v1/messages", string(body), "confirmed", 201)
	var message contract.Message
	if err := json.Unmarshal(sent.Body.Bytes(), &message); err != nil {
		t.Fatal(err)
	}
	if message.Check.DocumentID != result.Document.ID || message.Body != draft.Body {
		t.Fatalf("sent = %+v", message)
	}
}

func TestDocumentHTTPRejectsMalformedAndUnreviewedInput(t *testing.T) {
	fixture, err := os.ReadFile("../../testdata/reviewed-plan.json")
	if err != nil {
		t.Fatal(err)
	}
	raw := string(fixture)
	for _, scenario := range []struct {
		name, body string
		status     int
	}{
		{"duplicate nested rule", strings.Replace(raw, `"noticeHours": 72,`, `"noticeHours": 72, "noticeHours": 48,`, 1), 400},
		{"unknown nested authority", strings.Replace(raw, `"noticeHours": 72,`, `"noticeHours": 72, "actor": "jordan",`, 1), 400},
		{"missing confirmation", strings.Replace(raw, `"confirmed": true,`, ``, 1), 400},
		{"explicitly unreviewed", strings.Replace(raw, `"confirmed": true,`, `"confirmed": false,`, 1), 409},
		{"null rules", `{"kind":"plan","title":"Test","signedDate":"2026-12-01","sourceText":"Test","confirmed":true,"apply":true,"expectedRevision":0,"rules":null}`, 400},
		{"oversized body", `{"sourceText":"` + strings.Repeat("x", 200001) + `"}`, 413},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			router := testRouter(t)
			req := httptest.NewRequest("POST", "/api/v1/documents", strings.NewReader(scenario.body))
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("X-Local-Parent", "alex")
			req.Header.Set("Idempotency-Key", "test")
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, req)
			if rec.Code != scenario.status {
				t.Fatalf("status %d, want %d: %s", rec.Code, scenario.status, rec.Body.String())
			}
			get := httptest.NewRequest("GET", "/api/v1/documents", nil)
			get.Header.Set("X-Local-Parent", "alex")
			saved := httptest.NewRecorder()
			router.ServeHTTP(saved, get)
			var library contract.DocumentLibrary
			if err := json.Unmarshal(saved.Body.Bytes(), &library); err != nil {
				t.Fatal(err)
			}
			if len(library.Documents) != 0 || library.Revision != 0 {
				t.Fatal("rejected input changed library")
			}
		})
	}
}
