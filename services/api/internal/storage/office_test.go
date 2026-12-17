package storage

import (
	"archive/zip"
	"bytes"
	"context"
	"io"
	"net/http"
	"testing"

	"github.com/aws/aws-sdk-go-v2/aws"
)

func zipOf(t *testing.T, names ...string) []byte {
	t.Helper()
	var out bytes.Buffer
	w := zip.NewWriter(&out)
	for _, name := range names {
		if _, err := w.Create(name); err != nil {
			t.Fatal(err)
		}
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

func compoundOf(names ...string) []byte {
	out := append([]byte("\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"), make([]byte, 504)...)
	for _, name := range names {
		out = append(out, directoryName(name)...)
	}
	return out
}

func TestOfficeFilesAreCheckedByContent(t *testing.T) {
	word := zipOf(t, "[Content_Types].xml", "word/document.xml")
	excel := zipOf(t, "xl/workbook.xml", "[Content_Types].xml")
	many := make([]string, maxZipEntries+1)
	for i := range many {
		many[i] = "word/document.xml"
	}
	many[0] = "[Content_Types].xml"
	for name, test := range map[string]struct {
		declared string
		data     []byte
		want     bool
	}{
		"word":              {wordType, word, true},
		"excel":             {excelType, excel, true},
		"old word":          {oldWordType, compoundOf("Root Entry", "WordDocument"), true},
		"old excel":         {oldExcelType, compoundOf("Root Entry", "Workbook"), true},
		"excel as word":     {wordType, excel, false},
		"word as excel":     {excelType, word, false},
		"plain zip":         {wordType, zipOf(t, "notes.txt"), false},
		"word macros":       {wordType, zipOf(t, "[Content_Types].xml", "word/document.xml", "word/vbaProject.bin"), false},
		"old excel macros":  {oldExcelType, compoundOf("Workbook", "_VBA_PROJECT"), false},
		"old word as excel": {oldExcelType, compoundOf("WordDocument"), false},
		"password locked":   {wordType, compoundOf("EncryptedPackage"), false},
		"cut short":         {wordType, word[:len(word)/2], false},
		"too many entries":  {wordType, zipOf(t, many...), false},
		"program":           {oldWordType, []byte("MZ program"), false},
		"empty":             {excelType, nil, false},
		"not office":        {"text/plain", word, false},
	} {
		t.Run(name, func(t *testing.T) {
			if got := officeMatches(test.declared, test.data); got != test.want {
				t.Fatalf("got %v", got)
			}
		})
	}
}

type roundTrip func(*http.Request) (*http.Response, error)

func (f roundTrip) Do(r *http.Request) (*http.Response, error) { return f(r) }

func TestHeadReadsTheWholeOfficeFileBeforeTrustingItsType(t *testing.T) {
	word := zipOf(t, "[Content_Types].xml", "word/document.xml")
	for _, test := range []struct {
		name string
		data []byte
		want string
	}{{"real", word, wordType}, {"disguised", zipOf(t, "program.exe"), "application/zip"}} {
		t.Run(test.name, func(t *testing.T) {
			cfg := aws.Config{Region: "ap-south-1", Credentials: aws.CredentialsProviderFunc(func(context.Context) (aws.Credentials, error) {
				return aws.Credentials{AccessKeyID: "synthetic-access", SecretAccessKey: "synthetic-secret", Source: "test-only"}, nil
			}), HTTPClient: roundTrip(func(r *http.Request) (*http.Response, error) {
				body, status := test.data, http.StatusOK
				if r.Header.Get("Range") != "" {
					body, status = body[:min(512, len(body))], http.StatusPartialContent
				}
				response := &http.Response{StatusCode: status, ContentLength: int64(len(body)), Header: http.Header{"Content-Type": {wordType}}, Request: r}
				if r.Method == http.MethodHead {
					response.ContentLength, body = int64(len(test.data)), nil
				}
				response.Body = io.NopCloser(bytes.NewReader(body))
				return response, nil
			})}
			object, err := NewS3(cfg, "synthetic-private-bucket").Head(t.Context(), "groups/test/files/synthetic")
			if err != nil || object.DetectedType != test.want || object.ContentType != wordType {
				t.Fatalf("%+v %v", object, err)
			}
		})
	}
}
