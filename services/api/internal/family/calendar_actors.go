package family

import (
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

var ErrCalendarParticipants = errors.New("care requests require two current workspace parents")

func (s *Store) actorRole(actor string) contract.Parent {
	if s.parentActors == nil {
		if actor == "alex" || actor == "jordan" {
			return contract.Parent(actor)
		}
		return ""
	}
	for role, subject := range s.parentActors {
		if subject != "" && subject == actor {
			return role
		}
	}
	return ""
}
func (s *Store) otherActor(actor string) (string, error) {
	role := s.actorRole(actor)
	if role == "" {
		return "", ErrCalendarParticipants
	}
	other := oppositeParent(role)
	if s.parentActors == nil {
		return string(other), nil
	}
	recipient := s.parentActors[other]
	if recipient == "" {
		return "", ErrCalendarParticipants
	}
	return recipient, nil
}
