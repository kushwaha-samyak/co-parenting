package care

import (
	"testing"
	"time"
)

func TestOvernightOnMatchesMonthProjectionAcrossDSTAndAgreedChanges(t *testing.T) {
	document := sampleDocument()
	zone, _ := time.LoadLocation(document.Rules.Timezone)
	changes := []Change{{Start: time.Date(2026, 10, 3, 15, 15, 0, 0, zone), End: time.Date(2026, 10, 6, 15, 15, 0, 0, zone), Parent: "jordan", Label: "2026-10-03"}}
	for _, month := range []string{"2026-04", "2026-10", "2026-12"} {
		projected, err := Month(month, &document, changes...)
		if err != nil {
			t.Fatal(err)
		}
		for _, day := range projected.Days {
			got, err := OvernightOn(&document, day.Date, changes...)
			if err != nil || string(got) != day.OvernightParent {
				t.Fatalf("%s: OvernightOn=%q err=%v, Month=%q", day.Date, got, err, day.OvernightParent)
			}
		}
	}
}

func TestOvernightOnRejectsMissingPlanAndUnsupportedDates(t *testing.T) {
	document := sampleDocument()
	if _, err := OvernightOn(nil, "2026-12-01"); err != ErrInvalid {
		t.Fatalf("missing plan: %v", err)
	}
	for _, date := range []string{"", "2026-13-01", "1800-01-01", "2026-12-1"} {
		if _, err := OvernightOn(&document, date); err != ErrInvalid {
			t.Fatalf("%q accepted: %v", date, err)
		}
	}
}
