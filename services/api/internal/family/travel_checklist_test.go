package family

import (
	"errors"
	"path/filepath"
	"reflect"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

func tripWith(scope contract.EventInputTravelScope, items ...contract.TravelChecklistItem) contract.EventInput {
	input := schoolEvent()
	input.Kind, input.Time, input.TravelScope, input.Destination = "Travel", "", scope, "Synthetic place"
	input.Confirmed, input.TravelChecklist = true, &items
	return input
}

func TestTravelChecklistIsKeptWithTheTripAndNeverClearsConcerns(t *testing.T) {
	path := filepath.Join(t.TempDir(), "family.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	input := tripWith("overseas", contract.TravelPassportValid, contract.TravelConsentChecked)
	saved, err := store.SaveEvent(t.Context(), "family-a", "alex", "trip", input)
	if err != nil {
		t.Fatal(err)
	}
	if len(saved.Review.Concerns) == 0 {
		t.Fatal("a ticked checklist removed the travel concern")
	}
	if store, err = Open(path); err != nil {
		t.Fatal(err)
	}
	events, err := store.Events("family-a", input.Date[:7])
	if err != nil || len(events) != 1 || events[0].Details.TravelChecklist == nil || !reflect.DeepEqual(*events[0].Details.TravelChecklist, *input.TravelChecklist) {
		t.Fatalf("reopened=%+v %v", events, err)
	}
}

func TestTravelChecklistRejectsStepsThatDoNotApply(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	ordinary := schoolEvent()
	ordinary.TravelChecklist = &[]contract.TravelChecklistItem{contract.TravelDatesShared}
	for name, input := range map[string]contract.EventInput{
		"ordinary event":   ordinary,
		"passport at home": tripWith("interstate", contract.TravelPassportValid),
		"unknown step":     tripWith("overseas", "approved_by_court"),
		"duplicate step":   tripWith("overseas", contract.TravelDatesShared, contract.TravelDatesShared),
	} {
		if _, err := store.PreviewEvent("family-a", input); !errors.Is(err, ErrCalendarInput) {
			t.Errorf("%s=%v", name, err)
		}
	}
	if _, err := store.PreviewEvent("family-a", tripWith("within_state", contract.TravelHealthReady)); err != nil {
		t.Errorf("domestic step=%v", err)
	}
}
