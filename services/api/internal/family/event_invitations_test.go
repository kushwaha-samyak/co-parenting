package family

import (
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"path/filepath"
	"reflect"
	"testing"
	"time"
)

func appInvitationInput() contract.EventInput {
	in := schoolEvent()
	yes := true
	mode := contract.EventInvitationModeApp
	recipient := "jordan"
	duration := 30
	in.InviteParents = &yes
	in.InvitationMode = &mode
	in.InvitedParentId = &recipient
	in.DurationMinutes = &duration
	return in
}
func TestAppEventInvitationStartsPendingWithoutGoogleConsent(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	store.clock = func() time.Time { return time.Date(2026, 12, 15, 0, 0, 0, 0, time.UTC) }
	event, err := store.SaveEvent(t.Context(), "family-a", "alex", "app-invite", appInvitationInput())
	if err != nil {
		t.Fatal(err)
	}
	if event.Invitation == nil || event.Invitation.State != "pending" || event.Invitation.Version != 1 || event.Invitation.ExpiresAt != "2026-12-18T05:30:00Z" {
		t.Fatalf("missing pending invitation: %+v", event.Invitation)
	}
}

func TestOnlyRecipientCanAcceptAndReplayedDecisionPreservesCare(t *testing.T) {
	path := filepath.Join(t.TempDir(), "family.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	store.clock = func() time.Time { return time.Date(2026, 12, 15, 0, 0, 0, 0, time.UTC) }
	event, err := store.SaveEvent(t.Context(), "family-a", "alex", "create", appInvitationInput())
	if err != nil {
		t.Fatal(err)
	}
	decision := contract.EventInvitationDecisionInput{Decision: "accept", Version: 1}
	if _, err = store.DecideEventInvitation(t.Context(), "family-a", "alex", "self", event.ID, decision); !errors.Is(err, ErrEventInvitationUnavailable) {
		t.Fatalf("creator self-accepted: %v", err)
	}
	accepted, err := store.DecideEventInvitation(t.Context(), "family-a", "jordan", "accept", event.ID, decision)
	if err != nil || accepted.Invitation.State != "accepted" || accepted.Invitation.Version != 2 {
		t.Fatalf("accept failed: %+v %v", accepted.Invitation, err)
	}
	replay, err := store.DecideEventInvitation(t.Context(), "family-a", "jordan", "accept", event.ID, decision)
	if err != nil || !reflect.DeepEqual(accepted, replay) {
		t.Fatal("accept replay changed the result", err)
	}
	decision.Decision = "decline"
	if _, err = store.DecideEventInvitation(t.Context(), "family-a", "jordan", "accept", event.ID, decision); !errors.Is(err, message.ErrConflict) {
		t.Fatal("changed payload replayed", err)
	}
	if _, err = store.DecideEventInvitation(t.Context(), "family-a", "jordan", "change", event.ID, decision); !errors.Is(err, ErrEventInvitationChanged) {
		t.Fatal("terminal decision changed", err)
	}
	reopened, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	reopened.clock = store.clock
	got, err := reopened.ReadEventInvitations(t.Context(), "family-a", "jordan")
	if err != nil || len(got) != 1 || got[0].Invitation.State != "accepted" {
		t.Fatal("accepted state did not persist", err)
	}
	care, err := reopened.CareMonth("family-a", "2026-12")
	if err != nil || care.DocumentID != "" || len(care.Handovers) != 0 || care.AlexNights != 0 {
		t.Fatal("event acceptance invented care")
	}
}

func TestAllDayInvitationExpiresAtExclusiveLocalEndAcrossDST(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	store.clock = func() time.Time { return time.Date(2027, 4, 3, 0, 0, 0, 0, time.UTC) }
	in := appInvitationInput()
	in.Date = "2027-04-04"
	in.EndDate = in.Date
	in.Time = ""
	in.DurationMinutes = nil
	e, err := store.SaveEvent(t.Context(), "family-a", "alex", "dst", in)
	if err != nil {
		t.Fatal(err)
	}
	if e.Invitation.ExpiresAt != "2027-04-04T14:00:00Z" {
		t.Fatal("all-day expiry ignored local DST boundary", e.Invitation.ExpiresAt)
	}
	expiry, _ := time.Parse(time.RFC3339, e.Invitation.ExpiresAt)
	store.clock = func() time.Time { return expiry }
	if _, err = store.DecideEventInvitation(t.Context(), "family-a", "jordan", "late", e.ID, contract.EventInvitationDecisionInput{Decision: "accept", Version: 1}); !errors.Is(err, ErrEventInvitationExpired) {
		t.Fatal("expired invitation accepted", err)
	}
	got, err := store.ReadEventInvitations(t.Context(), "family-a", "jordan")
	if err != nil || got[0].Invitation.State != "expired" {
		t.Fatal("expired result did not reopen", err)
	}
}
