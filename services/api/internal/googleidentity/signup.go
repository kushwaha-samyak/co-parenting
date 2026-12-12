package googleidentity

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/cognitoidentityprovider"
	"strings"
)

// Linker reads the existing provider bindings for pre-created developer subjects.
type Linker interface {
	AdminGetUser(context.Context, *cognitoidentityprovider.AdminGetUserInput, ...func(*cognitoidentityprovider.Options)) (*cognitoidentityprovider.AdminGetUserOutput, error)
}

// Signup permits verified Google registration without linking accounts by email.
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
		return deny()
	}
	event.Response.AutoConfirmUser = true
	event.Response.AutoVerifyEmail = true
	return event, nil
}
