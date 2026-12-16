package family

import (
	"strings"
	"time"
	"unicode/utf8"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

const (
	homeCountry  = "Australia"
	maxTripStops = 12
)

var transports = map[contract.TripStopTransport]bool{
	contract.TransportUnknown: true, contract.TransportFlight: true, contract.TransportTrain: true, contract.TransportBus: true,
	contract.TransportCar: true, contract.TransportFerry: true, contract.TransportOther: true,
}

// validItinerary accepts stops that match the travel scope and whose known dates run in order inside the trip.
// An itinerary is coordination detail: it never clears a review concern.
func validItinerary(input contract.EventInput) bool {
	if input.Itinerary == nil {
		return true
	}
	stops := *input.Itinerary
	if input.Kind != "Travel" || len(stops) == 0 || len(stops) > maxTripStops {
		return false
	}
	latest, abroad := input.Date, false
	for _, stop := range stops {
		if !validTripStop(stop) {
			return false
		}
		if stop.Country != homeCountry {
			abroad = true
		} else if input.TravelScope != "overseas" && strings.TrimSpace(stop.Region) == "" {
			return false
		}
		for _, date := range []string{stop.ArriveOn, stop.LeaveOn} {
			if date == "" {
				continue
			}
			if _, err := time.Parse(time.DateOnly, date); err != nil || date < latest || date > input.EndDate {
				return false
			}
			latest = date
		}
	}
	return abroad == (input.TravelScope == "overseas")
}

func validTripStop(stop contract.TripStop) bool {
	within := func(value string, limit int) bool { return utf8.RuneCountInString(value) <= limit }
	return strings.TrimSpace(stop.Country) != "" && within(stop.Country, 80) && within(stop.Region, 80) && within(stop.City, 80) &&
		within(stop.TransportDetails, 120) && within(stop.Stay, 200) && transports[stop.Transport]
}
