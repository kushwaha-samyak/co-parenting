package httpapi

import (
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers/legacy"
)

func TestActualResponsesMatchOpenAPI(t *testing.T) {
	loader := openapi3.NewLoader()
	spec, err := loader.LoadFromFile("../../../../api/openapi.yaml")
	if err != nil {
		t.Fatal(err)
	}
	if err := spec.Validate(t.Context()); err != nil {
		t.Fatal(err)
	}
	contractRouter, err := legacy.NewRouter(spec)
	if err != nil {
		t.Fatal(err)
	}
	router := testRouter(t)
	for _, scenario := range []struct {
		name, method, path, body, key string
		status                        int
	}{
		{"health", "GET", "/healthz", "", "", 200},
		{"calm preview", "POST", "/api/v1/message-checks", `{"subject":"Hat","body":"Please pack the hat"}`, "", 200},
		{"abusive preview", "POST", "/api/v1/message-checks", `{"subject":"Reply","body":"Fuck you"}`, "", 200},
		{"empty list", "GET", "/api/v1/messages", "", "", 200},
		{"sent", "POST", "/api/v1/messages", `{"subject":"Hat","body":"Please pack the hat","confirmed":false}`, "send-1", 201},
		{"replay", "POST", "/api/v1/messages", `{"subject":"Hat","body":"Please pack the hat","confirmed":false}`, "send-1", 201},
		{"changed command", "POST", "/api/v1/messages", `{"subject":"Hat","body":"Changed content","confirmed":false}`, "send-1", 409},
		{"warning", "POST", "/api/v1/messages", `{"subject":"Reply","body":"You are lazy","confirmed":false}`, "warn-1", 409},
		{"blocked", "POST", "/api/v1/messages", `{"subject":"Reply","body":"Fuck you","confirmed":true}`, "block-1", 422},
		{"populated list", "GET", "/api/v1/messages", "", "", 200},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			request := httptest.NewRequest(scenario.method, "http://127.0.0.1:8080"+scenario.path, strings.NewReader(scenario.body))
			request.Header.Set("Content-Type", "application/json")
			request.Header.Set("X-Local-Parent", "alex")
			request.Header.Set("Idempotency-Key", scenario.key)
			route, pathParams, err := contractRouter.FindRoute(request)
			if err != nil {
				t.Fatal(err)
			}
			input := &openapi3filter.RequestValidationInput{Request: request, PathParams: pathParams, Route: route}
			if err := openapi3filter.ValidateRequest(t.Context(), input); err != nil {
				t.Fatalf("request contract: %v", err)
			}
			recorder := httptest.NewRecorder()
			router.ServeHTTP(recorder, request)
			if recorder.Code != scenario.status {
				t.Fatalf("status %d, want %d: %s", recorder.Code, scenario.status, recorder.Body.String())
			}
			response := &openapi3filter.ResponseValidationInput{RequestValidationInput: input, Status: recorder.Code, Header: recorder.Header(), Options: &openapi3filter.Options{IncludeResponseStatus: true}}
			response.SetBodyBytes(recorder.Body.Bytes())
			if err := openapi3filter.ValidateResponse(t.Context(), response); err != nil {
				t.Fatalf("response contract: %v", err)
			}
		})
	}
}

func TestPanicResponseMatchesCanonicalContract(t *testing.T) {
	spec, err := openapi3.NewLoader().LoadFromFile("../../../../api/openapi.yaml")
	if err != nil {
		t.Fatal(err)
	}
	contractRouter, err := legacy.NewRouter(spec)
	if err != nil {
		t.Fatal(err)
	}
	router, err := NewRouter(privatePanicBackend{openLocalStore(t)}, WithLocalActors())
	if err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest("GET", "http://127.0.0.1:8080/api/v1/messages", nil)
	request.Header.Set("X-Local-Parent", "alex")
	route, params, err := contractRouter.FindRoute(request)
	if err != nil {
		t.Fatal(err)
	}
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, request)
	response := &openapi3filter.ResponseValidationInput{
		RequestValidationInput: &openapi3filter.RequestValidationInput{Request: request, PathParams: params, Route: route},
		Status:                 recorder.Code, Header: recorder.Header(), Options: &openapi3filter.Options{IncludeResponseStatus: true},
	}
	response.SetBodyBytes(recorder.Body.Bytes())
	if err := openapi3filter.ValidateResponse(t.Context(), response); err != nil {
		t.Fatalf("panic response contract: %v", err)
	}
}
