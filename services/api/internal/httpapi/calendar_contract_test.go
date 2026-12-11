package httpapi

import (
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers/legacy"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func calendarRequest(t *testing.T, handler http.Handler, method, path, body, key, actor string, status int) *httptest.ResponseRecorder {
	t.Helper()
	specification, err := openapi3.NewLoader().LoadFromData([]byte(contract.Specification))
	if err != nil {
		t.Fatal(err)
	}
	if err := specification.Validate(t.Context()); err != nil {
		t.Fatal(err)
	}
	routes, err := legacy.NewRouter(specification)
	if err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest(method, "http://127.0.0.1:8080"+path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Local-Parent", actor)
	req.Header.Set("Idempotency-Key", key)
	route, params, err := routes.FindRoute(req)
	if err != nil {
		t.Fatal(err)
	}
	input := &openapi3filter.RequestValidationInput{Request: req, Route: route, PathParams: params}
	if status < 400 {
		if err := openapi3filter.ValidateRequest(t.Context(), input); err != nil {
			t.Fatalf("request contract: %v", err)
		}
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != status {
		t.Fatalf("%s %s %s: %d want %d: %s", actor, method, path, rec.Code, status, rec.Body.String())
	}
	output := &openapi3filter.ResponseValidationInput{RequestValidationInput: input, Status: rec.Code, Header: rec.Header(), Options: &openapi3filter.Options{IncludeResponseStatus: true}}
	output.SetBodyBytes(rec.Body.Bytes())
	if err := openapi3filter.ValidateResponse(t.Context(), output); err != nil {
		t.Fatalf("response contract: %v", err)
	}
	return rec
}
