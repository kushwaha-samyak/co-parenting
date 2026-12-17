package family

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/care"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

var ErrEventInvitation = errors.New("event invitation needs current parent and calendar review")

var ErrEventReview = errors.New("event concerns require review")

var ErrCalendarInput = errors.New("invalid calendar input")

type storedEvent struct {
	Family string                 `json:"family"`
	Event  contract.CalendarEvent `json:"event"`
}
type calendarCommand struct {
	Family      string          `json:"family"`
	Actor       string          `json:"actor"`
	Key         string          `json:"key"`
	Operation   string          `json:"operation"`
	PayloadHash string          `json:"payloadHash"`
	Result      json.RawMessage `json:"result"`
}

func replayCalendar[T any](s *Store, family, actor, key, operation string, payload []byte) (*T, string, error) {
	hash := sha256.Sum256(payload)
	digest := hex.EncodeToString(hash[:])
	if s.spentElsewhere(family, actor, key, ledgerCalendar) {
		return nil, "", message.ErrConflict
	}
	command := s.findCalendarCommand(family, actor, key)
	if command == nil {
		return nil, digest, nil
	}
	if command.Operation != operation || command.PayloadHash != digest {
		return nil, "", message.ErrConflict
	}
	var result T
	if err := json.Unmarshal(command.Result, &result); err != nil {
		return nil, "", err
	}
	return &result, digest, nil
}
func calendarCommandResult[T any](family, actor, key, operation, hash string, result T) (calendarCommand, error) {
	data, err := json.Marshal(result)
	return calendarCommand{Family: family, Actor: actor, Key: key, Operation: operation, PayloadHash: hash, Result: data}, err
}
func (s *Store) calendarNow() time.Time {
	if s.clock != nil {
		return s.clock().Truncate(time.Microsecond)
	}
	return time.Now().Truncate(time.Microsecond)
}
func calendarIdentity(family, actor, key string) bool {
	return family != "" && strings.TrimSpace(actor) != "" && len(actor) <= 128 && strings.TrimSpace(key) != "" && len(key) <= 128
}
func calendarID() (string, error) {
	id := make([]byte, 16)
	if _, err := rand.Read(id); err != nil {
		return "", err
	}
	return hex.EncodeToString(id), nil
}

var eventKinds = map[contract.EventKind]bool{"School": true, "Reminder": true, "Health": true, "Travel": true, "Activities": true, "Handover": true, "Other": true}

func validateEvent(input contract.EventInput) error {
	invited := input.InviteParents != nil && *input.InviteParents
	if input.InvitationMode != nil && (*input.InvitationMode != "app" && *input.InvitationMode != "calendar" || !invited) {
		return ErrEventInvitation
	}
	if invited {
		if input.InvitedParentId == nil || *input.InvitedParentId == "" {
			return ErrEventInvitation
		}
		if appEventInvitation(input) {
			if input.InvitedParentEmail != nil || input.Time != "" && input.DurationMinutes == nil {
				return ErrEventInvitation
			}
		} else if input.InvitedParentEmail == nil || *input.InvitedParentEmail == "" || len(*input.InvitedParentEmail) > 254 || strings.ContainsAny(*input.InvitedParentEmail, "\r\n") || !strings.Contains(*input.InvitedParentEmail, "@") {
			return ErrEventInvitation
		}
	} else if input.InvitedParentId != nil || input.InvitedParentEmail != nil {
		return ErrEventInvitation
	}

	if input.DurationMinutes != nil && (input.Time == "" || *input.DurationMinutes < 1 || *input.DurationMinutes > 1440) {
		return ErrCalendarInput
	}
	if !validTravelChecklist(input) || !validItinerary(input) {
		return ErrCalendarInput
	}
	if !eventKinds[input.Kind] || strings.TrimSpace(input.Title) == "" || utf8.RuneCountInString(input.Title) > 200 || utf8.RuneCountInString(input.Notes) > 4000 || utf8.RuneCountInString(input.Destination) > 200 || len(input.Timezone) > 80 {
		return ErrCalendarInput
	}
	if input.Participant != "alex" && input.Participant != "jordan" && input.Participant != "both" && input.Participant != "child" {
		return ErrCalendarInput
	}
	clock := input.Time
	if clock == "" {
		clock = "12:00"
	}
	start, err := care.ResolveWallTime(input.Date, clock, input.Timezone)
	if err != nil {
		return ErrCalendarInput
	}
	end, err := care.ResolveWallTime(input.EndDate, "12:00", input.Timezone)
	if err != nil || input.EndDate < input.Date || end.Sub(start) > 366*24*time.Hour {
		return ErrCalendarInput
	}
	if input.Kind == "Travel" {
		if input.Time != "" || strings.TrimSpace(input.Destination) == "" || (input.TravelScope != "within_state" && input.TravelScope != "interstate" && input.TravelScope != "overseas") {
			return ErrCalendarInput
		}
	} else if input.EndDate != input.Date || input.Destination != "" || input.TravelScope != "" || input.ItineraryShared {
		return ErrCalendarInput
	}
	return nil
}
func (s *Store) eventReview(family string, input contract.EventInput) (contract.EventReview, error) {
	if err := validateEvent(input); err != nil {
		return contract.EventReview{}, err
	}
	if appEventInvitation(input) {
		expires, err := invitationExpiry(input)
		if err != nil || !s.calendarNow().Before(expires) {
			return contract.EventReview{}, ErrEventInvitationExpired
		}
	}
	review := contract.EventReview{Concerns: []string{}}
	if input.Kind != "Travel" {
		return review, nil
	}
	document := s.appliedDocument(family)
	if document == nil {
		review.Concerns = append(review.Concerns, "No parenting document is applied. This event does not establish travel permission or consent.")
	} else {
		review.DocumentID = document.ID
		rules := document.Rules
		zone, _ := time.LoadLocation(rules.Timezone)
		today, _ := time.Parse(time.DateOnly, s.calendarNow().In(zone).Format(time.DateOnly))
		departure, _ := time.Parse(time.DateOnly, input.Date)
		if input.TravelScope == "interstate" && int(departure.Sub(today).Hours()/24) < rules.TravelNoticeDays {
			review.Concerns = append(review.Concerns, "Your applied document requires "+strconv.Itoa(rules.TravelNoticeDays)+" days of notice for interstate travel.")
		}
		if input.TravelScope == "interstate" && rules.InterstateItineraryRequired && !input.ItineraryShared {
			review.Concerns = append(review.Concerns, "Your applied document requires interstate stay details and an itinerary to be shared.")
		}
		if input.TravelScope == "overseas" && rules.OverseasConsentRequired {
			review.Concerns = append(review.Concerns, "Your applied document requires the other parent’s written consent for overseas travel. Saving an event does not record that consent.")
		}
	}
	review.ConfirmationRequired = len(review.Concerns) > 0
	return review, nil
}

// PreviewEvent explains current travel terms without saving or changing care.
func (s *Store) PreviewEvent(family string, input contract.EventInput) (contract.EventReview, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.eventReview(family, input)
}

// SaveEvent creates a shared calendar record; it never changes care ownership.
func (s *Store) SaveEvent(ctx context.Context, family, actor, key string, input contract.EventInput) (contract.CalendarEvent, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return contract.CalendarEvent{}, err
	}
	if !calendarIdentity(family, actor, key) {
		return contract.CalendarEvent{}, ErrCalendarInput
	}
	input.Title = strings.TrimSpace(input.Title)
	payload, err := json.Marshal(input)
	if err != nil {
		return contract.CalendarEvent{}, err
	}
	prior, hash, err := replayCalendar[contract.CalendarEvent](s, family, actor, key, "event", payload)
	if err != nil {
		return contract.CalendarEvent{}, err
	}
	if prior != nil {
		return *prior, nil
	}
	if input.InviteParents != nil && *input.InviteParents {
		other, invitationErr := s.otherActor(actor)
		if invitationErr != nil || input.InvitedParentId == nil || *input.InvitedParentId != other {
			return contract.CalendarEvent{}, ErrEventInvitation
		}
	}
	review, err := s.eventReview(family, input)
	if err != nil {
		return contract.CalendarEvent{}, err
	}
	if input.Kind == "Travel" && input.CheckedDocumentID != review.DocumentID {
		return contract.CalendarEvent{}, ErrStalePlan
	}
	if review.ConfirmationRequired && !input.Confirmed {
		return contract.CalendarEvent{}, ErrEventReview
	}
	id, err := calendarID()
	if err != nil {
		return contract.CalendarEvent{}, err
	}
	result := contract.CalendarEvent{ID: id, Details: input, CreatedAt: s.calendarNow().UTC().Format(time.RFC3339Nano), CreatedBy: actor, Review: review}
	if appEventInvitation(input) {
		expires, err := invitationExpiry(input)
		if err != nil {
			return contract.CalendarEvent{}, err
		}
		result.Invitation = &contract.EventInvitation{State: "pending", Version: 1, ExpiresAt: expires.Format(time.RFC3339Nano)}
	}
	command, err := calendarCommandResult(family, actor, key, "event", hash, result)
	if err != nil {
		return contract.CalendarEvent{}, err
	}
	next := s.data
	next.Events = append(append([]storedEvent{}, s.data.Events...), storedEvent{Family: family, Event: result})
	next.CalendarCommands = append(append([]calendarCommand{}, s.data.CalendarCommands...), command)
	if err := s.persist(next); err != nil {
		return contract.CalendarEvent{}, err
	}
	s.data = next
	result.Review.Concerns = append([]string{}, result.Review.Concerns...)
	return result, nil
}

// monthRange is the first and last calendar date of a supported YYYY-MM month.
func monthRange(month string) (lower, upper string, err error) {
	first, err := time.Parse("2006-01", month)
	if err != nil || first.Year() < 1900 || first.Year() > 2200 {
		return "", "", ErrCalendarInput
	}
	return first.Format(time.DateOnly), first.AddDate(0, 1, -1).Format(time.DateOnly), nil
}

// Events returns family-scoped records overlapping the requested month.
func (s *Store) Events(family, month string) ([]contract.CalendarEvent, error) {
	lower, upper, err := monthRange(month)
	if err != nil {
		return nil, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	result := []contract.CalendarEvent{}
	for _, stored := range s.data.Events {
		e := stored.Event
		if stored.Family == family && e.Details.Date <= upper && e.Details.EndDate >= lower {
			result = append(result, invitationView(e, s.calendarNow()))
		}
	}
	sort.Slice(result, func(i, j int) bool {
		a, b := result[i], result[j]
		if a.Details.Date != b.Details.Date {
			return a.Details.Date < b.Details.Date
		}
		if a.Details.Time != b.Details.Time {
			return a.Details.Time < b.Details.Time
		}
		return a.ID < b.ID
	})
	return result, nil
}
