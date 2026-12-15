package family

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/care"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"sort"
	"time"
)

var ErrEventInvitationExpired = errors.New("event invitation expired")
var ErrEventInvitationChanged = errors.New("event invitation changed")
var ErrEventInvitationUnavailable = errors.New("event invitation unavailable")

func appEventInvitation(in contract.EventInput) bool {
	return in.InviteParents != nil && *in.InviteParents && in.InvitationMode != nil && *in.InvitationMode == "app"
}
func invitationExpiry(in contract.EventInput) (time.Time, error) {
	if in.Time != "" {
		if in.DurationMinutes == nil {
			return time.Time{}, ErrCalendarInput
		}
		start, err := care.ResolveWallTime(in.Date, in.Time, in.Timezone)
		return start.Add(time.Duration(*in.DurationMinutes) * time.Minute).UTC(), err
	}
	end, err := time.Parse(time.DateOnly, in.EndDate)
	if err != nil {
		return time.Time{}, ErrCalendarInput
	}
	zone, err := time.LoadLocation(in.Timezone)
	if err != nil {
		return time.Time{}, ErrCalendarInput
	}
	return time.Date(end.Year(), end.Month(), end.Day()+1, 0, 0, 0, 0, zone).UTC(), nil
}

func invitationView(event contract.CalendarEvent, now time.Time) contract.CalendarEvent {
	event.Review.Concerns = append([]string{}, event.Review.Concerns...)
	if event.Invitation != nil {
		copy := *event.Invitation
		expires, err := time.Parse(time.RFC3339Nano, copy.ExpiresAt)
		if copy.State == "pending" && err == nil && !now.Before(expires) {
			copy.State = "expired"
		}
		event.Invitation = &copy
	}
	return event
}

// ReadEventInvitations returns only invitations addressed to this current participant.
func (s *Store) ReadEventInvitations(ctx context.Context, family, actor string) ([]contract.CalendarEvent, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []contract.CalendarEvent{}
	for _, item := range s.data.Events {
		e := item.Event
		if item.Family == family && e.Invitation != nil && e.Details.InvitedParentId != nil && *e.Details.InvitedParentId == actor {
			out = append(out, invitationView(e, s.calendarNow()))
		}
	}
	sort.Slice(out, func(i, j int) bool {
		a, b := out[i], out[j]
		if (a.Invitation.State == "pending") != (b.Invitation.State == "pending") {
			return a.Invitation.State == "pending"
		}
		if a.CreatedAt != b.CreatedAt {
			return a.CreatedAt > b.CreatedAt
		}
		return a.ID > b.ID
	})
	if len(out) > 50 {
		out = out[:50]
	}
	return out, nil
}

// DecideEventInvitation records an ordinary event response, never care or travel consent.
func (s *Store) DecideEventInvitation(ctx context.Context, family, actor, key, id string, in contract.EventInvitationDecisionInput) (contract.CalendarEvent, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return contract.CalendarEvent{}, err
	}
	if !calendarIdentity(family, actor, key) || id == "" || len(id) > 128 || in.Version < 1 || (in.Decision != "accept" && in.Decision != "decline") {
		return contract.CalendarEvent{}, ErrCalendarInput
	}
	index := -1
	for i, item := range s.data.Events {
		if item.Family == family && item.Event.ID == id {
			index = i
			break
		}
	}
	if index < 0 {
		return contract.CalendarEvent{}, ErrEventInvitationUnavailable
	}
	event := s.data.Events[index].Event
	other, err := s.otherActor(actor)
	if err != nil || other != event.CreatedBy || event.Invitation == nil || event.Details.InvitedParentId == nil || *event.Details.InvitedParentId != actor {
		return contract.CalendarEvent{}, ErrEventInvitationUnavailable
	}
	payload, err := json.Marshal(struct {
		EventID string
		Input   contract.EventInvitationDecisionInput
	}{id, in})
	if err != nil {
		return contract.CalendarEvent{}, err
	}
	prior, hash, err := replayCalendar[contract.CalendarEvent](s, family, actor, key, "event_invitation", payload)
	if err != nil {
		return contract.CalendarEvent{}, err
	}
	if prior != nil {
		return *prior, nil
	}
	wanted := contract.EventInvitationAccepted
	if in.Decision == "decline" {
		wanted = contract.EventInvitationDeclined
	}
	if event.Invitation.State == "pending" {
		expires, err := time.Parse(time.RFC3339Nano, event.Invitation.ExpiresAt)
		if err != nil || !s.calendarNow().Before(expires) {
			return contract.CalendarEvent{}, ErrEventInvitationExpired
		}
		if in.Version != event.Invitation.Version {
			return contract.CalendarEvent{}, ErrEventInvitationChanged
		}
		copy := *event.Invitation
		copy.State = wanted
		copy.Version++
		now := s.calendarNow().UTC().Format(time.RFC3339Nano)
		copy.DecidedAt = &now
		event.Invitation = &copy
	} else if event.Invitation.State != wanted {
		return contract.CalendarEvent{}, ErrEventInvitationChanged
	}
	command, err := calendarCommandResult(family, actor, key, "event_invitation", hash, event)
	if err != nil {
		return contract.CalendarEvent{}, err
	}
	next := s.data
	next.Events = append([]storedEvent{}, s.data.Events...)
	next.Events[index].Event = event
	next.CalendarCommands = append(append([]calendarCommand{}, s.data.CalendarCommands...), command)
	if err = s.persist(next); err != nil {
		return contract.CalendarEvent{}, err
	}
	s.data = next
	return invitationView(event, s.calendarNow()), nil
}
