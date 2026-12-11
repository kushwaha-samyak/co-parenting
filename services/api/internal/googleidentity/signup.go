package googleidentity

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/cognitoidentityprovider"
	"github.com/aws/aws-sdk-go-v2/service/cognitoidentityprovider/types"
	"strings"
)

// Linker is the two-operation boundary needed to retain existing developer subjects.
type Linker interface {
	AdminGetUser(context.Context, *cognitoidentityprovider.AdminGetUserInput, ...func(*cognitoidentityprovider.Options)) (*cognitoidentityprovider.AdminGetUserOutput, error)
	AdminLinkProviderForUser(context.Context, *cognitoidentityprovider.AdminLinkProviderForUserInput, ...func(*cognitoidentityprovider.Options)) (*cognitoidentityprovider.AdminLinkProviderForUserOutput, error)
}

// Signup permits verified Google registration and links only the two pre-created docs accounts.
func Signup(ctx context.Context, event events.CognitoEventUserPoolsPreSignup, client Linker, links map[string]bool) (events.CognitoEventUserPoolsPreSignup, error) {
	deny := func() (events.CognitoEventUserPoolsPreSignup, error) {
		return event, errors.New("use a verified Google account to sign in")
	}
	email := strings.ToLower(strings.TrimSpace(event.Request.UserAttributes["email"]))
	if event.TriggerSource == "PreSignUp_AdminCreateUser" && links[email] {
		return event, nil
	}
	provider, subject, ok := strings.Cut(event.UserName, "_")
	if event.TriggerSource != "PreSignUp_ExternalProvider" || !ok || !strings.EqualFold(provider, "Google") || subject == "" || len(subject) > 255 || event.Region != "ap-south-1" || event.Request.UserAttributes["email_verified"] != "true" || email == "" {
		return deny()
	}
	if links[email] {
		user, err := client.AdminGetUser(ctx, &cognitoidentityprovider.AdminGetUserInput{UserPoolId: aws.String(event.UserPoolID), Username: aws.String(email)})
		if err != nil {
			return deny()
		}
		for _, attribute := range user.UserAttributes {
			if aws.ToString(attribute.Name) == "identities" {
				var existing []struct {
					UserID   string `json:"userId"`
					Provider string `json:"providerName"`
				}
				if json.Unmarshal([]byte(aws.ToString(attribute.Value)), &existing) != nil {
					return deny()
				}
				for _, identity := range existing {
					if identity.Provider == "Google" {
						if identity.UserID != subject {
							return deny()
						}
						event.Response.AutoConfirmUser = true
						event.Response.AutoVerifyEmail = true
						return event, nil
					}
				}
			}
		}
		_, err = client.AdminLinkProviderForUser(ctx, &cognitoidentityprovider.AdminLinkProviderForUserInput{UserPoolId: aws.String(event.UserPoolID), DestinationUser: &types.ProviderUserIdentifierType{ProviderName: aws.String("Cognito"), ProviderAttributeValue: user.Username}, SourceUser: &types.ProviderUserIdentifierType{ProviderName: aws.String("Google"), ProviderAttributeName: aws.String("Cognito_Subject"), ProviderAttributeValue: aws.String(subject)}})
		if err != nil {
			return deny()
		}
	}
	event.Response.AutoConfirmUser = true
	event.Response.AutoVerifyEmail = true
	return event, nil
}
