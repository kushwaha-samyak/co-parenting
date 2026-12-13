package hosted

import (
	"github.com/getkin/kin-openapi/openapi3"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
)

func TestHostedOpenAPIHasNoSyntheticIdentityHeaderAndRequiresCredentials(t *testing.T) {
	data, err := Specification("https://co-parenting-dev.tesserix.app")
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(data), "X-Local-Parent") {
		t.Fatal("hosted contract accepts untrusted actor selection")
	}
	spec, err := openapi3.NewLoader().LoadFromData(data)
	if err != nil {
		t.Fatal(err)
	}
	if err := spec.Validate(t.Context()); err != nil {
		t.Fatal(err)
	}
	if spec.Servers[0].URL != "https://co-parenting-dev.tesserix.app" || len(spec.Security) != 2 {
		t.Fatal("hosted server or authentication missing")
	}
	for path, item := range spec.Paths.Map() {
		for method, operation := range item.Operations() {
			if (path == "/healthz" || path == "/calendar/callback") && method == http.MethodGet {
				if operation.Security == nil || len(*operation.Security) != 0 {
					t.Fatal("public liveness inherits private API authentication")
				}
				for _, parameter := range operation.Parameters {
					if parameter.Value.Name == "X-Group-ID" {
						t.Fatal("public liveness requests private workspace selection")
					}
				}
				continue
			}
			if operation.Responses.Value("401") == nil || operation.Responses.Value("403") == nil {
				t.Fatalf("missing auth response: %s %s", method, path)
			}
		}
	}
}

func TestHostedOperationsBelongToDocumentedFeatureGroups(t *testing.T) {
	data, err := Specification("https://co-parenting-dev.tesserix.app")
	if err != nil {
		t.Fatal(err)
	}
	spec, err := openapi3.NewLoader().LoadFromData(data)
	if err != nil {
		t.Fatal(err)
	}
	groups := map[string]bool{}
	for _, tag := range spec.Tags {
		groups[tag.Name] = tag.Description != ""
	}
	for path, item := range spec.Paths.Map() {
		for method, operation := range item.Operations() {
			if len(operation.Tags) != 1 || !groups[operation.Tags[0]] {
				t.Errorf("%s %s has no documented feature group: %v", method, path, operation.Tags)
			}
		}
	}
}

func TestDocsLoadVersionedFormAssetsInExecutionOrder(t *testing.T) {
	handler, err := WithDocs("https://api.example.test", http.NotFoundHandler())
	if err != nil {
		t.Fatal(err)
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
	body := rec.Body.String()
	match := regexp.MustCompile(`/assets/(swagger-ui-bundle.js|forms.js|init.js)\?v=[a-f0-9]{12}`).FindAllString(body, -1)
	if len(match) != 3 || !strings.Contains(match[0], "swagger-ui-bundle") || !strings.Contains(match[1], "forms.js") || !strings.Contains(match[2], "init.js") {
		t.Fatalf("missing ordered, versioned form assets: %v", match)
	}
	for _, asset := range match {
		result := httptest.NewRecorder()
		handler.ServeHTTP(result, httptest.NewRequest("GET", asset, nil))
		if result.Code != 200 || !strings.Contains(result.Header().Get("Content-Type"), "javascript") {
			t.Fatalf("asset %s: status=%d type=%q", asset, result.Code, result.Header().Get("Content-Type"))
		}
	}
}
