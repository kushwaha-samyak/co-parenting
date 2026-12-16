package family

import "github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"

// travelChecklistSteps maps each preparation step to whether it applies only to overseas trips.
var travelChecklistSteps = map[contract.TravelChecklistItem]bool{
	contract.TravelDatesShared:       false,
	contract.TravelTransportBooked:   false,
	contract.TravelContactShared:     false,
	contract.TravelHealthReady:       false,
	contract.TravelPassportValid:     true,
	contract.TravelEntryChecked:      true,
	contract.TravelInsuranceArranged: true,
	contract.TravelConsentChecked:    true,
}

// validTravelChecklist accepts only distinct steps that apply to the trip. A ticked step never clears a review concern.
func validTravelChecklist(input contract.EventInput) bool {
	if input.TravelChecklist == nil {
		return true
	}
	if input.Kind != "Travel" {
		return false
	}
	seen := map[contract.TravelChecklistItem]bool{}
	for _, step := range *input.TravelChecklist {
		overseasOnly, known := travelChecklistSteps[step]
		if !known || seen[step] || overseasOnly && input.TravelScope != "overseas" {
			return false
		}
		seen[step] = true
	}
	return true
}
