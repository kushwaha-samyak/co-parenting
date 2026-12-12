package observability

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"strings"
	"testing"
)

func TestLambdaBoundaryDoesNotSerializePrivateErrorsOrPartialResults(t *testing.T) {
	for _, mode := range []string{"error", "panic"} {
		t.Run(mode, func(t *testing.T) {
			var logs bytes.Buffer
			prior := slog.Default()
			slog.SetDefault(slog.New(slog.NewJSONHandler(&logs, nil)))
			t.Cleanup(func() { slog.SetDefault(prior) })
			handler := SafeLambda("delivery", func(context.Context, string) (string, error) {
				private := errors.New("private-parent@example.test private-child-name synthetic-access-token")
				if mode == "panic" {
					panic(private)
				}
				return "private-partial-result", private
			})
			result, err := handler(t.Context(), "private-input")
			if result != "" || err == nil {
				t.Fatal("failed invocation disclosed partial output or appeared successful")
			}
			output, _ := json.Marshal(map[string]any{"result": result, "errorMessage": err.Error()})
			if strings.Contains(string(output)+logs.String(), "private-") || strings.Contains(string(output)+logs.String(), "synthetic-access-token") {
				t.Fatal("runtime boundary disclosed private invocation data")
			}
			var event map[string]any
			if json.Unmarshal(logs.Bytes(), &event) != nil || event["operation"] != "delivery" || event["msg"] != "invocation "+mode {
				t.Fatal("missing structured operational diagnostic")
			}
		})
	}
}

func TestLambdaBoundaryPreservesSuccessfulResultsAndCancellationFailure(t *testing.T) {
	handler := SafeLambda("delivery", func(ctx context.Context, in int) (int, error) { return in + 1, ctx.Err() })
	result, err := handler(t.Context(), 41)
	if result != 42 || err != nil {
		t.Fatal("successful invocation changed")
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	result, err = handler(ctx, 41)
	if result != 0 || err == nil {
		t.Fatal("cancelled invocation appeared successful")
	}
}
