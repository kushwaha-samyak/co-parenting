package family

import (
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"path/filepath"
	"testing"
	"time"
)

func TestVerifiedCalendarSubjectsAreRetainedAndOnlyExactRecipientDecides(t *testing.T) {
	s, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	s.clock = func() time.Time { return time.Date(2026, 12, 11, 0, 0, 0, 0, time.UTC) }
	s.parentActors = map[contract.Parent]string{contract.Alex: "google-owner", contract.Jordan: "google-other"}
	plan := documentInput()
	plan.Apply = true
	doc, err := s.SaveDocument(t.Context(), "family", "google-owner", "plan", plan)
	if err != nil {
		t.Fatal(err)
	}
	input := contract.SwapInput{Date: "2026-12-18", Reason: "Could we change care for the concert?", CheckedDocumentID: doc.Document.ID}
	swap, err := s.RequestSwap(t.Context(), "family", "google-owner", "request", input)
	if err != nil {
		t.Fatal(err)
	}
	if swap.Requester != "google-owner" || swap.Recipient != "google-other" {
		t.Fatal(swap)
	}
	decision := contract.SwapDecisionInput{Decision: "agreed", ExpectedVersion: 1}
	for _, actor := range []string{"google-owner", "jordan", "replacement-member"} {
		if _, err := s.DecideSwap(t.Context(), "family", actor, "reject-"+actor, swap.ID, decision); !errors.Is(err, ErrSwapRecipient) {
			t.Fatalf("actor %s: %v", actor, err)
		}
	}
	agreed, err := s.DecideSwap(t.Context(), "family", "google-other", "decision", swap.ID, decision)
	if err != nil || agreed.Decision.By != "google-other" {
		t.Fatalf("%+v %v", agreed, err)
	}
	records := s.List("family")
	if len(records) != 2 || records[0].Sender != "google-owner" || records[1].Sender != "google-other" {
		t.Fatal(records)
	}
}
func TestIncompleteHostedParentMappingNeverInventsOtherParent(t *testing.T) {
	s, _ := Open(filepath.Join(t.TempDir(), "family.json"))
	s.parentActors = map[contract.Parent]string{contract.Alex: "owner"}
	if _, err := s.PreviewSwap("family", "owner", contract.SwapInput{Date: "2026-12-18", Reason: "Concert"}); !errors.Is(err, ErrCalendarParticipants) {
		t.Fatal(err)
	}
}
