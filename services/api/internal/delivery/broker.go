package delivery

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/sfn"
	sfntypes "github.com/aws/aws-sdk-go-v2/service/sfn/types"
	"github.com/aws/aws-sdk-go-v2/service/sns"
	"io"
	"strings"
	"time"
)

func executionName(w Work) string { return fmt.Sprintf("event-%s-attempt-%d", w.EventID, w.Attempt) }
func decode(body string, target any) error {
	if len(body) > 4096 {
		return errors.New("invalid event")
	}
	decoder := json.NewDecoder(strings.NewReader(body))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(target); err != nil {
		return errors.New("invalid event")
	}
	if decoder.Decode(new(any)) != io.EOF {
		return errors.New("invalid event")
	}
	return nil
}

type snsClient interface {
	Publish(context.Context, *sns.PublishInput, ...func(*sns.Options)) (*sns.PublishOutput, error)
}

// SNS publishes references into the private, encrypted FIFO topic.
type SNS struct {
	Client   snsClient
	TopicARN string
}

func (s SNS) Publish(ctx context.Context, w Work, group string) error {
	if !w.Valid() || group == "" {
		return errors.New("invalid event")
	}
	data, err := json.Marshal(w)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	output, err := s.Client.Publish(ctx, &sns.PublishInput{TopicArn: aws.String(s.TopicARN), Message: aws.String(string(data)), MessageGroupId: aws.String(group), MessageDeduplicationId: aws.String(executionName(w))})
	if err != nil || output == nil || aws.ToString(output.MessageId) == "" {
		return errors.New("event publish unavailable")
	}
	return nil
}

type Publisher interface {
	Publish(context.Context, Work, string) error
}

// Dispatch releases database locks before calling AWS; an uncertain publish is safely replayable.
func (s *Store) Dispatch(ctx context.Context, publisher Publisher) (int, error) {
	items, err := s.Claim(ctx, 20)
	if err != nil {
		return 0, err
	}
	count := 0
	var failures []error
	for _, item := range items {
		if err := publisher.Publish(ctx, item.Work, item.GroupID); err != nil {
			failures = append(failures, errors.New("event publish deferred"))
			if err = s.Fail(ctx, item.Work, "publish_failed"); err != nil {
				failures = append(failures, errors.New("event lease retained for recovery"))
			}
			continue
		}
		count++
	}
	return count, errors.Join(failures...)
}

type stateClient interface {
	StartExecution(context.Context, *sfn.StartExecutionInput, ...func(*sfn.Options)) (*sfn.StartExecutionOutput, error)
}

// Starter acknowledges transport work only after a durable execution exists.
type Starter struct {
	Client                    stateClient
	StateMachineARN, QueueARN string
}

func (s Starter) Handle(ctx context.Context, input events.SQSEvent) events.SQSEventResponse {
	result := events.SQSEventResponse{BatchItemFailures: []events.SQSBatchItemFailure{}}
	failed := false
	for _, record := range input.Records {
		var work Work
		if failed || record.EventSource != "aws:sqs" || record.EventSourceARN != s.QueueARN || decode(record.Body, &work) != nil || !work.Valid() {
			failed = true
			result.BatchItemFailures = append(result.BatchItemFailures, events.SQSBatchItemFailure{ItemIdentifier: record.MessageId})
			continue
		}
		body, _ := json.Marshal(work)
		call, cancel := context.WithTimeout(ctx, 5*time.Second)
		_, err := s.Client.StartExecution(call, &sfn.StartExecutionInput{StateMachineArn: aws.String(s.StateMachineARN), Name: aws.String(executionName(work)), Input: aws.String(string(body))})
		cancel()
		var duplicate *sfntypes.ExecutionAlreadyExists
		if err != nil && !errors.As(err, &duplicate) {
			failed = true
			result.BatchItemFailures = append(result.BatchItemFailures, events.SQSBatchItemFailure{ItemIdentifier: record.MessageId})
		}
	}
	return result
}

// Command is accepted only by private AWS invocations, never an HTTP API.
type Command struct {
	Action  string `json:"action"`
	EventID string `json:"eventId,omitempty"`
	Attempt int    `json:"attempt,omitempty"`
}
type Outcome struct {
	Active     bool `json:"active"`
	Dispatched int  `json:"dispatched,omitempty"`
}

func (s *Store) Handle(ctx context.Context, input json.RawMessage, publisher Publisher) (Outcome, error) {
	var command Command
	var result Outcome
	if decode(string(input), &command) != nil {
		return result, errors.New("invalid workflow command")
	}
	work := Work{EventID: command.EventID, Attempt: command.Attempt}
	var err error
	switch command.Action {
	case "dispatch":
		result.Dispatched, err = s.Dispatch(ctx, publisher)
	case "deliver":
		result.Active, err = s.Deliver(ctx, work)
	case "confirm":
		err = s.Confirm(ctx, work)
	case "failed":
		err = s.Fail(ctx, work, "workflow_failed")
	case "redrive":
		err = s.Redrive(ctx, command.EventID)
	default:
		return result, errors.New("invalid workflow action")
	}
	if err != nil {
		return Outcome{}, errors.New("workflow storage or transport unavailable")
	}
	return result, nil
}
