package care

import (
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"testing"
	"time"
)

func TestAgreedChangeUpdatesOneNightAndRegeneratesTimedHandovers(t *testing.T) {
	doc := contract.ParentingDocument{ID: "plan-one", Rules: contract.CareRules{AnchorDate: "2026-12-07", AnchorParent: contract.Alex, Timezone: "Australia/Melbourne", HandoverTime: "15:15", HandoverLocation: "School", NoticeHours: 48, CallDays: []int{}, Overrides: []contract.CareOverride{}}}
	before, err := Month("2026-12", &doc)
	if err != nil {
		t.Fatal(err)
	}
	start, _ := time.Parse(time.RFC3339, "2026-12-18T17:00:00+11:00")
	end := start.Add(24 * time.Hour)
	after, err := Month("2026-12", &doc, Change{Start: start, End: end, Parent: contract.Alex, Label: "18 December"})
	if err != nil {
		t.Fatal(err)
	}
	if after.AlexNights != before.AlexNights+1 || after.JordanNights != before.JordanNights-1 || len(after.Handovers) != len(before.Handovers)+2 {
		t.Fatalf("before=%+v after=%+v", before, after)
	}
	found := false
	for _, handover := range after.Handovers {
		if handover.At == "2026-12-18T17:00:00+11:00" && handover.From == contract.Jordan && handover.To == contract.Alex && handover.Source == "Agreed swap · 18 December" {
			found = true
		}
	}
	if !found {
		t.Fatalf("missing agreed handover: %+v", after.Handovers)
	}
	if len(doc.Rules.Overrides) != 0 {
		t.Fatal("projection modified reviewed source rules")
	}
}
