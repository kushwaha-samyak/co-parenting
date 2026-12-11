package family

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/care"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"sort"
	"strings"
	"time"
	"unicode/utf8"
)

var (
	ErrSwapNotFound     = errors.New("care request unavailable")
	ErrSwapRecipient    = errors.New("only the request recipient may decide")
	ErrSwapChanged      = errors.New("care request already decided or changed")
	ErrSwapOverlap      = errors.New("care request overlaps another request or agreement")
	ErrSwapExpired      = errors.New("care interval has already started")
	ErrCarePlanRequired = errors.New("apply reviewed care rules before requesting a swap")
)

type storedSwap struct {
	Family string            `json:"family"`
	Swap   contract.CareSwap `json:"swap"`
}

func oppositeParent(actor contract.Parent) contract.Parent {
	if actor == contract.Alex {
		return contract.Jordan
	}
	return contract.Alex
}
func parentLabel(actor contract.Parent) string {
	if actor == contract.Alex {
		return "Alex"
	}
	return "Jordan"
}
func (s *Store) agreedChanges(family string) ([]care.Change, error) {
	changes := []care.Change{}
	for _, stored := range s.data.Swaps {
		swap := stored.Swap
		if stored.Family != family || swap.Status != "agreed" {
			continue
		}
		start, err := time.Parse(time.RFC3339, swap.Start)
		if err != nil {
			return nil, ErrCalendarInput
		}
		end, err := time.Parse(time.RFC3339, swap.End)
		if err != nil {
			return nil, ErrCalendarInput
		}
		changes = append(changes, care.Change{Start: start, End: end, Parent: swap.To, Label: swap.Date})
	}
	return changes, nil
}
func swapWording(input contract.SwapInput, preview contract.SwapPreview) (string, string) {
	return "Care swap: " + input.Date, fmt.Sprintf("Could we change overnight care on %s from %s to %s? %s", input.Date, parentLabel(preview.From), parentLabel(preview.To), input.Reason)
}
func (s *Store) previewSwap(family, actor string, input contract.SwapInput) (contract.SwapPreview, error) {
	if !calendarIdentity(family, actor, "preview") || strings.TrimSpace(input.Reason) == "" || utf8.RuneCountInString(input.Reason) > 4000 {
		return contract.SwapPreview{}, ErrCalendarInput
	}
	recipient, err := s.otherActor(actor)
	if err != nil {
		return contract.SwapPreview{}, err
	}
	document := s.appliedDocument(family)
	if document == nil {
		return contract.SwapPreview{}, ErrCarePlanRequired
	}
	start, err := care.ResolveWallTime(input.Date, "17:00", document.Rules.Timezone)
	if err != nil {
		return contract.SwapPreview{}, ErrCalendarInput
	}
	nextDate := time.Date(start.Year(), start.Month(), start.Day(), 12, 0, 0, 0, time.UTC).AddDate(0, 0, 1).Format(time.DateOnly)
	end, err := care.ResolveWallTime(nextDate, "17:00", document.Rules.Timezone)
	if err != nil {
		return contract.SwapPreview{}, ErrCalendarInput
	}
	if !start.After(s.calendarNow()) {
		return contract.SwapPreview{}, ErrSwapExpired
	}
	for _, stored := range s.data.Swaps {
		prior := stored.Swap
		if stored.Family != family || (prior.Status != "agreed" && !(prior.Status == "requested" && prior.DocumentID == document.ID)) {
			continue
		}
		otherStart, err := time.Parse(time.RFC3339, prior.Start)
		if err != nil {
			return contract.SwapPreview{}, ErrCalendarInput
		}
		otherEnd, err := time.Parse(time.RFC3339, prior.End)
		if err != nil {
			return contract.SwapPreview{}, ErrCalendarInput
		}
		if start.Before(otherEnd) && otherStart.Before(end) {
			return contract.SwapPreview{}, ErrSwapOverlap
		}
	}
	changes, err := s.agreedChanges(family)
	if err != nil {
		return contract.SwapPreview{}, err
	}
	month, err := care.Month(input.Date[:7], document, changes...)
	if err != nil {
		return contract.SwapPreview{}, err
	}
	var from contract.Parent
	for _, day := range month.Days {
		if day.Date == input.Date {
			from = contract.Parent(day.OvernightParent)
		}
	}
	if from != contract.Alex && from != contract.Jordan {
		return contract.SwapPreview{}, ErrCalendarInput
	}
	result := contract.SwapPreview{Start: start.Format(time.RFC3339), End: end.Format(time.RFC3339), From: from, To: oppositeParent(from), Recipient: recipient, NoticeHours: document.Rules.NoticeHours}
	subject, body := swapWording(input, result)
	result.Check = message.Check(subject, body, s.messageRules(family))
	if start.Sub(s.calendarNow()) < time.Duration(document.Rules.NoticeHours)*time.Hour {
		result.Check.Issues = append(result.Check.Issues, contract.Issue{Code: "swap_notice", Category: "Your applied document", Reason: fmt.Sprintf("Your applied document asks for %d hours of notice. This is shorter notice; care changes only if the other parent agrees in writing.", document.Rules.NoticeHours)})
		if !result.Check.Blocked {
			result.Check.ConfirmationRequired = true
			if result.Check.Level == "calm" {
				result.Check.Level = "plan_legal"
			}
		}
	}
	return result, nil
}

// PreviewSwap checks a dated request without changing the schedule or saving a message.
func (s *Store) PreviewSwap(family, actor string, input contract.SwapInput) (contract.SwapPreview, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.previewSwap(family, actor, input)
}

// RequestSwap commits the written request and its pending record together; care is unchanged.
func (s *Store) RequestSwap(ctx context.Context, family, actor, key string, input contract.SwapInput) (contract.CareSwap, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return contract.CareSwap{}, err
	}
	if !calendarIdentity(family, actor, key) {
		return contract.CareSwap{}, ErrCalendarInput
	}
	input.Reason = strings.TrimSpace(input.Reason)
	payload, err := json.Marshal(input)
	if err != nil {
		return contract.CareSwap{}, err
	}
	prior, hash, err := replayCalendar[contract.CareSwap](s, family, actor, key, "swap-request", payload)
	if err != nil {
		return contract.CareSwap{}, err
	}
	if prior != nil {
		return *prior, nil
	}
	preview, err := s.previewSwap(family, actor, input)
	if err != nil {
		return contract.CareSwap{}, err
	}
	if input.CheckedDocumentID != s.data.Applied[family] {
		return contract.CareSwap{}, ErrStalePlan
	}
	if preview.Check.Blocked {
		return contract.CareSwap{}, message.ErrBlocked
	}
	if preview.Check.ConfirmationRequired && !input.Confirmed {
		return contract.CareSwap{}, message.ErrConfirmation
	}
	id, err := calendarID()
	if err != nil {
		return contract.CareSwap{}, err
	}
	at := s.calendarNow()
	subject, body := swapWording(input, preview)
	next, written, err := appendMessage(s.data, family, actor, key, hash, message.Draft{Subject: subject, Body: body, Confirmed: input.Confirmed, CheckedDocumentID: input.CheckedDocumentID}, preview.Check, at)
	if err != nil {
		return contract.CareSwap{}, err
	}
	result := contract.CareSwap{ID: id, Date: input.Date, Reason: input.Reason, Requester: actor, Recipient: preview.Recipient, Start: preview.Start, End: preview.End, From: preview.From, To: preview.To, DocumentID: input.CheckedDocumentID, NoticeHours: preview.NoticeHours, CreatedAt: at.UTC().Format(time.RFC3339Nano), Version: 1, Status: "requested", RequestMessageID: written.ID}
	command, err := calendarCommandResult(family, actor, key, "swap-request", hash, result)
	if err != nil {
		return contract.CareSwap{}, err
	}
	next.Swaps = append(append([]storedSwap{}, s.data.Swaps...), storedSwap{Family: family, Swap: result})
	next.CalendarCommands = append(append([]calendarCommand{}, s.data.CalendarCommands...), command)
	if err := s.persist(next); err != nil {
		return contract.CareSwap{}, err
	}
	s.data = next
	return result, nil
}

// DecideSwap allows only the recipient to commit one decision with its written record.
func (s *Store) DecideSwap(ctx context.Context, family, actor, key, id string, input contract.SwapDecisionInput) (contract.CareSwap, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return contract.CareSwap{}, err
	}
	if !calendarIdentity(family, actor, key) || (input.Decision != "agreed" && input.Decision != "declined") || input.ExpectedVersion < 1 {
		return contract.CareSwap{}, ErrCalendarInput
	}
	payload, err := json.Marshal(input)
	if err != nil {
		return contract.CareSwap{}, err
	}
	operation := "swap-decision:" + id
	prior, hash, err := replayCalendar[contract.CareSwap](s, family, actor, key, operation, payload)
	if err != nil {
		return contract.CareSwap{}, err
	}
	if prior != nil {
		return *prior, nil
	}
	index := -1
	for i, stored := range s.data.Swaps {
		if stored.Family == family && stored.Swap.ID == id {
			index = i
			break
		}
	}
	if index < 0 {
		return contract.CareSwap{}, ErrSwapNotFound
	}
	result := s.data.Swaps[index].Swap
	if string(result.Recipient) != actor {
		return contract.CareSwap{}, ErrSwapRecipient
	}
	if result.Status != "requested" || result.Version != input.ExpectedVersion {
		return contract.CareSwap{}, ErrSwapChanged
	}
	if input.Decision == "agreed" {
		if result.DocumentID != s.data.Applied[family] {
			return contract.CareSwap{}, ErrStalePlan
		}
		start, err := time.Parse(time.RFC3339, result.Start)
		if err != nil {
			return contract.CareSwap{}, ErrCalendarInput
		}
		if !start.After(s.calendarNow()) {
			return contract.CareSwap{}, ErrSwapExpired
		}
	}
	result.Status = contract.CareSwapStatus(input.Decision)
	result.Version++
	subject := "Care swap: " + result.Date
	body := fmt.Sprintf("%s %s the care swap for %s.", parentLabel(s.actorRole(actor)), input.Decision, result.Date)
	if input.Decision == "agreed" {
		body += fmt.Sprintf(" Overnight care changes from %s to %s, from %s until %s.", parentLabel(result.From), parentLabel(result.To), result.Start, result.End)
	} else {
		body += " The original care remains."
	}
	at := s.calendarNow()
	check := message.Check(subject, body, s.messageRules(family))
	next, written, err := appendMessage(s.data, family, actor, key, hash, message.Draft{Subject: subject, Body: body}, check, at)
	if err != nil {
		return contract.CareSwap{}, err
	}
	result.Decision = &contract.SwapDecision{By: actor, At: at.UTC().Format(time.RFC3339Nano), MessageID: written.ID}
	next.Swaps = append([]storedSwap{}, s.data.Swaps...)
	next.Swaps[index] = storedSwap{Family: family, Swap: result}
	command, err := calendarCommandResult(family, actor, key, operation, hash, result)
	if err != nil {
		return contract.CareSwap{}, err
	}
	next.CalendarCommands = append(append([]calendarCommand{}, s.data.CalendarCommands...), command)
	if err := s.persist(next); err != nil {
		return contract.CareSwap{}, err
	}
	s.data = next
	return copySwap(result), nil
}
func copySwap(value contract.CareSwap) contract.CareSwap {
	if value.Decision != nil {
		decision := *value.Decision
		value.Decision = &decision
	}
	return value
}

// Swaps returns detached current requests and decisions for the selected month.
func (s *Store) Swaps(family, month string) ([]contract.CareSwap, error) {
	parsed, err := time.Parse("2006-01", month)
	if err != nil || parsed.Year() < 1900 || parsed.Year() > 2200 {
		return nil, ErrCalendarInput
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	result := []contract.CareSwap{}
	for _, stored := range s.data.Swaps {
		if stored.Family == family && strings.HasPrefix(stored.Swap.Date, month+"-") {
			result = append(result, copySwap(stored.Swap))
		}
	}
	sort.Slice(result, func(i, j int) bool {
		if result[i].Date == result[j].Date {
			return result[i].CreatedAt < result[j].CreatedAt
		}
		return result[i].Date < result[j].Date
	})
	return result, nil
}
