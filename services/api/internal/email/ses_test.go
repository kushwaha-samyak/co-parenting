package email

import (
	"context"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/sesv2"
	"testing"
)

type sesCapture struct{ t *testing.T }

func (s sesCapture) SendEmail(_ context.Context, in *sesv2.SendEmailInput, options ...func(*sesv2.Options)) (*sesv2.SendEmailOutput, error) {
	o := sesv2.Options{}
	for _, apply := range options {
		apply(&o)
	}
	if o.Retryer == nil || o.Retryer.MaxAttempts() != 1 {
		s.t.Fatal("SES can repeat ambiguous sends")
	}
	if aws.ToString(in.FromEmailAddress) != "Common Ground <noreply@tesserix.app>" || len(in.Destination.ToAddresses) != 1 || in.Destination.ToAddresses[0] != "recipient@example.test" || aws.ToString(in.Content.Simple.Subject.Data) != "You’re invited to Common Ground" {
		s.t.Fatal("SES message contract changed")
	}
	return &sesv2.SendEmailOutput{MessageId: aws.String("ses-accepted")}, nil
}
func TestSESUsesTheSameInvitationAndDisablesAutomaticRetries(t *testing.T) {
	receipt := (SES{Client: sesCapture{t}}).Send(t.Context(), InvitationV1("invite", "recipient@example.test", "Common Ground <noreply@tesserix.app>", "https://co-parenting-dev.tesserix.app/join"))
	if receipt.State != Accepted || receipt.ID != "ses-accepted" {
		t.Fatalf("receipt=%+v", receipt)
	}
}
