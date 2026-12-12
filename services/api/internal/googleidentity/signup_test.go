package googleidentity

import (
	"context"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/cognitoidentityprovider"
	"github.com/aws/aws-sdk-go-v2/service/cognitoidentityprovider/types"
	"testing"
)

type linker struct {
	linked              bool
	source, destination string
	identities          string
}

func (l *linker) AdminGetUser(context.Context, *cognitoidentityprovider.AdminGetUserInput, ...func(*cognitoidentityprovider.Options)) (*cognitoidentityprovider.AdminGetUserOutput, error) {
	var attributes []types.AttributeType
	if l.identities != "" {
		attributes = append(attributes, types.AttributeType{Name: aws.String("identities"), Value: aws.String(l.identities)})
	}
	return &cognitoidentityprovider.AdminGetUserOutput{Username: aws.String("existing-native-user"), UserAttributes: attributes}, nil
}
func (l *linker) AdminLinkProviderForUser(ctx context.Context, in *cognitoidentityprovider.AdminLinkProviderForUserInput, _ ...func(*cognitoidentityprovider.Options)) (*cognitoidentityprovider.AdminLinkProviderForUserOutput, error) {
	l.linked = true
	l.source = aws.ToString(in.SourceUser.ProviderAttributeValue)
	l.destination = aws.ToString(in.DestinationUser.ProviderAttributeValue)
	return &cognitoidentityprovider.AdminLinkProviderForUserOutput{}, nil
}
func TestVerifiedGoogleRegistrationPreservesExistingSubjectBindings(t *testing.T) {
	for _, email := range []string{"developer@example.test", "ordinary@example.test"} {
		event := events.CognitoEventUserPoolsPreSignup{}
		event.TriggerSource = "PreSignUp_ExternalProvider"
		event.Region = "ap-south-1"
		event.UserPoolID = "ap-south-1_test"
		event.UserName = "Google_google-sub"
		event.Request.UserAttributes = map[string]string{"email": email, "email_verified": "true"}
		client := &linker{identities: `[{"providerName":"Google","userId":"google-sub"}]`}
		out, err := Signup(t.Context(), event, client, map[string]bool{"developer@example.test": true})
		if err != nil || !out.Response.AutoConfirmUser || !out.Response.AutoVerifyEmail {
			t.Fatalf("verified registration rejected: %v", err)
		}
		if client.linked {
			t.Fatal("registration changed an account binding")
		}
	}
}
func TestNativeAndUnverifiedGoogleSignupAreRejected(t *testing.T) {
	for _, source := range []string{"PreSignUp_SignUp", "PreSignUp_ExternalProvider"} {
		event := events.CognitoEventUserPoolsPreSignup{}
		event.TriggerSource = source
		event.Region = "ap-south-1"
		event.UserName = "Google_subject"
		event.Request.UserAttributes = map[string]string{"email": "unknown@example.test", "email_verified": "false"}
		if _, err := Signup(t.Context(), event, &linker{}, map[string]bool{}); err == nil {
			t.Fatal("unverified/native signup accepted")
		}
	}
}

func TestMatchingDeveloperEmailCannotLinkAnUnboundGoogleSubject(t *testing.T) {
	event := events.CognitoEventUserPoolsPreSignup{}
	event.TriggerSource = "PreSignUp_ExternalProvider"
	event.Region = "ap-south-1"
	event.UserPoolID = "ap-south-1_test"
	event.UserName = "Google_unbound-subject"
	event.Request.UserAttributes = map[string]string{"email": "developer@example.test", "email_verified": "true"}
	for name, identities := range map[string]string{
		"missing":            "",
		"empty":              "[]",
		"different subject":  `[{"providerName":"Google","userId":"other-subject"}]`,
		"different provider": `[{"providerName":"Other","userId":"unbound-subject"}]`,
		"malformed":          "not-json",
	} {
		t.Run(name, func(t *testing.T) {
			client := &linker{identities: identities}
			out, err := Signup(t.Context(), event, client, map[string]bool{"developer@example.test": true})
			if err == nil || out.Response.AutoConfirmUser || out.Response.AutoVerifyEmail || client.linked {
				t.Fatal("matching email granted an unbound subject access to the existing account")
			}
		})
	}
}
