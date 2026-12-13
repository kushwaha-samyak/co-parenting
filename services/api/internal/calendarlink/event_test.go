package calendarlink

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"testing"
)

func TestExportUsesOneStableIdentityAndExclusiveLocalDates(t *testing.T) {
	input := contract.EventInput{Date: "2027-04-03", EndDate: "2027-04-05", Timezone: "Australia/Melbourne", Title: "Private health details"}
	event, err := Export("connection-a", "event-a", input, false, 30)
	if err != nil {
		t.Fatal(err)
	}
	if event.Start.Date != "2027-04-03" || event.End.Date != "2027-04-06" || event.Summary != "Common Ground event" {
		t.Fatalf("incorrect export: %+v", event)
	}
	again, _ := Export("connection-a", "event-a", input, false, 30)
	other, _ := Export("connection-b", "event-a", input, false, 30)
	if event.ID != again.ID || event.ID == other.ID || len(event.ID) != 64 {
		t.Fatal("unstable destination identity")
	}
}

func TestTimedExportRequiresDurationAndResolvesDST(t *testing.T) {
	input := contract.EventInput{Date: "2027-04-04", EndDate: "2027-04-04", Time: "03:15", Timezone: "Australia/Melbourne", Title: "Appointment"}
	event, err := Export("a", "b", input, true, 45)
	if err != nil || event.Start.DateTime != "2027-04-04T03:15:00+10:00" || event.End.DateTime != "2027-04-04T04:00:00+10:00" || event.Summary != "Appointment" {
		t.Fatalf("incorrect timed export: %+v %v", event, err)
	}
	if _, err := Export("a", "b", input, false, 0); err == nil {
		t.Fatal("invented duration")
	}
	input.Date = "2027-10-03"
	input.Time = "02:30"
	if _, err := Export("a", "b", input, false, 30); err == nil {
		t.Fatal("accepted nonexistent DST time")
	}
}
