package hosted

import (
	"crypto/sha256"
	"embed"
	"encoding/json"
	"fmt"
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/governance"
	"html/template"
	"io/fs"
	"net/http"
	"strings"
)

//go:embed static/*
var assets embed.FS

// Specification derives hosted security from the same canonical business contract.
func Specification(baseURL string) ([]byte, error) {
	spec, err := openapi3.NewLoader().LoadFromData([]byte(contract.Specification))
	if err != nil {
		return nil, err
	}
	spec.Info.Title = "Common Ground development API"
	spec.Info.Description = "Google-authenticated AWS development API. Each user has a private workspace; group access requires current membership. Swagger documentation is restricted separately to two developer accounts. Browser testing uses its HttpOnly session. Native clients use a Cognito access token. Synthetic content only."
	spec.Servers = openapi3.Servers{&openapi3.Server{URL: baseURL}}
	spec.Components.SecuritySchemes = openapi3.SecuritySchemes{
		"CognitoAccessToken":   &openapi3.SecuritySchemeRef{Value: &openapi3.SecurityScheme{Type: "http", Scheme: "bearer", BearerFormat: "JWT"}},
		"DocumentationSession": &openapi3.SecuritySchemeRef{Value: &openapi3.SecurityScheme{Type: "apiKey", In: "cookie", Name: "__Host-session"}},
	}
	spec.Security = openapi3.SecurityRequirements{{"CognitoAccessToken": {}}, {"DocumentationSession": {}}}
	for _, path := range spec.Paths.Map() {
		filtered := openapi3.Parameters{}
		for _, p := range path.Parameters {
			if p.Value.Name != "X-Local-Parent" {
				filtered = append(filtered, p)
			}
		}
		path.Parameters = filtered
		for _, operation := range path.Operations() {
			if operation.Security != nil && len(*operation.Security) == 0 {
				continue
			}
			operation.Parameters = append(operation.Parameters, &openapi3.ParameterRef{Value: &openapi3.Parameter{Name: "X-Group-ID", In: "header", Description: "Optional active group; membership is checked by the server. Defaults to the signed-in user’s private workspace.", Schema: &openapi3.SchemaRef{Value: openapi3.NewStringSchema()}}})
			filtered := openapi3.Parameters{}
			for _, p := range operation.Parameters {
				if p.Value.Name != "X-Local-Parent" {
					filtered = append(filtered, p)
				}
			}
			operation.Parameters = filtered
			for _, code := range []string{"401", "403"} {
				operation.Responses.Set(code, &openapi3.ResponseRef{Value: openapi3.NewResponse().WithDescription("Sign in with an authorized development account.").WithJSONSchemaRef(spec.Components.Schemas["Error"])})
			}
			operation.Description = strings.ReplaceAll(operation.Description, "synthetic local family", "development pilot family")
		}
	}
	for name, parameter := range spec.Components.Parameters {
		if parameter.Value != nil && parameter.Value.Name == "X-Local-Parent" {
			delete(spec.Components.Parameters, name)
		}
	}
	return json.MarshalIndent(spec, "", "  ")
}

// WithDocs serves private, vendored Swagger UI behind the hosted boundary.
func WithDocs(baseURL string, api http.Handler) (http.Handler, error) {
	spec, err := Specification(baseURL)
	if err != nil {
		return nil, err
	}
	static, err := fs.Sub(assets, "static")
	if err != nil {
		return nil, err
	}
	index, err := fs.ReadFile(static, "index.html")
	if err != nil {
		return nil, err
	}
	html := string(index)
	for _, name := range []string{"swagger-ui.css", "swagger-ui-bundle.js", "forms.js", "init.js"} {
		data, err := fs.ReadFile(static, name)
		if err != nil {
			return nil, err
		}
		digest := sha256.Sum256(data)
		html = strings.ReplaceAll(html, "/assets/"+name, fmt.Sprintf("/assets/%s?v=%x", name, digest[:6]))
	}
	mux := http.NewServeMux()
	for _, page := range []string{"about", "join"} {
		name := page
		mux.HandleFunc("GET /"+name, func(w http.ResponseWriter, r *http.Request) { http.ServeFileFS(w, r, static, name+".html") })
	}
	policyTemplate := template.Must(template.New("policy").Parse(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{{.Document.Title}}</title></head><body style="font-family:system-ui;max-width:680px;margin:auto;padding:24px;line-height:1.6;color:#173d32;background:#f7f6ef"><main><h1>{{.Document.Title}}</h1><p>Version {{.Version}}</p>{{range .Document.Sections}}<h2>{{.Title}}</h2><p>{{.Text}}</p>{{end}}<p><small>Content fingerprint: {{.Hash}}</small></p><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/about">About</a></main></body></html>`))
	policies := governance.CurrentPolicies()
	for path, document := range map[string]contract.PolicyDocument{"/privacy": policies.Privacy, "/terms": policies.Terms} {
		mux.HandleFunc("GET "+path, func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			_ = policyTemplate.Execute(w, struct {
				Document      contract.PolicyDocument
				Version, Hash string
			}{document, policies.Version, policies.ContentHash})
		})
	}
	mux.Handle("/api/", api)
	mux.Handle("/healthz", api)
	mux.Handle("/calendar/callback", api)
	mux.HandleFunc("GET /openapi.json", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(spec)
	})
	mux.Handle("/assets/", http.StripPrefix("/assets/", http.FileServerFS(static)))
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Write([]byte(html))
	})
	return mux, nil
}
