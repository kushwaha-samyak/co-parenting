package message

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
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

type entry struct {
	Family      string  `json:"family"`
	Key         string  `json:"key"`
	PayloadHash string  `json:"payloadHash"`
	Message     Message `json:"message"`
}

// Store serializes local message commits and retains command results together.
// One API process owns this file; it is not a multi-process datastore.
type Store struct {
	mu      sync.Mutex
	path    string
	entries []entry
}

// Open loads the local synthetic message store.
func Open(path string) (*Store, error) {
	store := &Store{path: path, entries: []entry{}}
	content, err := os.ReadFile(path)
	if os.IsNotExist(err) {
		return store, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read message store: %w", err)
	}
	if err := json.Unmarshal(content, &store.entries); err != nil {
		return nil, fmt.Errorf("decode message store: %w", err)
	}
	previous := map[string]string{}
	seen := map[string]bool{}
	for _, entry := range store.entries {
		expected, err := hashEntry(entry)
		if err != nil {
			return nil, err
		}
		identity := entry.Family + ":" + entry.Key
		if entry.Message.Hash != expected || entry.Message.PreviousHash != previous[entry.Family] || seen[identity] {
			return nil, errors.New("message history integrity check rejected store")
		}
		previous[entry.Family] = entry.Message.Hash
		seen[identity] = true
	}
	return store, nil
}

// List returns a detached, family-scoped snapshot.
func (s *Store) List(family string) []Message {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []Message{}
	for _, entry := range s.entries {
		if entry.Family == family {
			out = append(out, detached(entry.Message))
		}
	}
	return out
}

// Send commits the checked message and command identity in one atomic file write.
func (s *Store) Send(ctx context.Context, family, sender, key string, draft Draft) (Message, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return Message{}, err
	}
	draft.Subject = strings.TrimSpace(draft.Subject)
	draft.Body = strings.TrimSpace(draft.Body)
	if draft.Body == "" || utf8.RuneCountInString(draft.Body) > 8000 || utf8.RuneCountInString(draft.Subject) > 200 || family == "" || sender == "" || key == "" || len(key) > 128 {
		return Message{}, ErrInvalid
	}
	payload, err := json.Marshal(draft)
	if err != nil {
		return Message{}, err
	}
	payloadHash := sha256.Sum256(payload)

	for _, entry := range s.entries {
		if entry.Family == family && entry.Key == sender+":"+key {
			if entry.PayloadHash != hex.EncodeToString(payloadHash[:]) {
				return Message{}, ErrConflict
			}
			return detached(entry.Message), nil
		}
	}
	check := Check(draft.Subject, draft.Body, nil)
	if check.Blocked {
		return Message{}, ErrBlocked
	}
	if check.ConfirmationRequired && !draft.Confirmed {
		return Message{}, ErrConfirmation
	}
	id := make([]byte, 16)
	if _, err := rand.Read(id); err != nil {
		return Message{}, fmt.Errorf("generate message identity: %w", err)
	}
	previous := ""
	for _, entry := range s.entries {
		if entry.Family == family {
			previous = entry.Message.Hash
		}
	}
	record := Message{ID: hex.EncodeToString(id), Sender: sender, Subject: draft.Subject, Body: draft.Body, SentAt: time.Now().UTC().Format(time.RFC3339Nano), PreviousHash: previous, Check: Check(draft.Subject, draft.Body, nil)}
	candidate := entry{Family: family, Key: sender + ":" + key, PayloadHash: hex.EncodeToString(payloadHash[:]), Message: record}
	hash, err := hashEntry(candidate)
	if err != nil {
		return Message{}, err
	}
	candidate.Message.Hash = hash
	record = candidate.Message
	next := append(append([]entry{}, s.entries...), candidate)
	if err := s.persist(next); err != nil {
		return Message{}, err
	}
	s.entries = next
	return detached(record), nil
}

func (s *Store) persist(entries []entry) error {
	if err := os.MkdirAll(filepath.Dir(s.path), 0700); err != nil {
		return fmt.Errorf("create message directory: %w", err)
	}
	content, err := json.Marshal(entries)
	if err != nil {
		return err
	}
	temp, err := os.CreateTemp(filepath.Dir(s.path), ".messages-*")
	if err != nil {
		return fmt.Errorf("create message transaction: %w", err)
	}
	defer os.Remove(temp.Name())
	if _, err := temp.Write(content); err != nil {
		temp.Close()
		return fmt.Errorf("write message transaction: %w", err)
	}
	if err := temp.Sync(); err != nil {
		temp.Close()
		return fmt.Errorf("sync message transaction: %w", err)
	}
	if err := temp.Close(); err != nil {
		return fmt.Errorf("close message transaction: %w", err)
	}
	if err := os.Rename(temp.Name(), s.path); err != nil {
		return fmt.Errorf("commit messages: %w", err)
	}
	return nil
}

func hashEntry(value entry) (string, error) {
	value.Message.Hash = ""
	canonical, err := json.Marshal(value)
	if err != nil {
		return "", fmt.Errorf("encode message integrity: %w", err)
	}
	hash := sha256.Sum256(canonical)
	return hex.EncodeToString(hash[:]), nil
}

func detached(value Message) Message {
	value.Check.Issues = slices.Clone(value.Check.Issues)
	value.Check.LeftOut = slices.Clone(value.Check.LeftOut)
	return value
}
