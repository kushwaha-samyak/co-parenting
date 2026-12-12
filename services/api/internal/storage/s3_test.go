package storage

import (
	"context"
	"github.com/aws/aws-sdk-go-v2/aws"
	"net/url"
	"testing"
)

func TestDownloadSignsPrivateObjectForTenMinutes(t *testing.T) {
	cfg := aws.Config{Region: "ap-south-1", Credentials: aws.CredentialsProviderFunc(func(context.Context) (aws.Credentials, error) {
		return aws.Credentials{AccessKeyID: "synthetic-access", SecretAccessKey: "synthetic-secret", Source: "test-only"}, nil
	})}
	signed, err := NewS3(cfg, "synthetic-private-bucket").Download(t.Context(), "groups/test/files/synthetic")
	if err != nil {
		t.Fatal(err)
	}
	link, err := url.Parse(signed)
	if err != nil {
		t.Fatal(err)
	}
	if link.Scheme != "https" || link.Query().Get("X-Amz-Expires") != "600" || link.Query().Get("X-Amz-Signature") == "" || link.Query().Get("response-content-disposition") != "attachment" {
		t.Fatal("download did not produce a ten-minute signed attachment URL")
	}
}
