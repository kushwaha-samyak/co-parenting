package email

import (
	"context"
	"errors"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/sesv2"
	"github.com/aws/aws-sdk-go-v2/service/sesv2/types"
	"github.com/aws/smithy-go"
	"time"
)

type SESClient interface {
	SendEmail(context.Context, *sesv2.SendEmailInput, ...func(*sesv2.Options)) (*sesv2.SendEmailOutput, error)
}
type SES struct{ Client SESClient }

func (s SES) Send(ctx context.Context, m Message) Receipt {
	if s.Client == nil {
		return Receipt{State: Failed, Code: "invalid_configuration"}
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	content := func(v string) *types.Content {
		return &types.Content{Data: aws.String(v), Charset: aws.String("UTF-8")}
	}
	out, err := s.Client.SendEmail(ctx, &sesv2.SendEmailInput{FromEmailAddress: aws.String(m.From), Destination: &types.Destination{ToAddresses: []string{m.To}}, Content: &types.EmailContent{Simple: &types.Message{Subject: content(m.Subject), Body: &types.Body{Text: content(m.Text), Html: content(m.HTML)}}}}, func(o *sesv2.Options) { o.Retryer = aws.NopRetryer{} })
	if err != nil {
		var api smithy.APIError
		if errors.As(err, &api) && api.ErrorFault() == smithy.FaultClient {
			return Receipt{State: Failed, Code: "provider_rejected"}
		}
		return Receipt{State: Unknown, Code: "provider_unknown"}
	}
	if out == nil || out.MessageId == nil || *out.MessageId == "" || len(*out.MessageId) > 256 {
		return Receipt{State: Unknown, Code: "invalid_receipt"}
	}
	return Receipt{State: Accepted, ID: *out.MessageId}
}
