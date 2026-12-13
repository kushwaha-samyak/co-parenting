package family

import (
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func schoolEvent() contract.EventInput {
	return contract.EventInput{Kind: "School", Title: "School concert", Date: "2026-12-18", EndDate: "2026-12-18", Time: "16:00", Timezone: "Australia/Melbourne", Participant: "both", Notes: "Bring the permission slip"}
}
func TestSharedEventPersistsWithoutChangingCare(t *testing.T) {
	path := filepath.Join(t.TempDir(), "family.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	event, err := store.SaveEvent(t.Context(), "family-a", "alex", "event-one", schoolEvent())
	if err != nil {
		t.Fatal(err)
	}
	if event.ID == "" || event.Details.Title != "School concert" || event.CreatedBy != "alex" {
		t.Fatalf("event = %+v", event)
	}
	reopened, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	events, err := reopened.Events("family-a", "2026-12")
	if err != nil || len(events) != 1 || events[0].ID != event.ID {
		t.Fatalf("events=%+v error=%v", events, err)
	}
	foreign, err := reopened.Events("family-b", "2026-12")
	if err != nil || len(foreign) != 0 {
		t.Fatalf("foreign events=%+v %v", foreign, err)
	}
	care, err := reopened.CareMonth("family-a", "2026-12")
	if err != nil || care.DocumentID != "" || care.AlexNights != 0 || len(care.Handovers) != 0 {
		t.Fatalf("event invented care: %+v %v", care, err)
	}
}

func TestTravelReviewUsesAppliedNoticeAndNeverTreatsSavingAsConsent(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	store.clock = func() time.Time { return time.Date(2026, 12, 11, 1, 0, 0, 0, time.UTC) }
	plan := documentInput()
	plan.Apply = true
	plan.Rules.InterstateItineraryRequired = true
	plan.Rules.OverseasConsentRequired = true
	plan.Rules.TravelNoticeDays = 21
	saved, err := store.SaveDocument(t.Context(), "family-a", "alex", "plan", plan)
	if err != nil {
		t.Fatal(err)
	}
	input := schoolEvent()
	input.Kind = "Travel"
	input.Date = "2026-12-12"
	input.EndDate = "2026-12-15"
	input.Time = ""
	input.Destination = "Adelaide"
	input.TravelScope = "interstate"
	input.CheckedDocumentID = saved.Document.ID
	preview, err := store.PreviewEvent("family-a", input)
	if err != nil || !preview.ConfirmationRequired || len(preview.Concerns) != 2 || !strings.Contains(preview.Concerns[0], "21 days") {
		t.Fatalf("preview=%+v %v", preview, err)
	}
	if _, err := store.SaveEvent(t.Context(), "family-a", "alex", "travel", input); !errors.Is(err, ErrEventReview) {
		t.Fatalf("unconfirmed travel=%v", err)
	}
	input.Confirmed = true
	event, err := store.SaveEvent(t.Context(), "family-a", "alex", "travel", input)
	if err != nil || event.Review.DocumentID != saved.Document.ID {
		t.Fatalf("travel=%+v %v", event, err)
	}
	input.TravelScope = "overseas"
	input.Destination = "New Zealand"
	input.ItineraryShared = true
	preview, err = store.PreviewEvent("family-a", input)
	if err != nil || len(preview.Concerns) != 1 || !strings.Contains(preview.Concerns[0], "does not record that consent") {
		t.Fatalf("consent preview=%+v %v", preview, err)
	}
}

func TestEventReplaySurvivesRestartAndKeysCannotCrossOperations(t *testing.T) {
	path := filepath.Join(t.TempDir(), "family.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	input := schoolEvent()
	first, err := store.SaveEvent(t.Context(), "family-a", "alex", "shared-key", input)
	if err != nil {
		t.Fatal(err)
	}
	store, err = Open(path)
	if err != nil {
		t.Fatal(err)
	}
	again, err := store.SaveEvent(t.Context(), "family-a", "alex", "shared-key", input)
	if err != nil || again.ID != first.ID || again.CreatedAt != first.CreatedAt {
		t.Fatalf("replay=%+v %v", again, err)
	}
	input.Title = "Changed"
	if _, err := store.SaveEvent(t.Context(), "family-a", "alex", "shared-key", input); !errors.Is(err, message.ErrConflict) {
		t.Fatalf("changed replay=%v", err)
	}
	if _, err := store.Send(t.Context(), "family-a", "alex", "shared-key", message.Draft{Body: "Please pack the hat"}); !errors.Is(err, message.ErrConflict) {
		t.Fatalf("message key collision=%v", err)
	}
	if _, err := store.SaveDocument(t.Context(), "family-a", "alex", "shared-key", documentInput()); !errors.Is(err, message.ErrConflict) {
		t.Fatalf("document key collision=%v", err)
	}
	if _, err := store.SaveEvent(t.Context(), "family-a", "jordan", "shared-key", input); err != nil {
		t.Fatalf("other parent command=%v", err)
	}
}

func TestRejectedOrFailedEventDoesNotPublishState(t *testing.T) {
	path := filepath.Join(t.TempDir(), "family.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	for _, edit := range []func(*contract.EventInput){
		func(v *contract.EventInput) { v.Date = "2026-02-30" },
		func(v *contract.EventInput) { v.Timezone = "Unknown/Zone" },
		func(v *contract.EventInput) { v.Date = "2026-10-04"; v.EndDate = v.Date; v.Time = "02:30" },
		func(v *contract.EventInput) { v.Date = "2026-04-05"; v.EndDate = v.Date; v.Time = "02:30" },
		func(v *contract.EventInput) { v.EndDate = "2026-12-17" },
		func(v *contract.EventInput) { v.Kind = "Unknown" },
		func(v *contract.EventInput) { v.Participant = "foreign" },
		func(v *contract.EventInput) { v.Title = " " },
	} {
		input := schoolEvent()
		edit(&input)
		if _, err := store.SaveEvent(t.Context(), "family-a", "alex", "invalid", input); !errors.Is(err, ErrCalendarInput) {
			t.Fatalf("invalid input=%+v error=%v", input, err)
		}
	}
	if err := os.Mkdir(path, 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := store.SaveEvent(t.Context(), "family-a", "alex", "failed", schoolEvent()); err == nil {
		t.Fatal("storage failure accepted")
	}
	events, err := store.Events("family-a", "2026-12")
	if err != nil || len(events) != 0 {
		t.Fatalf("published rejected event=%+v %v", events, err)
	}
}

func TestSharedEventRejectsInvalidExplicitDuration(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	for _, duration := range []int{0, 1441} {
		input := schoolEvent()
		input.DurationMinutes = &duration
		if _, err = store.SaveEvent(t.Context(), "family-a", "alex", "invalid-duration", input); !errors.Is(err, ErrCalendarInput) {
			t.Fatal("accepted invalid explicit duration", err)
		}
	}
	duration := 30
	input := schoolEvent()
	input.Time = ""
	input.DurationMinutes = &duration
	if _, err = store.SaveEvent(t.Context(), "family-a", "alex", "all-day-duration", input); !errors.Is(err, ErrCalendarInput) {
		t.Fatal("all-day event carried timed duration", err)
	}
}

func TestEventInvitationBindsExactOtherParent(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	yes := true
	recipient := "alex"
	email := "parent@example.invalid"
	input := schoolEvent()
	input.InviteParents = &yes
	input.InvitedParentId = &recipient
	input.InvitedParentEmail = &email
	if _, err = store.SaveEvent(t.Context(), "family-a", "alex", "self-invite", input); !errors.Is(err, ErrEventInvitation) {
		t.Fatal("self invitation accepted", err)
	}
	recipient = "jordan"
	if _, err = store.SaveEvent(t.Context(), "family-a", "alex", "other-invite", input); err != nil {
		t.Fatal("reviewed other-parent event rejected", err)
	}
}
