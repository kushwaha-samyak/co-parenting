package family

import (
	"context"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
)

// ReadMessages exposes storage failures to the transport boundary.
func (s *Store) ReadMessages(ctx context.Context, family string) ([]message.Message, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return s.List(family), nil
}

// ReadDocuments returns the current reviewed library.
func (s *Store) ReadDocuments(ctx context.Context, family string) (contract.DocumentLibrary, error) {
	if err := ctx.Err(); err != nil {
		return contract.DocumentLibrary{}, err
	}
	return s.Documents(family), nil
}

// Preview checks the draft against the authoritative applied rules.
func (s *Store) Preview(ctx context.Context, family, subject, body string) (message.CheckResult, error) {
	if err := ctx.Err(); err != nil {
		return message.CheckResult{}, err
	}
	return s.Check(family, subject, body), nil
}

// ReadCareMonth projects the current reviewed rules.
func (s *Store) ReadCareMonth(ctx context.Context, family, month string) (contract.CareMonth, error) {
	if err := ctx.Err(); err != nil {
		return contract.CareMonth{}, err
	}
	return s.CareMonth(family, month)
}
