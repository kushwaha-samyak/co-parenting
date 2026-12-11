package care

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"sort"
	"strings"
	"time"
)

// Change is an explicitly agreed care interval, separate from reviewed source rules.
type Change struct {
	Start, End time.Time
	Parent     contract.Parent
	Label      string
}

func (s schedule) withChanges(changes []Change) (schedule, error) {
	for _, change := range changes {
		if !change.End.After(change.Start) || strings.TrimSpace(change.Label) == "" || (change.Parent != contract.Alex && change.Parent != contract.Jordan) {
			return schedule{}, ErrInvalid
		}
		s.changes = append(s.changes, interval{start: change.Start, end: change.End, parent: change.Parent, title: change.Label})
	}
	sort.Slice(s.changes, func(i, j int) bool { return s.changes[i].start.Before(s.changes[j].start) })
	for i := 1; i < len(s.changes); i++ {
		if s.changes[i].start.Before(s.changes[i-1].end) {
			return schedule{}, ErrInvalid
		}
	}
	return s, nil
}
