package database

import (
	"context"
	"github.com/jackc/pgx/v5/pgxpool"
	"log/slog"
	"time"
)

// WithInvocationPool releases idle database connections before Lambda freezes.
func WithInvocationPool[I, O any](pool *pgxpool.Pool, next func(context.Context, I) (O, error)) func(context.Context, I) (O, error) {
	return func(ctx context.Context, input I) (O, error) {
		defer func() {
			cleanup, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			// Pool.Reset destroys asynchronously; Lambda can freeze that cleanup.
			for _, conn := range pool.AcquireAllIdle(cleanup) {
				if err := conn.Hijack().Close(cleanup); err != nil {
					slog.Error("database invocation cleanup unavailable")
				}
			}
		}()
		return next(ctx, input)
	}
}
