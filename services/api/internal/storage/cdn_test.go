package storage

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"encoding/pem"
	"net/url"
	"strconv"
	"testing"
	"time"
)

type originStub struct{ uploads, heads int }

func (o *originStub) Upload(context.Context, string, string, int64, string) (Ticket, error) {
	o.uploads++
	return Ticket{URL: "https://bucket.example.test/put"}, nil
}
func (o *originStub) Head(context.Context, string) (Object, error) { o.heads++; return Object{}, nil }
func (o *originStub) Download(context.Context, string, string) (string, error) {
	return "https://bucket.example.test/get", nil
}

func TestCDNSignsDownloadsOnItsDomainAndLeavesUploadsOnOrigin(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	origin := &originStub{}
	now := time.Unix(1_800_000_000, 0)
	cdn := NewCDN(origin, "files.example.test", "KEYID123", key)
	cdn.now = func() time.Time { return now }

	signed, err := cdn.Download(t.Context(), "groups/g/files/f", "attachment")
	if err != nil {
		t.Fatal(err)
	}
	link, err := url.Parse(signed)
	if err != nil {
		t.Fatal(err)
	}
	q := link.Query()
	if link.Scheme != "https" || link.Host != "files.example.test" || link.Path != "/groups/g/files/f" {
		t.Fatalf("download left the CDN domain: %s", signed)
	}
	if q.Get("response-content-disposition") != "attachment" || q.Get("Key-Pair-Id") != "KEYID123" || q.Get("Signature") == "" {
		t.Fatalf("missing signed disposition or key: %s", signed)
	}
	if got, _ := strconv.ParseInt(q.Get("Expires"), 10, 64); got != now.Add(downloadLease).Unix() {
		t.Fatalf("lease is %d, want %d", got, now.Add(downloadLease).Unix())
	}
	if _, err := cdn.Upload(t.Context(), "k", "text/plain", 1, "c"); err != nil || origin.uploads != 1 {
		t.Fatal("upload must go to the origin bucket")
	}
	if _, err := cdn.Head(t.Context(), "k"); err != nil || origin.heads != 1 {
		t.Fatal("verification must read the origin bucket")
	}
}

func TestCDNRejectsUnknownDisposition(t *testing.T) {
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	if _, err := NewCDN(&originStub{}, "files.example.test", "K", key).Download(t.Context(), "k", "evil\r\nX: y"); err == nil {
		t.Fatal("unsafe disposition accepted")
	}
}

func TestSigningKeyAcceptsPKCS1AndPKCS8AndRejectsGarbage(t *testing.T) {
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	pkcs8, _ := x509.MarshalPKCS8PrivateKey(key)
	for name, block := range map[string]*pem.Block{
		"pkcs1": {Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(key)},
		"pkcs8": {Type: "PRIVATE KEY", Bytes: pkcs8},
	} {
		if _, err := ParseSigningKey(pem.EncodeToMemory(block)); err != nil {
			t.Errorf("%s: %v", name, err)
		}
	}
	if _, err := ParseSigningKey([]byte("not a key")); err == nil {
		t.Error("garbage accepted")
	}
}
