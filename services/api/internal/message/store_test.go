package message

import (
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"sync"
	"testing"
)

func TestSentMessageSurvivesRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "messages.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	sent, err := store.Send(t.Context(), "family-a", "alex", "command-1", Draft{Subject: "Hat", Body: "Could you pack the school hat?"})
	if err != nil {
		t.Fatal(err)
	}
	reopened, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	got := reopened.List("family-a")
	if len(got) != 1 || got[0].ID != sent.ID || got[0].Body != "Could you pack the school hat?" || got[0].Sender != "alex" || got[0].Hash == "" {
		t.Fatalf("persisted = %+v", got)
	}
	if len(reopened.List("family-b")) != 0 {
		t.Fatal("foreign family data disclosed")
	}
}

func TestSendEnforcesCheckAndExplicitConfirmation(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "messages.json"))
	if err != nil {
		t.Fatal(err)
	}
	for _, input := range []struct {
		draft Draft
		want  error
	}{
		{Draft{Subject: "Reply", Body: "Fuck you", Confirmed: true}, ErrBlocked},
		{Draft{Subject: "Reply", Body: "You are lazy"}, ErrConfirmation},
		{Draft{Subject: "Reply", Body: "  "}, ErrInvalid},
	} {
		_, err := store.Send(t.Context(), "family-a", "alex", "command", input.draft)
		if !errors.Is(err, input.want) {
			t.Fatalf("error = %v, want %v", err, input.want)
		}
	}
	if len(store.List("family-a")) != 0 {
		t.Fatal("rejected command persisted")
	}
	sent, err := store.Send(t.Context(), "family-a", "alex", "confirmed", Draft{Subject: "Reply", Body: "You are lazy", Confirmed: true})
	if err != nil || sent.Check.Level != "harsh" {
		t.Fatalf("confirmed send = %+v, %v", sent, err)
	}
}

func TestRetryReturnsOriginalAndRejectsChangedCommand(t *testing.T) {
	path := filepath.Join(t.TempDir(), "messages.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	draft := Draft{Subject: "Hat", Body: "Could you pack Leo's hat?"}
	first, err := store.Send(t.Context(), "family-a", "alex", "key", draft)
	if err != nil {
		t.Fatal(err)
	}
	reopened, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	replay, err := reopened.Send(t.Context(), "family-a", "alex", "key", draft)
	if err != nil || replay.ID != first.ID || len(reopened.List("family-a")) != 1 {
		t.Fatalf("duplicate effect: %+v, %v", replay, err)
	}
	draft.Body = "Different request"
	if _, err := reopened.Send(t.Context(), "family-a", "alex", "key", draft); !errors.Is(err, ErrConflict) {
		t.Fatalf("changed command error = %v", err)
	}
	other, err := reopened.Send(t.Context(), "family-a", "jordan", "key", draft)
	if err != nil || other.ID == first.ID || other.PreviousHash != first.Hash {
		t.Fatalf("actor scoped key and chain = %+v, %v", other, err)
	}
}

func TestStoreRefusesTamperedHistory(t *testing.T) {
	path := filepath.Join(t.TempDir(), "messages.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.Send(t.Context(), "family-a", "alex", "key", Draft{Subject: "Hat", Body: "Please pack the hat"}); err != nil {
		t.Fatal(err)
	}
	content, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	content = bytes.ReplaceAll(content, []byte("Please pack the hat"), []byte("Edited historical text"))
	if err := os.WriteFile(path, content, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := Open(path); err == nil {
		t.Fatal("tampered history accepted")
	}
}

func TestConcurrentRetryCommitsExactlyOneMessage(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "messages.json"))
	if err != nil {
		t.Fatal(err)
	}
	var group sync.WaitGroup
	ids := make(chan string, 16)
	failures := make(chan error, 16)
	for range 16 {
		group.Go(func() {
			sent, err := store.Send(t.Context(), "family-a", "alex", "same", Draft{Subject: "Hat", Body: "Please pack the hat"})
			if err != nil {
				failures <- err
				return
			}
			ids <- sent.ID
		})
	}
	group.Wait()
	close(ids)
	close(failures)
	for err := range failures {
		t.Fatal(err)
	}
	id := ""
	for current := range ids {
		if id != "" && current != id {
			t.Fatal("duplicate identities")
		}
		id = current
	}
	if len(store.List("family-a")) != 1 {
		t.Fatal("duplicate effects")
	}
}

func TestStorageFailureAndCancellationDoNotPublishSuccess(t *testing.T) {
	directory := t.TempDir()
	blocked := filepath.Join(directory, "not-a-directory")
	if err := os.WriteFile(blocked, []byte("fixture"), 0600); err != nil {
		t.Fatal(err)
	}
	store, err := Open(filepath.Join(blocked, "messages.json"))
	if err == nil {
		t.Fatal("invalid store path accepted")
	}
	store, err = Open(filepath.Join(directory, "state", "messages.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(directory, "state"), []byte("fixture"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Send(t.Context(), "family-a", "alex", "key", Draft{Subject: "Hat", Body: "Please pack the hat"}); err == nil {
		t.Fatal("storage failure returned success")
	}
	if len(store.List("family-a")) != 0 {
		t.Fatal("failed write published state")
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := store.Send(ctx, "family-a", "alex", "key", Draft{Subject: "Hat", Body: "Please pack the hat"}); !errors.Is(err, context.Canceled) {
		t.Fatalf("cancel = %v", err)
	}
}

func TestReturnedChecksCannotMutateStoredHistory(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "messages.json"))
	if err != nil {
		t.Fatal(err)
	}
	sent, err := store.Send(t.Context(), "family-a", "alex", "key", Draft{Subject: "Hat", Body: "You are lazy", Confirmed: true})
	if err != nil {
		t.Fatal(err)
	}
	sent.Check.Issues[0].Reason = "tampered"
	listed := store.List("family-a")
	listed[0].Check.LeftOut[0] = "tampered"
	got := store.List("family-a")[0]
	if got.Check.Issues[0].Reason == "tampered" || got.Check.LeftOut[0] == "tampered" {
		t.Fatal("returned data mutated immutable history")
	}
}
