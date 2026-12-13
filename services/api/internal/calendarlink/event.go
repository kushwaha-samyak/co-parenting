package calendarlink

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"time"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/care"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

var ErrInvalid = errors.New("invalid calendar connection input")
var ErrUnavailable = errors.New("calendar connection unavailable")
var ErrReconnect = errors.New("calendar connection needs authorisation")
var ErrAuthority = errors.New("calendar membership changed")
var ErrConflict = errors.New("calendar connection changed")

type EventTime struct {
	Date     string `json:"date,omitempty"`
	DateTime string `json:"dateTime,omitempty"`
	Timezone string `json:"timeZone,omitempty"`
}
type Attendee struct {
	Email string `json:"email"`
}
type ProviderEvent struct {
	Attendees             []Attendee `json:"attendees,omitempty"`
	GuestsCanInviteOthers bool       `json:"guestsCanInviteOthers"`
	GuestsCanModify       bool       `json:"guestsCanModify"`
	ID                    string     `json:"id"`
	Summary               string     `json:"summary"`
	Start                 EventTime  `json:"start"`
	End                   EventTime  `json:"end"`
	Visibility            string     `json:"visibility"`
	Reminders             struct {
		UseDefault bool `json:"useDefault"`
	} `json:"reminders"`
}

// Export creates a minimal one-way projection with a stable provider identity.
func Export(connection, id string, in contract.EventInput, includeTitle bool, duration int) (ProviderEvent, error) {
	hash := sha256.Sum256([]byte(connection + "\x00" + id))
	out := ProviderEvent{ID: hex.EncodeToString(hash[:]), Summary: "Common Ground event", Visibility: "private"}
	if includeTitle {
		out.Summary = in.Title
	}
	if _, err := time.LoadLocation(in.Timezone); err != nil {
		return ProviderEvent{}, ErrInvalid
	}
	if in.Time == "" {
		start, err := time.Parse(time.DateOnly, in.Date)
		if err != nil {
			return ProviderEvent{}, ErrInvalid
		}
		end, err := time.Parse(time.DateOnly, in.EndDate)
		if err != nil || end.Before(start) {
			return ProviderEvent{}, ErrInvalid
		}
		out.Start.Date = in.Date
		out.End.Date = end.AddDate(0, 0, 1).Format(time.DateOnly)
	} else {
		if duration < 1 || duration > 1440 {
			return ProviderEvent{}, ErrInvalid
		}
		start, err := care.ResolveWallTime(in.Date, in.Time, in.Timezone)
		if err != nil {
			return ProviderEvent{}, ErrInvalid
		}
		out.Start = EventTime{DateTime: start.Format(time.RFC3339), Timezone: in.Timezone}
		out.End = EventTime{DateTime: start.Add(time.Duration(duration) * time.Minute).Format(time.RFC3339), Timezone: in.Timezone}
	}
	return out, nil
}
