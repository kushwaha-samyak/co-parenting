package delivery

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/sfn"
	sfntypes "github.com/aws/aws-sdk-go-v2/service/sfn/types"
	"github.com/aws/aws-sdk-go-v2/service/sns"
	"testing"
)

type snsProbe struct{ input *sns.PublishInput }

func (p *snsProbe) Publish(ctx context.Context, in *sns.PublishInput, opt ...func(*sns.Options)) (*sns.PublishOutput, error) {
	p.input = in
	return &sns.PublishOutput{MessageId: aws.String("published")}, nil
}
func TestSNSMessagesContainOnlyReferencesAndStablePartitionIdentity(t *testing.T) {
	probe := &snsProbe{}
	broker := SNS{Client: probe, TopicARN: "topic"}
	work := Work{EventID: "42", Attempt: 3}
	if err := broker.Publish(t.Context(), work, "workspace"); err != nil {
		t.Fatal(err)
	}
	var value map[string]any
	if err := json.Unmarshal([]byte(aws.ToString(probe.input.Message)), &value); err != nil {
		t.Fatal(err)
	}
	if len(value) != 2 || value["eventId"] != "42" || value["attempt"] != float64(3) || aws.ToString(probe.input.MessageGroupId) != "workspace" || aws.ToString(probe.input.MessageDeduplicationId) != "event-42-attempt-3" {
		t.Fatalf("unexpected message metadata: %v", value)
	}
}

type sfnProbe struct {
	inputs []*sfn.StartExecutionInput
	err    error
}

func (p *sfnProbe) StartExecution(ctx context.Context, in *sfn.StartExecutionInput, opt ...func(*sfn.Options)) (*sfn.StartExecutionOutput, error) {
	p.inputs = append(p.inputs, in)
	return &sfn.StartExecutionOutput{}, p.err
}
func TestQueueStarterUsesStableExecutionNameAndReportsPoisonMessages(t *testing.T) {
	probe := &sfnProbe{}
	starter := Starter{Client: probe, StateMachineARN: "machine", QueueARN: "queue"}
	input := events.SQSEvent{Records: []events.SQSMessage{{MessageId: "ok", EventSource: "aws:sqs", EventSourceARN: "queue", Body: `{"eventId":"42","attempt":3}`}, {MessageId: "poison", EventSource: "aws:sqs", EventSourceARN: "queue", Body: `{"eventId":"42","attempt":3,"actor":"forged"}`}}}
	result := starter.Handle(t.Context(), input)
	if len(probe.inputs) != 1 || aws.ToString(probe.inputs[0].Name) != "event-42-attempt-3" || len(result.BatchItemFailures) != 1 || result.BatchItemFailures[0].ItemIdentifier != "poison" {
		t.Fatalf("queue processing=%+v", result)
	}
	for _, failure := range []error{&sfntypes.ExecutionAlreadyExists{}, errors.New("unavailable")} {
		probe.err = failure
		result = starter.Handle(t.Context(), events.SQSEvent{Records: input.Records[:1]})
		expected := 1
		if _, ok := failure.(*sfntypes.ExecutionAlreadyExists); ok {
			expected = 0
		}
		if len(result.BatchItemFailures) != expected {
			t.Fatal("unknown start outcome was acknowledged unsafely")
		}
	}
	input.Records[0].EventSourceARN = "foreign"
	probe.inputs = nil
	if result = starter.Handle(t.Context(), events.SQSEvent{Records: input.Records[:1]}); len(probe.inputs) != 0 || len(result.BatchItemFailures) != 1 {
		t.Fatal("foreign queue accepted")
	}
}
