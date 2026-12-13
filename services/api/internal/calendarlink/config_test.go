package calendarlink

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/secretsmanager"
	"testing"
)

type syntheticSecret struct{ payload string }

func (s syntheticSecret) GetSecretValue(context.Context, *secretsmanager.GetSecretValueInput, ...func(*secretsmanager.Options)) (*secretsmanager.GetSecretValueOutput, error) {
	return &secretsmanager.GetSecretValueOutput{SecretString: aws.String(s.payload)}, nil
}
func TestConfigurationCanReuseExistingGoogleCredentialShape(t *testing.T) {
	raw, _ := json.Marshal(map[string]string{"client_id": "synthetic-client", "client_secret": "synthetic-secret", "vaultKey": base64.StdEncoding.EncodeToString(make([]byte, 32))})
	service, err := Configured(t.Context(), nil, syntheticSecret{string(raw)}, "synthetic-secret-reference", "https://app.example.invalid")
	if err != nil || !service.Available() {
		t.Fatal("existing Google credential shape was not accepted", err)
	}
}

func TestConfigurationReusesGoogleDownloadedWebClientWithoutReplacingCredentials(t *testing.T) {
	raw, _ := json.Marshal(map[string]any{"web": map[string]string{"client_id": "synthetic-client", "client_secret": "synthetic-secret"}, "vaultKey": base64.StdEncoding.EncodeToString(make([]byte, 32))})
	service, err := Configured(t.Context(), nil, syntheticSecret{string(raw)}, "synthetic-reference", "https://app.example.invalid")
	if err != nil || !service.Available() {
		t.Fatal("downloaded Google web credential format was rejected", err)
	}
}
