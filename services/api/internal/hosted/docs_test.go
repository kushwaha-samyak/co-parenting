package hosted

import (
	"github.com/getkin/kin-openapi/openapi3"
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
