package family

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

type entry struct {
	Family      string          `json:"family"`
	Key         string          `json:"key"`
	PayloadHash string          `json:"payloadHash"`
	Message     message.Message `json:"message"`
}

type state struct {
	Version   int               `json:"version"`
	Entries   []entry           `json:"entries"`
	Documents []storedDocument  `json:"documents"`
	Applied   map[string]string `json:"applied"`
	Revisions map[string]int    `json:"revisions"`
	Commands  []documentCommand `json:"commands"`
}

// Store owns atomic local family commits, including messages and applied documents.
// One API process owns this file; it is not a multi-process datastore.
type Store struct {
	mu   sync.Mutex
	path string
	data state
}

// Open loads the local synthetic message store.
func Open(path string) (*Store, error) {
	store := &Store{path: path, data: state{Version: 2, Entries: []entry{}, Documents: []storedDocument{}, Applied: map[string]string{}, Revisions: map[string]int{}}}
	content, err := os.ReadFile(path)
	if os.IsNotExist(err) {
		return store, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read message store: %w", err)
	}
	var decodeErr error
	if bytes.HasPrefix(bytes.TrimSpace(content), []byte("[")) {
		decodeErr = json.Unmarshal(content, &store.data.Entries)
	} else {
		decodeErr = json.Unmarshal(content, &store.data)
		if decodeErr == nil && store.data.Version != 2 {
			decodeErr = errors.New("unsupported local store version")
		}
	}
	if decodeErr != nil {
		return nil, fmt.Errorf("decode family store: %w", decodeErr)
	}
	if store.data.Applied == nil || store.data.Revisions == nil || store.data.Entries == nil || store.data.Documents == nil {
		return nil, errors.New("invalid family state")
	}
	for family, id := range store.data.Applied {
		if id != "" && store.appliedDocument(family) == nil {
			return nil, errors.New("applied document missing from family")
		}
	}
	previous := map[string]string{}
	seen := map[string]bool{}
	for _, entry := range store.data.Entries {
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
func (s *Store) List(family string) []message.Message {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []message.Message{}
	for _, entry := range s.data.Entries {
		if entry.Family == family {
			out = append(out, detached(entry.Message))
		}
	}
	return out
}

// Send commits the checked message and command identity in one atomic file write.
func (s *Store) Send(ctx context.Context, family, sender, key string, draft message.Draft) (message.Message, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return message.Message{}, err
	}
	draft.Subject = strings.TrimSpace(draft.Subject)
	draft.Body = strings.TrimSpace(draft.Body)
	if draft.Body == "" || utf8.RuneCountInString(draft.Body) > 8000 || utf8.RuneCountInString(draft.Subject) > 200 || family == "" || sender == "" || key == "" || len(key) > 128 {
		return message.Message{}, message.ErrInvalid
	}
	payload, err := json.Marshal(draft)
	if err != nil {
		return message.Message{}, err
	}
	payloadHash := sha256.Sum256(payload)

	for _, command := range s.data.Commands {
		if command.Family == family && command.Actor == sender && command.Key == key {
			return message.Message{}, message.ErrConflict
		}
	}
	for _, entry := range s.data.Entries {
		if entry.Family == family && entry.Key == sender+":"+key {
			if entry.PayloadHash != hex.EncodeToString(payloadHash[:]) {
				return message.Message{}, message.ErrConflict
			}
			return detached(entry.Message), nil
		}
	}
	if draft.CheckedDocumentID != s.data.Applied[family] {
		return message.Message{}, ErrStalePlan
	}
	check := message.Check(draft.Subject, draft.Body, s.messageRules(family))
	if check.Blocked {
		return message.Message{}, message.ErrBlocked
	}
	if check.ConfirmationRequired && !draft.Confirmed {
		return message.Message{}, message.ErrConfirmation
	}
	id := make([]byte, 16)
	if _, err := rand.Read(id); err != nil {
		return message.Message{}, fmt.Errorf("generate message identity: %w", err)
	}
	previous := ""
	for _, entry := range s.data.Entries {
		if entry.Family == family {
			previous = entry.Message.Hash
		}
	}
	record := message.Message{ID: hex.EncodeToString(id), Sender: sender, Subject: draft.Subject, Body: draft.Body, SentAt: time.Now().UTC().Format(time.RFC3339Nano), PreviousHash: previous, Check: check}
	candidate := entry{Family: family, Key: sender + ":" + key, PayloadHash: hex.EncodeToString(payloadHash[:]), Message: record}
	hash, err := hashEntry(candidate)
	if err != nil {
		return message.Message{}, err
	}
	candidate.Message.Hash = hash
	record = candidate.Message
	next := s.data
	next.Entries = append(append([]entry{}, s.data.Entries...), candidate)
	if err := s.persist(next); err != nil {
		return message.Message{}, err
	}
	s.data = next
	return detached(record), nil
}

func (s *Store) persist(next state) error {
	if err := os.MkdirAll(filepath.Dir(s.path), 0700); err != nil {
		return fmt.Errorf("create message directory: %w", err)
	}
	content, err := json.Marshal(next)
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

func detached(value message.Message) message.Message {
	value.Check.Issues = slices.Clone(value.Check.Issues)
	value.Check.LeftOut = slices.Clone(value.Check.LeftOut)
	return value
}
