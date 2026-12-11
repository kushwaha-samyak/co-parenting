package message

import (
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

var (
	ErrBlocked      = errors.New("message blocked")
	ErrConfirmation = errors.New("confirmation required")
	ErrInvalid      = errors.New("invalid message")
	ErrConflict     = errors.New("command identity conflict")
)

// Draft is the command payload; identity is supplied by the local actor selector.
type Draft = contract.Draft

// Message is an immutable record scoped to one family.
type Message = contract.Message
