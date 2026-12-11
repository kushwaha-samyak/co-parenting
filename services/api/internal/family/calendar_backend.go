package family

import (
	"context"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

// ReadEvents returns shared events or the caller's cancellation.
func (s *Store) ReadEvents(ctx context.Context, family, month string) ([]contract.CalendarEvent, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return s.Events(family, month)
}

// ReviewEvent evaluates event concerns without committing a change.
func (s *Store) ReviewEvent(ctx context.Context, family string, input contract.EventInput) (contract.EventReview, error) {
	if err := ctx.Err(); err != nil {
		return contract.EventReview{}, err
	}
	return s.PreviewEvent(family, input)
}

// ReadSwaps returns current family-scoped care requests.
func (s *Store) ReadSwaps(ctx context.Context, family, month string) ([]contract.CareSwap, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return s.Swaps(family, month)
}

// ReviewSwap evaluates a dated request without changing care.
func (s *Store) ReviewSwap(ctx context.Context, family, actor string, input contract.SwapInput) (contract.SwapPreview, error) {
	if err := ctx.Err(); err != nil {
		return contract.SwapPreview{}, err
	}
	return s.PreviewSwap(family, actor, input)
}
