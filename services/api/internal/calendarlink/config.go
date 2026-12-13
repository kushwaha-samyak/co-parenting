package calendarlink

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/url"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/secretsmanager"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/oauth2"
)

type SecretReader interface {
	GetSecretValue(context.Context, *secretsmanager.GetSecretValueInput, ...func(*secretsmanager.Options)) (*secretsmanager.GetSecretValueOutput, error)
}

// Configured loads optional provider credentials without exposing them in runtime configuration or diagnostics.
func Configured(ctx context.Context, pool *pgxpool.Pool, secrets SecretReader, arn, base string) (*Service, error) {
	if arn == "" {
		return nil, nil
	}
	value, err := secrets.GetSecretValue(ctx, &secretsmanager.GetSecretValueInput{SecretId: aws.String(arn)})
	if err != nil || value == nil || value.SecretString == nil {
		return nil, ErrUnavailable
	}
	var config struct {
		ClientID           string `json:"clientId"`
		LegacyClientID     string `json:"client_id"`
		LegacyClientSecret string `json:"client_secret"`
		Web                struct {
			ClientID     string `json:"client_id"`
			ClientSecret string `json:"client_secret"`
		} `json:"web"`
		ClientSecret    string `json:"clientSecret"`
		VaultKey        string `json:"vaultKey"`
		ExpoAccessToken string `json:"expoAccessToken"`
	}
	if json.Unmarshal([]byte(*value.SecretString), &config) != nil {
		return nil, ErrUnavailable
	}
	if config.ClientID == "" && config.ClientSecret == "" {
		if config.LegacyClientID != "" || config.LegacyClientSecret != "" {
			config.ClientID = config.LegacyClientID
			config.ClientSecret = config.LegacyClientSecret
		} else {
			config.ClientID = config.Web.ClientID
			config.ClientSecret = config.Web.ClientSecret
		}
	}
	if config.ClientID == "" || config.ClientSecret == "" {
		return nil, ErrUnavailable
	}
	target, err := url.Parse(base)
	if err != nil || target.Scheme != "https" || target.Host == "" || target.User != nil || target.RawQuery != "" || target.Fragment != "" {
		return nil, ErrUnavailable
	}
	key, err := base64.StdEncoding.DecodeString(config.VaultKey)
	if err != nil {
		return nil, ErrUnavailable
	}
	vault, err := NewVault(key)
	if err != nil {
		return nil, err
	}
	google := Google{OAuth: oauth2.Config{ClientID: config.ClientID, ClientSecret: config.ClientSecret, RedirectURL: base + "/calendar/callback", Scopes: []string{CalendarScope}, Endpoint: oauth2.Endpoint{AuthURL: "https://accounts.google.com/o/oauth2/v2/auth", TokenURL: "https://oauth2.googleapis.com/token", AuthStyle: oauth2.AuthStyleInParams}}}
	return New(pool, vault, google, ExpoPush{AccessToken: config.ExpoAccessToken}), nil
}
