package googleidentity

import (
	"context"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/cognitoidentityprovider"
	"testing"
)

type linker struct {
	linked              bool
	source, destination string
}

func (l *linker) AdminGetUser(context.Context, *cognitoidentityprovider.AdminGetUserInput, ...func(*cognitoidentityprovider.Options)) (*cognitoidentityprovider.AdminGetUserOutput, error) {
	return &cognitoidentityprovider.AdminGetUserOutput{Username: aws.String("existing-native-user")}, nil
}
func (l *linker) AdminLinkProviderForUser(ctx context.Context, in *cognitoidentityprovider.AdminLinkProviderForUserInput, _ ...func(*cognitoidentityprovider.Options)) (*cognitoidentityprovider.AdminLinkProviderForUserOutput, error) {
	l.linked = true
	l.source = aws.ToString(in.SourceUser.ProviderAttributeValue)
	l.destination = aws.ToString(in.DestinationUser.ProviderAttributeValue)
	return &cognitoidentityprovider.AdminLinkProviderForUserOutput{}, nil
}
func TestAnyVerifiedGoogleUserCanRegisterButOnlyDocsUsersAreLinked(t *testing.T) {
	for _, email := range []string{"developer@example.test", "ordinary@example.test"} {
		event := events.CognitoEventUserPoolsPreSignup{}
		event.TriggerSource = "PreSignUp_ExternalProvider"
		event.Region = "ap-south-1"
		event.UserPoolID = "ap-south-1_test"
		event.UserName = "Google_google-sub"
		event.Request.UserAttributes = map[string]string{"email": email, "email_verified": "true"}
		client := &linker{}
		out, err := Signup(t.Context(), event, client, map[string]bool{"developer@example.test": true})
		if err != nil || !out.Response.AutoConfirmUser || !out.Response.AutoVerifyEmail {
			t.Fatalf("verified registration rejected: %v", err)
		}
		if client.linked != (email == "developer@example.test") {
			t.Fatal("ordinary user linked to another account")
		}
		if client.linked && (client.source != "google-sub" || client.destination != "existing-native-user") {
			t.Fatal("wrong federation identity linked")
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
