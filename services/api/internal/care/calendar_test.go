package care

import (
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"testing"
	"time"
)

func TestNoAppliedDocumentDoesNotInventCare(t *testing.T) {
	month, err := Month("2026-12", nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(month.Days) != 31 || month.DocumentID != "" || len(month.Handovers) != 0 || len(month.Calls) != 0 || month.AlexNights != 0 || month.JordanNights != 0 {
		t.Fatalf("no-plan month = %+v", month)
	}
	if month.Days[0].Date != "2026-12-01" || month.Days[30].Date != "2026-12-31" || month.Days[0].OvernightParent != "" {
		t.Fatalf("days = %+v", month.Days)
	}
}

func sampleDocument() contract.ParentingDocument {
	return contract.ParentingDocument{ID: "plan-1", Rules: contract.CareRules{AnchorDate: "2026-12-07", AnchorParent: contract.Alex, Timezone: "Australia/Melbourne", HandoverTime: "15:15", HandoverLocation: "School", NoticeHours: 48, CallDays: []int{0, 3}, CallTime: "18:00", TravelNoticeDays: 14, InformationNoticeDays: 7, Overrides: []contract.CareOverride{}}}
}

func TestReviewedAnchorGeneratesAlternatingNightsAndHandovers(t *testing.T) {
	document := sampleDocument()
	month, err := Month("2026-12", &document)
	if err != nil {
		t.Fatal(err)
	}
	if month.DocumentID != "plan-1" || month.Timezone != "Australia/Melbourne" || month.AlexNights != 14 || month.JordanNights != 17 {
		t.Fatalf("totals = %+v", month)
	}
	for _, expected := range []struct {
		day    int
		parent string
	}{{1, "jordan"}, {6, "jordan"}, {7, "alex"}, {13, "alex"}, {14, "jordan"}, {21, "alex"}, {28, "jordan"}} {
		if month.Days[expected.day-1].OvernightParent != expected.parent {
			t.Fatalf("day %d = %s", expected.day, month.Days[expected.day-1].OvernightParent)
		}
	}
	if len(month.Handovers) != 4 || month.Handovers[0].At != "2026-12-07T15:15:00+11:00" || month.Handovers[0].To != "alex" || month.Handovers[0].From != "jordan" || month.Handovers[0].Location != "School" {
		t.Fatalf("handovers = %+v", month.Handovers)
	}
	if len(month.Calls) != 9 || month.Calls[0].At != "2026-12-02T18:00:00+11:00" || month.Calls[0].Parent != "alex" {
		t.Fatalf("calls = %+v", month.Calls)
	}
}

func TestActualCareChangesAtLocalHandoverAcrossDST(t *testing.T) {
	document := sampleDocument()
	document.Rules.AnchorDate = "2026-09-27"
	for _, scenario := range []struct {
		at   string
		want contract.Parent
	}{
		{"2026-10-04T15:14:59+11:00", contract.Alex},
		{"2026-10-04T15:15:00+11:00", contract.Jordan},
		{"2026-09-27T15:14:59+10:00", contract.Jordan},
		{"2026-09-27T15:15:00+10:00", contract.Alex},
	} {
		at, err := time.Parse(time.RFC3339, scenario.at)
		if err != nil {
			t.Fatal(err)
		}
		got, err := OwnerAt(document.Rules, at)
		if err != nil || got != scenario.want {
			t.Fatalf("care at %s = %s, %v", scenario.at, got, err)
		}
	}
	month, err := Month("2026-10", &document)
	if err != nil {
		t.Fatal(err)
	}
	if month.Handovers[0].At != "2026-10-04T15:15:00+11:00" || month.Days[3].OvernightParent != "jordan" {
		t.Fatalf("DST projection = %+v", month)
	}
}

func TestReviewedOverrideReplacesCareAndGeneratesOnlyRealTransitions(t *testing.T) {
	document := sampleDocument()
	document.Rules.Overrides = []contract.CareOverride{{Title: "Christmas", Parent: contract.Jordan, Start: "2026-12-24T17:00:00+11:00", End: "2026-12-25T14:00:00+11:00"}}
	month, err := Month("2026-12", &document)
	if err != nil {
		t.Fatal(err)
	}
	if month.Days[23].OvernightParent != "jordan" || month.Days[24].OvernightParent != "alex" || month.AlexNights != 13 || month.JordanNights != 18 {
		t.Fatalf("override nights = %+v", month)
	}
	if len(month.Handovers) != 6 || month.Handovers[3].At != "2026-12-24T17:00:00+11:00" || month.Handovers[4].At != "2026-12-25T14:00:00+11:00" {
		t.Fatalf("override handovers = %+v", month.Handovers)
	}
	document.Rules.Overrides = []contract.CareOverride{{Title: "Reviewed holiday", Parent: contract.Jordan, Start: "2026-12-20T17:00:00+11:00", End: "2026-12-29T14:00:00+11:00"}}
	month, err = Month("2026-12", &document)
	if err != nil || len(month.Handovers) != 2 {
		t.Fatalf("invented handovers inside override = %+v, %v", month.Handovers, err)
	}
}

func TestInvalidAndAmbiguousRulesCannotProduceCare(t *testing.T) {
	for _, change := range []struct {
		name string
		edit func(*contract.CareRules)
	}{
		{"unknown parent", func(r *contract.CareRules) { r.AnchorParent = "foreign" }},
		{"unknown timezone", func(r *contract.CareRules) { r.Timezone = "Not/AZone" }},
		{"invalid date", func(r *contract.CareRules) { r.AnchorDate = "2026-02-30" }},
		{"invalid notice", func(r *contract.CareRules) { r.NoticeHours = 0 }},
		{"missing location", func(r *contract.CareRules) { r.HandoverLocation = "  " }},
		{"duplicate call day", func(r *contract.CareRules) { r.CallDays = []int{0, 0} }},
		{"missing call time", func(r *contract.CareRules) { r.CallTime = "" }},
		{"invalid call day", func(r *contract.CareRules) { r.CallDays = []int{7} }},
		{"overlapping overrides", func(r *contract.CareRules) {
			r.Overrides = []contract.CareOverride{{Title: "First", Start: "2026-12-24T00:00:00Z", End: "2026-12-26T00:00:00Z", Parent: "alex"}, {Title: "Second", Start: "2026-12-25T00:00:00Z", End: "2026-12-27T00:00:00Z", Parent: "jordan"}}
		}},
	} {
		t.Run(change.name, func(t *testing.T) {
			document := sampleDocument()
			change.edit(&document.Rules)
			if _, err := Month("2026-12", &document); !errors.Is(err, ErrInvalid) {
				t.Fatalf("unsafe rules accepted: %v", err)
			}
		})
	}
	for _, month := range []string{"2026-13", "2026-1", "wrong", "1800-01", "2201-01"} {
		if _, err := Month(month, nil); !errors.Is(err, ErrInvalid) {
			t.Fatalf("month %s accepted", month)
		}
	}
	for _, scenario := range []struct{ anchor, month string }{{"2026-09-27", "2026-10"}, {"2026-03-29", "2026-04"}} {
		document := sampleDocument()
		document.Rules.AnchorDate = scenario.anchor
		document.Rules.HandoverTime = "02:30"
		if _, err := Month(scenario.month, &document); !errors.Is(err, ErrInvalid) {
			t.Fatalf("DST gap/fold normalized silently: %s, %v", scenario.month, err)
		}
	}
}
