package observability

import (
	"context"
	"errors"
	"log/slog"
)

// SafeLambda keeps exception text, panic values and partial output out of runtime diagnostics.
func SafeLambda[I, O any](operation string, next func(context.Context, I) (O, error)) func(context.Context, I) (O, error) {
	return func(ctx context.Context, input I) (result O, err error) {
		defer func() {
			failure := ""
			if recover() != nil {
				failure = "panic"
			} else if err != nil {
				failure = "error"
			}
			if failure != "" {
				var empty O
				result = empty
				err = errors.New("operation could not be confirmed")
				slog.ErrorContext(ctx, "invocation "+failure, "operation", operation)
			}
		}()
		return next(ctx, input)
	}
}
