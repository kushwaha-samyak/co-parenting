package httpapi

import (
	"context"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/places"
)

type fakePlaces struct{}

func (fakePlaces) Regions(_ context.Context, country string) ([]string, error) {
	switch country {
	case "ID":
		return []string{"Aceh", "Bali"}, nil
	case "JP":
		return nil, places.ErrUnavailable
	}
	return nil, places.ErrInvalid
}

func (fakePlaces) Cities(_ context.Context, country, region string) ([]string, error) {
	return []string{country + " " + region}, nil
}

func TestTravelPlacesHTTP(t *testing.T) {
	router, err := NewRouter(openLocalStore(t), WithLocalActors(), WithPlaces(fakePlaces{}))
	if err != nil {
		t.Fatal(err)
	}
	path := "/api/v1/travel-regions?country="
	if got := calendarRequest(t, router, "GET", path+"ID", "", "", "alex", 200).Body.String(); got != `{"regions":["Aceh","Bali"]}` {
		t.Fatal(got)
	}
	calendarRequest(t, router, "GET", path+"JP", "", "", "alex", 503)
	calendarRequest(t, router, "GET", path+"nowhere", "", "", "alex", 400)
	calendarRequest(t, router, "GET", path+"ID", "", "", "", 400)
	if got := calendarRequest(t, router, "GET", "/api/v1/travel-cities?country=ID&region=West%20Java", "", "", "alex", 200).Body.String(); got != `{"cities":["ID West Java"]}` {
		t.Fatal(got)
	}
}
