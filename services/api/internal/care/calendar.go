package care

import (
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

// ErrInvalid indicates ambiguous or unsupported care input.
var ErrInvalid = errors.New("invalid care rules or month")

type interval struct {
	start, end time.Time
	parent     contract.Parent
	title      string
}

type schedule struct {
	changes      []interval
	overrides    []interval
	rules        contract.CareRules
	anchor       time.Time
	location     *time.Location
	hour, minute int
}

func newSchedule(rules contract.CareRules) (schedule, error) {
	if rules.Timezone == "" || rules.Timezone == "Local" || (rules.AnchorParent != contract.Alex && rules.AnchorParent != contract.Jordan) || strings.TrimSpace(rules.HandoverLocation) == "" || utf8.RuneCountInString(rules.HandoverLocation) > 200 || rules.NoticeHours < 1 || rules.NoticeHours > 720 || rules.TravelNoticeDays < 0 || rules.TravelNoticeDays > 365 || rules.InformationNoticeDays < 0 || rules.InformationNoticeDays > 365 || len(rules.Overrides) > 100 {
		return schedule{}, ErrInvalid
	}
	seen := map[int]bool{}
	for _, day := range rules.CallDays {
		if day < 0 || day > 6 || seen[day] {
			return schedule{}, ErrInvalid
		}
		seen[day] = true
	}
	if rules.CallTime != "" || len(rules.CallDays) > 0 {
		if _, err := time.Parse("15:04", rules.CallTime); err != nil {
			return schedule{}, ErrInvalid
		}
	}
	location, err := time.LoadLocation(rules.Timezone)
	if err != nil {
		return schedule{}, ErrInvalid
	}
	anchor, err := time.Parse(time.DateOnly, rules.AnchorDate)
	if err != nil || anchor.Year() < 1900 || anchor.Year() > 2200 {
		return schedule{}, ErrInvalid
	}
	clock, err := time.Parse("15:04", rules.HandoverTime)
	if err != nil {
		return schedule{}, ErrInvalid
	}
	result := schedule{rules: rules, anchor: anchor, location: location, hour: clock.Hour(), minute: clock.Minute()}
	for _, override := range rules.Overrides {
		start, err := time.Parse(time.RFC3339, override.Start)
		if err != nil {
			return schedule{}, ErrInvalid
		}
		end, err := time.Parse(time.RFC3339, override.End)
		if err != nil || !end.After(start) || strings.TrimSpace(override.Title) == "" || utf8.RuneCountInString(override.Title) > 120 || (override.Parent != contract.Alex && override.Parent != contract.Jordan) {
			return schedule{}, ErrInvalid
		}
		result.overrides = append(result.overrides, interval{start: start, end: end, parent: override.Parent, title: override.Title})
	}
	sort.Slice(result.overrides, func(i, j int) bool { return result.overrides[i].start.Before(result.overrides[j].start) })
	for i := 1; i < len(result.overrides); i++ {
		if result.overrides[i].start.Before(result.overrides[i-1].end) {
			return schedule{}, ErrInvalid
		}
	}
	if _, err := wallTime(anchor, rules.HandoverTime, location); err != nil {
		return schedule{}, err
	}
	return result, nil
}

// Validate rejects rules that cannot be projected safely, including recurring DST gaps and folds.
func Validate(rules contract.CareRules) error {
	pattern, err := newSchedule(rules)
	if err != nil {
		return err
	}
	for i := 0; i < 370; i++ {
		day := pattern.anchor.AddDate(0, 0, i)
		if i%7 == 0 {
			if _, err := wallTime(day, rules.HandoverTime, pattern.location); err != nil {
				return err
			}
		}
		for _, weekday := range rules.CallDays {
			if int(day.Weekday()) == weekday {
				if _, err := wallTime(day, rules.CallTime, pattern.location); err != nil {
					return err
				}
			}
		}
	}
	return nil
}

func wallTime(day time.Time, clock string, location *time.Location) (time.Time, error) {
	text := day.Format(time.DateOnly) + " " + clock
	value, err := time.ParseInLocation("2006-01-02 15:04", text, location)
	if err != nil || value.Format("2006-01-02 15:04") != text {
		return time.Time{}, ErrInvalid
	}
	_, offset := value.Zone()
	for _, nearby := range []time.Duration{-48 * time.Hour, 48 * time.Hour} {
		_, otherOffset := value.Add(nearby).Zone()
		alternative := value.Add(time.Duration(offset-otherOffset) * time.Second)
		if !alternative.Equal(value) && alternative.Format("2006-01-02 15:04") == text {
			return time.Time{}, ErrInvalid
		}
	}
	return value, nil
}

func opposite(parent contract.Parent) contract.Parent {
	if parent == contract.Alex {
		return contract.Jordan
	}
	return contract.Alex
}

func ordinal(date time.Time) int64 {
	year, month, day := date.Date()
	return time.Date(year, month, day, 0, 0, 0, 0, time.UTC).Unix() / 86400
}

func (s schedule) owner(instant time.Time) contract.Parent {
	for _, change := range s.changes {
		if !instant.Before(change.start) && instant.Before(change.end) {
			return change.parent
		}
	}
	for _, override := range s.overrides {
		if !instant.Before(override.start) && instant.Before(override.end) {
			return override.parent
		}
	}
	local := instant.In(s.location)
	days := ordinal(local) - ordinal(s.anchor)
	if local.Hour()*60+local.Minute() < s.hour*60+s.minute {
		days--
	}
	week := days / 7
	if days < 0 && days%7 != 0 {
		week--
	}
	if week%2 == 0 {
		return s.rules.AnchorParent
	}
	return opposite(s.rules.AnchorParent)
}

// OwnerAt reports actual care at an instant rather than the night's owner.
func OwnerAt(rules contract.CareRules, instant time.Time, changes ...Change) (contract.Parent, error) {
	schedule, err := newSchedule(rules)
	if err != nil {
		return "", err
	}
	schedule, err = schedule.withChanges(changes)
	if err != nil {
		return "", err
	}
	return schedule.owner(instant), nil
}

// OvernightOn reports the parent with care overnight on one date, matching Month's per-day projection.
func OvernightOn(document *contract.ParentingDocument, date string, changes ...Change) (contract.Parent, error) {
	day, err := time.Parse(time.DateOnly, date)
	if err != nil || day.Year() < 1900 || day.Year() > 2200 || document == nil {
		return "", ErrInvalid
	}
	pattern, err := newSchedule(document.Rules)
	if err != nil {
		return "", err
	}
	if pattern, err = pattern.withChanges(changes); err != nil {
		return "", err
	}
	midnight := time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, pattern.location)
	return pattern.owner(midnight.AddDate(0, 0, 1).Add(-time.Nanosecond)), nil
}

// Month projects reviewed care without changing stored rules.
func Month(month string, document *contract.ParentingDocument, changes ...Change) (contract.CareMonth, error) {
	first, err := time.Parse("2006-01", month)
	if err != nil || first.Year() < 1900 || first.Year() > 2200 {
		return contract.CareMonth{}, ErrInvalid
	}
	result := contract.CareMonth{Month: month, Days: []contract.CareDay{}, Handovers: []contract.Handover{}, Calls: []contract.CareCall{}}
	if document == nil && len(changes) > 0 {
		return contract.CareMonth{}, ErrInvalid
	}
	var pattern schedule
	if document != nil {
		pattern, err = newSchedule(document.Rules)
		if err != nil {
			return contract.CareMonth{}, err
		}
		pattern, err = pattern.withChanges(changes)
		if err != nil {
			return contract.CareMonth{}, err
		}
		first = time.Date(first.Year(), first.Month(), 1, 0, 0, 0, 0, pattern.location)
		result.DocumentID = document.ID
		result.Timezone = document.Rules.Timezone
	}
	for day := first; day.Month() == first.Month(); day = day.AddDate(0, 0, 1) {
		cell := contract.CareDay{Date: day.Format(time.DateOnly)}
		if document != nil {
			parent := pattern.owner(day.AddDate(0, 0, 1).Add(-time.Nanosecond))
			cell.OvernightParent = string(parent)
			if parent == contract.Alex {
				result.AlexNights++
			} else {
				result.JordanNights++
			}

			for _, weekday := range document.Rules.CallDays {
				if weekday != int(day.Weekday()) {
					continue
				}
				at, err := wallTime(day, document.Rules.CallTime, pattern.location)
				if err != nil {
					return contract.CareMonth{}, fmt.Errorf("call time: %w", ErrInvalid)
				}
				result.Calls = append(result.Calls, contract.CareCall{At: at.Format(time.RFC3339), Parent: opposite(pattern.owner(at))})
			}
		}
		result.Days = append(result.Days, cell)
	}
	if document != nil {
		candidates := []time.Time{}
		end := first.AddDate(0, 1, 0)
		for day := first; day.Before(end); day = day.AddDate(0, 0, 1) {
			if (ordinal(day)-ordinal(pattern.anchor))%7 == 0 {
				at, err := wallTime(day, document.Rules.HandoverTime, pattern.location)
				if err != nil {
					return contract.CareMonth{}, err
				}
				candidates = append(candidates, at)
			}
		}
		for _, override := range append(append([]interval{}, pattern.overrides...), pattern.changes...) {
			for _, at := range []time.Time{override.start, override.end} {
				if !at.Before(first) && at.Before(end) {
					candidates = append(candidates, at)
				}
			}
		}
		sort.Slice(candidates, func(i, j int) bool { return candidates[i].Before(candidates[j]) })
		var previous time.Time
		for _, at := range candidates {
			if at.Equal(previous) {
				continue
			}
			previous = at
			from, to := pattern.owner(at.Add(-time.Nanosecond)), pattern.owner(at)
			if from == to {
				continue
			}
			source := "Normal pattern"
			for _, override := range pattern.overrides {
				if at.Equal(override.start) || at.Equal(override.end) {
					source = "Reviewed override · " + override.title
					break
				}
			}
			for _, change := range pattern.changes {
				if at.Equal(change.start) || at.Equal(change.end) {
					source = "Agreed swap · " + change.title
				}
			}
			result.Handovers = append(result.Handovers, contract.Handover{At: at.In(pattern.location).Format(time.RFC3339), From: from, To: to, Location: document.Rules.HandoverLocation, Source: source})
		}
	}
	return result, nil
}
