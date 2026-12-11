package family

import (
	"errors"
	"fmt"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

func TestOnlyRecipientAgreementChangesCareAndWritesBothMessageRecords(t *testing.T) {
	path := filepath.Join(t.TempDir(), "family.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	store.clock = func() time.Time { return time.Date(2026, 12, 11, 1, 0, 0, 0, time.UTC) }
	plan := documentInput()
	plan.Apply = true
	document, err := store.SaveDocument(t.Context(), "family-a", "alex", "plan", plan)
	if err != nil {
		t.Fatal(err)
	}
	input := contract.SwapInput{Date: "2026-12-18", Reason: "Could I take care so we can attend the concert?", CheckedDocumentID: document.Document.ID}
	before, err := store.CareMonth("family-a", "2026-12")
	if err != nil {
		t.Fatal(err)
	}
	swap, err := store.RequestSwap(t.Context(), "family-a", "alex", "request", input)
	if err != nil {
		t.Fatal(err)
	}
	pending, err := store.CareMonth("family-a", "2026-12")
	if err != nil || pending.AlexNights != before.AlexNights || len(pending.Handovers) != len(before.Handovers) {
		t.Fatalf("pending request changed care %+v %v", pending, err)
	}
	if swap.Status != "requested" || swap.Recipient != "jordan" || swap.From != "jordan" || swap.To != "alex" || swap.RequestMessageID == "" {
		t.Fatalf("swap=%+v", swap)
	}
	decision := contract.SwapDecisionInput{Decision: "agreed", ExpectedVersion: 1}
	if _, err := store.DecideSwap(t.Context(), "family-a", "alex", "self-agree", swap.ID, decision); !errors.Is(err, ErrSwapRecipient) {
		t.Fatalf("self agreement=%v", err)
	}
	agreed, err := store.DecideSwap(t.Context(), "family-a", "jordan", "agree", swap.ID, decision)
	if err != nil || agreed.Status != "agreed" || agreed.Version != 2 || agreed.Decision == nil || agreed.Decision.By != "jordan" {
		t.Fatalf("agreement=%+v %v", agreed, err)
	}
	after, err := store.CareMonth("family-a", "2026-12")
	if err != nil || after.AlexNights != before.AlexNights+1 || len(after.Handovers) != len(before.Handovers)+2 {
		t.Fatalf("agreed care=%+v %v", after, err)
	}
	records := store.List("family-a")
	if len(records) != 2 || records[0].ID != swap.RequestMessageID || records[1].ID != agreed.Decision.MessageID {
		t.Fatalf("written records=%+v", records)
	}
	reopened, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	recovered, err := reopened.DecideSwap(t.Context(), "family-a", "jordan", "agree", swap.ID, decision)
	if err != nil || recovered.Decision.MessageID != agreed.Decision.MessageID || len(reopened.List("family-a")) != 2 {
		t.Fatalf("restart replay=%+v %v", recovered, err)
	}
}

func TestShortNoticeAndAbusiveRequestsRequireReviewOrRewording(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	store.clock = func() time.Time { return time.Date(2026, 12, 11, 1, 0, 0, 0, time.UTC) }
	plan := documentInput()
	plan.Apply = true
	saved, err := store.SaveDocument(t.Context(), "family-a", "alex", "plan", plan)
	if err != nil {
		t.Fatal(err)
	}
	input := contract.SwapInput{Date: "2026-12-12", Reason: "Could I take care for the concert?", CheckedDocumentID: saved.Document.ID}
	preview, err := store.PreviewSwap("family-a", "alex", input)
	if err != nil || preview.NoticeHours != 48 || !preview.Check.ConfirmationRequired || !strings.Contains(preview.Check.Issues[0].Reason, "48 hours") {
		t.Fatalf("preview=%+v %v", preview, err)
	}
	if _, err := store.RequestSwap(t.Context(), "family-a", "alex", "short", input); !errors.Is(err, message.ErrConfirmation) {
		t.Fatalf("short notice=%v", err)
	}
	input.Reason = "Fuck you"
	input.Confirmed = true
	if _, err := store.RequestSwap(t.Context(), "family-a", "alex", "blocked", input); !errors.Is(err, message.ErrBlocked) {
		t.Fatalf("abusive request=%v", err)
	}
	if len(store.List("family-a")) != 0 {
		t.Fatal("rejected request created a message")
	}
}

func TestChangedPlanAndExpiredIntervalCannotBeAgreedAndDeclinePreservesCare(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	store.clock = func() time.Time { return time.Date(2026, 12, 11, 1, 0, 0, 0, time.UTC) }
	plan := documentInput()
	plan.Apply = true
	saved, err := store.SaveDocument(t.Context(), "family-a", "alex", "plan", plan)
	if err != nil {
		t.Fatal(err)
	}
	input := contract.SwapInput{Date: "2026-12-18", Reason: "Could I take care for the concert?", CheckedDocumentID: saved.Document.ID}
	swap, err := store.RequestSwap(t.Context(), "family-a", "alex", "request", input)
	if err != nil {
		t.Fatal(err)
	}
	plan.ExpectedRevision = 1
	plan.Rules.NoticeHours = 72
	if _, err := store.SaveDocument(t.Context(), "family-a", "alex", "new-plan", plan); err != nil {
		t.Fatal(err)
	}
	if _, err := store.DecideSwap(t.Context(), "family-a", "jordan", "stale", swap.ID, contract.SwapDecisionInput{Decision: "agreed", ExpectedVersion: 1}); !errors.Is(err, ErrStalePlan) {
		t.Fatalf("changed plan agreement=%v", err)
	}
	declined, err := store.DecideSwap(t.Context(), "family-a", "jordan", "decline", swap.ID, contract.SwapDecisionInput{Decision: "declined", ExpectedVersion: 1})
	if err != nil || declined.Status != "declined" {
		t.Fatalf("decline=%+v %v", declined, err)
	}
	calendar, err := store.CareMonth("family-a", "2026-12")
	if err != nil || calendar.Days[17].OvernightParent != "jordan" {
		t.Fatalf("decline changed care=%+v %v", calendar, err)
	}
	library := store.Documents("family-a")
	input.Date = "2026-12-19"
	input.CheckedDocumentID = library.AppliedDocumentID
	next, err := store.RequestSwap(t.Context(), "family-a", "jordan", "next-request", input)
	if err != nil {
		t.Fatal(err)
	}
	store.clock = func() time.Time { return time.Date(2026, 12, 20, 1, 0, 0, 0, time.UTC) }
	if _, err := store.DecideSwap(t.Context(), "family-a", "alex", "expired", next.ID, contract.SwapDecisionInput{Decision: "agreed", ExpectedVersion: 1}); !errors.Is(err, ErrSwapExpired) {
		t.Fatalf("expired agreement=%v", err)
	}
}

func TestConcurrentDecisionsCommitOneOutcomeAndForeignFamilyCannotReadIt(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	store.clock = func() time.Time { return time.Date(2026, 12, 11, 1, 0, 0, 0, time.UTC) }
	plan := documentInput()
	plan.Apply = true
	saved, err := store.SaveDocument(t.Context(), "family-a", "alex", "plan", plan)
	if err != nil {
		t.Fatal(err)
	}
	swap, err := store.RequestSwap(t.Context(), "family-a", "alex", "request", contract.SwapInput{Date: "2026-12-18", Reason: "Could I take care for the concert?", CheckedDocumentID: saved.Document.ID})
	if err != nil {
		t.Fatal(err)
	}
	results := make(chan error, 20)
	for i := 0; i < 20; i++ {
		go func(i int) {
			decision := contract.SwapDecisionInputDecision("agreed")
			if i%2 != 0 {
				decision = "declined"
			}
			_, err := store.DecideSwap(t.Context(), "family-a", "jordan", fmt.Sprintf("decision-%d", i), swap.ID, contract.SwapDecisionInput{Decision: decision, ExpectedVersion: 1})
			results <- err
		}(i)
	}
	committed := 0
	for i := 0; i < 20; i++ {
		err := <-results
		if err == nil {
			committed++
		} else if !errors.Is(err, ErrSwapChanged) {
			t.Fatal(err)
		}
	}
	if committed != 1 || len(store.List("family-a")) != 2 {
		t.Fatalf("committed=%d records=%d", committed, len(store.List("family-a")))
	}
	foreign, err := store.Swaps("family-b", "2026-12")
	if err != nil || len(foreign) != 0 {
		t.Fatalf("foreign=%+v %v", foreign, err)
	}
	if _, err := store.DecideSwap(t.Context(), "family-b", "jordan", "foreign", swap.ID, contract.SwapDecisionInput{Decision: "agreed", ExpectedVersion: 1}); !errors.Is(err, ErrSwapNotFound) {
		t.Fatalf("foreign decision=%v", err)
	}
}

func TestSwapStorageFailureCannotPartiallyChangeCareOrWrittenRecord(t *testing.T) {
	for _, stage := range []string{"request", "decision"} {
		t.Run(stage, func(t *testing.T) {
			store, err := Open(filepath.Join(t.TempDir(), "family.json"))
			if err != nil {
				t.Fatal(err)
			}
			store.clock = func() time.Time { return time.Date(2026, 12, 11, 1, 0, 0, 0, time.UTC) }
			plan := documentInput()
			plan.Apply = true
			document, err := store.SaveDocument(t.Context(), "family", "alex", "plan", plan)
			if err != nil {
				t.Fatal(err)
			}
			input := contract.SwapInput{Date: "2026-12-18", Reason: "Could I take care for the concert?", CheckedDocumentID: document.Document.ID}
			var swap contract.CareSwap
			if stage == "decision" {
				swap, err = store.RequestSwap(t.Context(), "family", "alex", "request", input)
				if err != nil {
					t.Fatal(err)
				}
			}
			beforeCare, _ := store.CareMonth("family", "2026-12")
			beforeSwaps, _ := store.Swaps("family", "2026-12")
			beforeMessages := store.List("family")
			store.persistState = func(state) error { return errors.New("synthetic storage unavailable") }
			if stage == "request" {
				_, err = store.RequestSwap(t.Context(), "family", "alex", "request", input)
			} else {
				_, err = store.DecideSwap(t.Context(), "family", "jordan", "decision", swap.ID, contract.SwapDecisionInput{Decision: "agreed", ExpectedVersion: 1})
			}
			if err == nil {
				t.Fatal("claimed a successful write")
			}
			afterCare, _ := store.CareMonth("family", "2026-12")
			afterSwaps, _ := store.Swaps("family", "2026-12")
			if !reflect.DeepEqual(beforeCare, afterCare) || !reflect.DeepEqual(beforeSwaps, afterSwaps) || !reflect.DeepEqual(beforeMessages, store.List("family")) {
				t.Fatal("failed transaction changed live state")
			}
			reopened, err := Open(store.path)
			if err != nil {
				t.Fatal(err)
			}
			diskCare, _ := reopened.CareMonth("family", "2026-12")
			diskSwaps, _ := reopened.Swaps("family", "2026-12")
			if !reflect.DeepEqual(beforeCare, diskCare) || !reflect.DeepEqual(beforeSwaps, diskSwaps) || !reflect.DeepEqual(beforeMessages, reopened.List("family")) {
				t.Fatal("failed transaction changed persisted state")
			}
			store.persistState = nil
			if stage == "request" {
				swap, err = store.RequestSwap(t.Context(), "family", "alex", "request", input)
			} else {
				swap, err = store.DecideSwap(t.Context(), "family", "jordan", "decision", swap.ID, contract.SwapDecisionInput{Decision: "agreed", ExpectedVersion: 1})
			}
			if err != nil {
				t.Fatal("same command could not recover:", err)
			}
			want := "requested"
			if stage == "decision" {
				want = "agreed"
			}
			if string(swap.Status) != want || len(store.List("family")) != len(beforeMessages)+1 {
				t.Fatal(swap)
			}
		})
	}
}
