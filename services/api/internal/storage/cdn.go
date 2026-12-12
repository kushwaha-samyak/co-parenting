package storage

import (
	"context"
	"crypto"
	"crypto/x509"
	"encoding/pem"
	"errors"
	"net/url"
	"time"

	"github.com/aws/aws-sdk-go-v2/feature/cloudfront/sign"
)

// CDN serves reads from CloudFront; writes and verification stay on the private origin bucket.
type CDN struct {
	Objects
	domain string
	signer *sign.URLSigner
	now    func() time.Time
}

func NewCDN(origin Objects, domain, keyID string, key crypto.Signer) *CDN {
	return &CDN{Objects: origin, domain: domain, signer: sign.NewURLSigner(keyID, key), now: time.Now}
}

func (c *CDN) Download(_ context.Context, key, disposition string) (string, error) {
	if disposition != "inline" && disposition != "attachment" {
		return "", errors.New("file download signing unavailable")
	}
	raw := url.URL{Scheme: "https", Host: c.domain, Path: "/" + key, RawQuery: url.Values{"response-content-disposition": {disposition}}.Encode()}
	signed, err := c.signer.Sign(raw.String(), c.now().Add(downloadLease))
	if err != nil {
		return "", errors.New("file download signing unavailable")
	}
	return signed, nil
}

// ParseSigningKey reads the CloudFront key-pair private key stored as PEM.
func ParseSigningKey(data []byte) (crypto.Signer, error) {
	block, _ := pem.Decode(data)
	if block == nil {
		return nil, errors.New("CDN signing key is not PEM")
	}
	if key, err := x509.ParsePKCS1PrivateKey(block.Bytes); err == nil {
		return key, nil
	}
	parsed, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	signer, ok := parsed.(crypto.Signer)
	if err != nil || !ok {
		return nil, errors.New("CDN signing key is unreadable")
	}
	return signer, nil
}
