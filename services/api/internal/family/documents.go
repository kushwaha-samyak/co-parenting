package family

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"maps"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/care"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

var (
	ErrReviewRequired  = errors.New("explicit document review required")
	ErrRevision        = errors.New("document library revision changed")
	ErrInvalidDocument = errors.New("invalid document")
	ErrNotFound        = errors.New("document not found")
	ErrStalePlan       = errors.New("applied document changed")
)

type documentCommand struct {
	Family      string                  `json:"family"`
	Actor       string                  `json:"actor"`
	Key         string                  `json:"key"`
	Operation   string                  `json:"operation"`
	PayloadHash string                  `json:"payloadHash"`
	Result      contract.DocumentResult `json:"result"`
}

func (s *Store) replayDocument(family, actor, key, operation string, payload []byte) (*contract.DocumentResult, string, error) {
	if s.calendarKeyUsed(family, actor, key) {
		return nil, "", message.ErrConflict
	}
	digest := sha256.Sum256(payload)
	hash := hex.EncodeToString(digest[:])
	for _, entry := range s.data.Entries {
		if entry.Family == family && entry.Key == actor+":"+key {
			return nil, "", message.ErrConflict
		}
	}
	for _, command := range s.data.Commands {
		if command.Family != family || command.Actor != actor || command.Key != key {
			continue
		}
		if command.Operation != operation || command.PayloadHash != hash {
			return nil, "", message.ErrConflict
		}
		result := command.Result
		result.Document = copyDocument(result.Document)
		return &result, hash, nil
	}
	return nil, hash, nil
}

type storedDocument struct {
	Family   string                     `json:"family"`
	Document contract.ParentingDocument `json:"document"`
}

func copyDocument(value contract.ParentingDocument) contract.ParentingDocument {
	value.Rules.CallDays = slices.Clone(value.Rules.CallDays)
	value.Rules.Overrides = slices.Clone(value.Rules.Overrides)
	return value
}

// Documents returns reviewed versions only within the selected family.
func (s *Store) Documents(family string) contract.DocumentLibrary {
	s.mu.Lock()
	defer s.mu.Unlock()
	result := contract.DocumentLibrary{Documents: []contract.ParentingDocument{}, AppliedDocumentID: s.data.Applied[family], Revision: s.data.Revisions[family]}
	for _, entry := range s.data.Documents {
		if entry.Family != family {
			continue
		}
		document := copyDocument(entry.Document)
		document.Status = contract.Reference
		if document.ID == result.AppliedDocumentID {
			document.Status = contract.Applied
		}
		result.Documents = append(result.Documents, document)
	}
	return result
}

// SaveDocument retains the parent's explicitly reviewed source and rules as a new version.
func (s *Store) SaveDocument(ctx context.Context, family, actor, key string, input contract.DocumentInput) (contract.DocumentResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return contract.DocumentResult{}, err
	}
	input.Title = strings.TrimSpace(input.Title)
	payload, err := json.Marshal(input)
	if err != nil {
		return contract.DocumentResult{}, err
	}
	prior, hash, err := s.replayDocument(family, actor, key, "create", payload)
	if err != nil {
		return contract.DocumentResult{}, err
	}
	if prior != nil {
		return *prior, nil
	}
	if !input.Confirmed {
		return contract.DocumentResult{}, ErrReviewRequired
	}
	if input.ExpectedRevision != s.data.Revisions[family] {
		return contract.DocumentResult{}, ErrRevision
	}
	signed, err := time.Parse(time.DateOnly, input.SignedDate)
	if err != nil || signed.Year() < 1900 || signed.Year() > 2200 || input.Title == "" || utf8.RuneCountInString(input.Title) > 200 || strings.TrimSpace(input.SourceText) == "" || utf8.RuneCountInString(input.SourceText) > 32000 || (input.Kind != contract.Plan && input.Kind != contract.Orders && input.Kind != contract.Mediation) || family == "" || (actor != "alex" && actor != "jordan") || strings.TrimSpace(key) == "" || len(key) > 128 {
		return contract.DocumentResult{}, ErrInvalidDocument
	}
	if err := care.Validate(input.Rules); err != nil {
		return contract.DocumentResult{}, err
	}
	id := make([]byte, 16)
	if _, err := rand.Read(id); err != nil {
		return contract.DocumentResult{}, err
	}
	version := 1
	for _, entry := range s.data.Documents {
		if entry.Family == family && entry.Document.Kind == input.Kind {
			version++
		}
	}
	document := copyDocument(contract.ParentingDocument{ID: hex.EncodeToString(id), Kind: input.Kind, Title: input.Title, SignedDate: input.SignedDate, SourceText: input.SourceText, Rules: input.Rules, ReviewedAt: time.Now().UTC().Format(time.RFC3339Nano), ReviewedBy: contract.Parent(actor), Version: version, Status: contract.Reference})
	next := s.data
	next.Documents = append(append([]storedDocument{}, s.data.Documents...), storedDocument{Family: family, Document: document})
	next.Revisions = maps.Clone(s.data.Revisions)
	if input.Apply {
		next.Applied = maps.Clone(s.data.Applied)
		next.Applied[family] = document.ID
		document.Status = contract.Applied
	}
	next.Revisions[family]++
	result := contract.DocumentResult{Document: copyDocument(document), Revision: next.Revisions[family]}
	next.Commands = append(append([]documentCommand{}, s.data.Commands...), documentCommand{Family: family, Actor: actor, Key: key, Operation: "create", PayloadHash: hash, Result: result})
	if err := s.persist(next); err != nil {
		return contract.DocumentResult{}, err
	}
	s.data = next
	result.Document = copyDocument(result.Document)
	return result, nil
}

func (s *Store) appliedDocument(family string) *contract.ParentingDocument {
	id := s.data.Applied[family]
	for _, entry := range s.data.Documents {
		if entry.Family == family && entry.Document.ID == id {
			document := copyDocument(entry.Document)
			return &document
		}
	}
	return nil
}

func (s *Store) messageRules(family string) *message.CareRules {
	document := s.appliedDocument(family)
	if document == nil {
		return nil
	}
	return &message.CareRules{DocumentID: document.ID, NoticeHours: document.Rules.NoticeHours, TravelNoticeDays: document.Rules.TravelNoticeDays, InterstateItineraryRequired: document.Rules.InterstateItineraryRequired, OverseasConsentRequired: document.Rules.OverseasConsentRequired, NoChildMessenger: document.Rules.NoChildMessenger}
}

// Check previews the currently applied reviewed rules; Send rechecks under the same lock.
func (s *Store) Check(family, subject, body string) message.CheckResult {
	s.mu.Lock()
	defer s.mu.Unlock()
	return message.Check(subject, body, s.messageRules(family))
}

// CareMonth derives care without mutating the reviewed document or its versions.
func (s *Store) CareMonth(family, month string) (contract.CareMonth, error) {
	s.mu.Lock()
	document := s.appliedDocument(family)
	changes, err := s.agreedChanges(family)
	s.mu.Unlock()
	if err != nil {
		return contract.CareMonth{}, err
	}
	return care.Month(month, document, changes...)
}

// ApplyDocument replaces the applied reference only after explicit review of current state.
func (s *Store) ApplyDocument(ctx context.Context, family, actor, key, id string, input contract.ApplyDocumentInput) (contract.DocumentResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return contract.DocumentResult{}, err
	}
	if family == "" || (actor != "alex" && actor != "jordan") || strings.TrimSpace(key) == "" || len(key) > 128 {
		return contract.DocumentResult{}, ErrInvalidDocument
	}
	payload, err := json.Marshal(input)
	if err != nil {
		return contract.DocumentResult{}, err
	}
	operation := "apply:" + id
	prior, hash, err := s.replayDocument(family, actor, key, operation, payload)
	if err != nil {
		return contract.DocumentResult{}, err
	}
	if prior != nil {
		return *prior, nil
	}
	var selected *contract.ParentingDocument
	for _, entry := range s.data.Documents {
		if entry.Family == family && entry.Document.ID == id {
			value := copyDocument(entry.Document)
			selected = &value
			break
		}
	}
	if selected == nil {
		return contract.DocumentResult{}, ErrNotFound
	}
	if !input.Confirmed {
		return contract.DocumentResult{}, ErrReviewRequired
	}
	if input.ExpectedRevision != s.data.Revisions[family] {
		return contract.DocumentResult{}, ErrRevision
	}
	next := s.data
	next.Applied = maps.Clone(s.data.Applied)
	next.Applied[family] = id
	next.Revisions = maps.Clone(s.data.Revisions)
	if s.data.Applied[family] != id {
		next.Revisions[family]++
	}
	selected.Status = contract.Applied
	result := contract.DocumentResult{Document: *selected, Revision: next.Revisions[family]}
	next.Commands = append(append([]documentCommand{}, s.data.Commands...), documentCommand{Family: family, Actor: actor, Key: key, Operation: operation, PayloadHash: hash, Result: result})
	if err := s.persist(next); err != nil {
		return contract.DocumentResult{}, err
	}
	s.data = next
	result.Document = copyDocument(result.Document)
	return result, nil
}
