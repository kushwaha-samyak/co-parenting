package family

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"time"
)

func appendMessage(data state, family, sender, key, payloadHash string, draft message.Draft, check message.CheckResult, at time.Time) (state, message.Message, error) {
	id := make([]byte, 16)
	if _, err := rand.Read(id); err != nil {
		return state{}, message.Message{}, fmt.Errorf("generate message identity: %w", err)
	}
	previous := ""
	for i := len(data.Entries) - 1; i >= 0; i-- {
		if data.Entries[i].Family == family {
			previous = data.Entries[i].Message.Hash
			break
		}
	}
	record := message.Message{ID: hex.EncodeToString(id), Sender: sender, Subject: draft.Subject, Body: draft.Body, SentAt: at.UTC().Format(time.RFC3339Nano), PreviousHash: previous, Check: check}
	candidate := entry{Family: family, Key: sender + ":" + key, PayloadHash: payloadHash, Message: record}
	hash, err := hashEntry(candidate)
	if err != nil {
		return state{}, message.Message{}, err
	}
	candidate.Message.Hash = hash
	next := data
	next.Entries = append(append([]entry{}, data.Entries...), candidate)
	return next, detached(candidate.Message), nil
}
