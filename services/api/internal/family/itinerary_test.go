package family

import (
	"errors"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

func itineraryTrip(scope contract.EventInputTravelScope, stops ...contract.TripStop) contract.EventInput {
	input := tripWith(scope)
	input.TravelChecklist, input.Itinerary = nil, &stops
	input.Date, input.EndDate = "2026-12-18", "2026-12-28"
	return input
}

func TestItineraryKeepsEveryStopInOrderAfterReopening(t *testing.T) {
	path := filepath.Join(t.TempDir(), "family.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	input := itineraryTrip("overseas",
		contract.TripStop{Country: "Singapore", City: "Singapore", ArriveOn: "2026-12-18", LeaveOn: "2026-12-20", Transport: "flight", TransportDetails: "XX 123"},
		contract.TripStop{Country: "Indonesia", Region: "Bali", City: "Ubud", ArriveOn: "2026-12-20", LeaveOn: "2026-12-27", Stay: "Synthetic hotel"},
		contract.TripStop{Country: "Australia", City: "Perth", ArriveOn: "2026-12-27"},
	)
	saved, err := store.SaveEvent(t.Context(), "family-a", "alex", "trip", input)
	if err != nil {
		t.Fatal(err)
	}
	if len(saved.Review.Concerns) == 0 {
		t.Fatal("an itinerary removed the travel concern")
	}
	if store, err = Open(path); err != nil {
		t.Fatal(err)
	}
	events, err := store.Events("family-a", "2026-12")
	if err != nil || len(events) != 1 || !reflect.DeepEqual(events[0].Details.Itinerary, input.Itinerary) {
		t.Fatalf("reopened=%+v %v", events, err)
	}
}

func TestItineraryRejectsStopsThatDoNotFitTheTrip(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	abroad := contract.TripStop{Country: "Japan"}
	on := func(arrive, leave string) contract.TripStop {
		return contract.TripStop{Country: "Japan", ArriveOn: arrive, LeaveOn: leave}
	}
	ordinary := schoolEvent()
	ordinary.Itinerary = &[]contract.TripStop{abroad}
	for name, input := range map[string]contract.EventInput{
		"ordinary event":         ordinary,
		"no stops":               itineraryTrip("overseas"),
		"too many stops":         itineraryTrip("overseas", make([]contract.TripStop, 13)...),
		"no country":             itineraryTrip("overseas", contract.TripStop{City: "Tokyo"}),
		"overseas only at home":  itineraryTrip("overseas", contract.TripStop{Country: "Australia", Region: "Tasmania"}),
		"domestic abroad":        itineraryTrip("interstate", abroad),
		"domestic without state": itineraryTrip("interstate", contract.TripStop{Country: "Australia", City: "Hobart"}),
		"leaves before arriving": itineraryTrip("overseas", on("2026-12-22", "2026-12-20")),
		"stops out of order":     itineraryTrip("overseas", on("2026-12-22", "2026-12-24"), on("2026-12-20", "")),
		"before the trip":        itineraryTrip("overseas", on("2026-12-17", "")),
		"after the trip":         itineraryTrip("overseas", on("", "2026-12-29")),
		"impossible date":        itineraryTrip("overseas", on("2026-12-32", "")),
		"unknown transport":      itineraryTrip("overseas", contract.TripStop{Country: "Japan", Transport: "teleport"}),
		"oversized stay":         itineraryTrip("overseas", contract.TripStop{Country: "Japan", Stay: strings.Repeat("x", 201)}),
	} {
		if _, err := store.PreviewEvent("family-a", input); !errors.Is(err, ErrCalendarInput) {
			t.Errorf("%s=%v", name, err)
		}
	}
	if _, err := store.PreviewEvent("family-a", itineraryTrip("within_state", contract.TripStop{Country: "Australia", Region: "Victoria"})); err != nil {
		t.Errorf("domestic=%v", err)
	}
}
