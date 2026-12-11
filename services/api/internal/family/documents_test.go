package family

import (
	"errors"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func documentInput() contract.DocumentInput {
	return contract.DocumentInput{Kind: contract.Plan, Title: "Reviewed parenting plan", SignedDate: "2026-12-01", SourceText: "Week about, Monday school pickup at 3:15 pm; 48 hours notice.", Confirmed: true, Rules: contract.CareRules{AnchorDate: "2026-12-07", AnchorParent: contract.Alex, Timezone: "Australia/Melbourne", HandoverTime: "15:15", HandoverLocation: "School", NoticeHours: 48, CallDays: []int{0, 3}, CallTime: "18:00", TravelNoticeDays: 14, InformationNoticeDays: 7, Overrides: []contract.CareOverride{}}}
}

func TestReviewedReferenceDoesNotChangeCareAndSurvivesRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "family.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	input := documentInput()
	saved, err := store.SaveDocument(t.Context(), "family-a", "alex", "save-1", input)
	if err != nil {
		t.Fatal(err)
	}
	if saved.Revision != 1 || saved.Document.Version != 1 || saved.Document.Status != "reference" || saved.Document.ReviewedBy != "alex" || saved.Document.SourceText != input.SourceText {
		t.Fatalf("reviewed document = %+v", saved)
	}
	library := store.Documents("family-a")
	if library.AppliedDocumentID != "" || len(library.Documents) != 1 {
		t.Fatalf("reference changed applied rules: %+v", library)
	}
	reopened, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	if got := reopened.Documents("family-a"); len(got.Documents) != 1 || got.Documents[0].ID != saved.Document.ID || got.Revision != 1 {
		t.Fatalf("document not persisted: %+v", got)
	}
	if len(reopened.Documents("family-b").Documents) != 0 {
		t.Fatal("foreign family document disclosed")
	}
}

func TestLegacyMessageHistoryRemainsReadable(t *testing.T) {
	content, err := os.ReadFile("testdata/legacy-messages.json")
	if err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(t.TempDir(), "family.json")
	if err := os.WriteFile(path, content, 0600); err != nil {
		t.Fatal(err)
	}
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	before := store.List("local-synthetic-family")
	if len(before) != 1 || before[0].Body != "Could you pack the school hat please?" {
		t.Fatalf("legacy record = %+v", before)
	}
	if _, err := store.SaveDocument(t.Context(), "local-synthetic-family", "alex", "review", documentInput()); err != nil {
		t.Fatal(err)
	}
	reopened, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	after := reopened.List("local-synthetic-family")
	if len(after) != 1 || after[0].Hash != before[0].Hash || after[0].ID != before[0].ID {
		t.Fatal("existing message history changed")
	}
}

func TestDocumentAdmissionRequiresReviewAndCurrentRevision(t *testing.T) {
	for _, scenario := range []struct {
		name string
		edit func(*contract.DocumentInput)
		want error
	}{
		{"not reviewed", func(i *contract.DocumentInput) { i.Confirmed = false }, ErrReviewRequired},
		{"stale library", func(i *contract.DocumentInput) { i.ExpectedRevision = 1 }, ErrRevision},
		{"missing title", func(i *contract.DocumentInput) { i.Title = "  " }, ErrInvalidDocument},
		{"invalid kind", func(i *contract.DocumentInput) { i.Kind = "unknown" }, ErrInvalidDocument},
		{"invalid signed date", func(i *contract.DocumentInput) { i.SignedDate = "2026-02-30" }, ErrInvalidDocument},
		{"missing source", func(i *contract.DocumentInput) { i.SourceText = "  " }, ErrInvalidDocument},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			store, err := Open(filepath.Join(t.TempDir(), "family.json"))
			if err != nil {
				t.Fatal(err)
			}
			input := documentInput()
			scenario.edit(&input)
			if _, err := store.SaveDocument(t.Context(), "family-a", "alex", "save", input); !errors.Is(err, scenario.want) {
				t.Fatalf("error = %v, want %v", err, scenario.want)
			}
			if library := store.Documents("family-a"); len(library.Documents) != 0 || library.Revision != 0 {
				t.Fatal("rejected review persisted")
			}
		})
	}
}

func TestReviewCommandReplayDoesNotCreateAnotherVersion(t *testing.T) {
	path := filepath.Join(t.TempDir(), "family.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	input := documentInput()
	first, err := store.SaveDocument(t.Context(), "family-a", "alex", "same", input)
	if err != nil {
		t.Fatal(err)
	}
	store, err = Open(path)
	if err != nil {
		t.Fatal(err)
	}
	replay, err := store.SaveDocument(t.Context(), "family-a", "alex", "same", input)
	if err != nil || replay.Document.ID != first.Document.ID || replay.Revision != first.Revision || len(store.Documents("family-a").Documents) != 1 {
		t.Fatalf("duplicate review = %+v, %v", replay, err)
	}
	input.Title = "Different title"
	if _, err := store.SaveDocument(t.Context(), "family-a", "alex", "same", input); !errors.Is(err, message.ErrConflict) {
		t.Fatalf("key reuse = %v", err)
	}
	if _, err := store.Send(t.Context(), "family-a", "alex", "same", message.Draft{Subject: "Hat", Body: "Please pack the hat"}); !errors.Is(err, message.ErrConflict) {
		t.Fatalf("cross-operation key reuse = %v", err)
	}
}

func TestOnlyAppliedReviewedVersionDrivesCareAndMessageChecks(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	input := documentInput()
	input.Apply = true
	first, err := store.SaveDocument(t.Context(), "family-a", "alex", "first", input)
	if err != nil {
		t.Fatal(err)
	}
	if first.Document.Status != "applied" || store.Documents("family-a").AppliedDocumentID != first.Document.ID {
		t.Fatal("reviewed plan not applied")
	}
	preview := store.Check("family-a", "Swap", "Could we swap tomorrow?")
	if preview.DocumentID != first.Document.ID || !strings.Contains(preview.Issues[0].Reason, "48 hours") {
		t.Fatalf("applied check = %+v", preview)
	}
	input.Apply = false
	input.ExpectedRevision = 1
	input.Rules.NoticeHours = 72
	input.Title = "Updated plan"
	second, err := store.SaveDocument(t.Context(), "family-a", "jordan", "second", input)
	if err != nil {
		t.Fatal(err)
	}
	if second.Document.Version != 2 || store.Check("family-a", "Swap", "Could we swap tomorrow?").DocumentID != first.Document.ID {
		t.Fatal("reference version changed care")
	}
	if _, err := store.ApplyDocument(t.Context(), "family-b", "alex", "foreign", first.Document.ID, contract.ApplyDocumentInput{Confirmed: true}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("foreign document error = %v", err)
	}
	if _, err := store.ApplyDocument(t.Context(), "family-a", "alex", "stale", second.Document.ID, contract.ApplyDocumentInput{Confirmed: true, ExpectedRevision: 1}); !errors.Is(err, ErrRevision) {
		t.Fatalf("stale apply = %v", err)
	}
	applied, err := store.ApplyDocument(t.Context(), "family-a", "alex", "apply", second.Document.ID, contract.ApplyDocumentInput{Confirmed: true, ExpectedRevision: 2})
	if err != nil {
		t.Fatal(err)
	}
	if applied.Revision != 3 || applied.Document.Status != "applied" {
		t.Fatalf("apply result = %+v", applied)
	}
	library := store.Documents("family-a")
	if len(library.Documents) != 2 || library.Documents[0].Status != "reference" || library.Documents[1].Status != "applied" {
		t.Fatalf("versions not retained = %+v", library)
	}
	preview = store.Check("family-a", "Swap", "Could we swap tomorrow?")
	if preview.DocumentID != second.Document.ID || !strings.Contains(preview.Issues[0].Reason, "72 hours") {
		t.Fatalf("replaced check = %+v", preview)
	}
	month, err := store.CareMonth("family-a", "2026-12")
	if err != nil || month.DocumentID != second.Document.ID || len(month.Handovers) != 4 {
		t.Fatalf("applied care = %+v, %v", month, err)
	}
	replay, err := store.ApplyDocument(t.Context(), "family-a", "alex", "apply", second.Document.ID, contract.ApplyDocumentInput{Confirmed: true, ExpectedRevision: 2})
	if err != nil || replay.Revision != applied.Revision {
		t.Fatalf("apply replay = %+v, %v", replay, err)
	}
}

func TestSendRechecksCurrentAppliedDocumentAndRejectsStalePreview(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	input := documentInput()
	input.Apply = true
	saved, err := store.SaveDocument(t.Context(), "family-a", "alex", "plan", input)
	if err != nil {
		t.Fatal(err)
	}
	draft := message.Draft{Subject: "Swap", Body: "Could we swap tomorrow?", Confirmed: true}
	if _, err := store.Send(t.Context(), "family-a", "alex", "stale", draft); !errors.Is(err, ErrStalePlan) {
		t.Fatalf("stale preview was accepted: %v", err)
	}
	draft.CheckedDocumentID = saved.Document.ID
	draft.Confirmed = false
	if _, err := store.Send(t.Context(), "family-a", "alex", "unconfirmed", draft); !errors.Is(err, message.ErrConfirmation) {
		t.Fatalf("plan warning bypassed: %v", err)
	}
	draft.Confirmed = true
	sent, err := store.Send(t.Context(), "family-a", "alex", "sent", draft)
	if err != nil || sent.Check.DocumentID != saved.Document.ID || !strings.Contains(sent.Check.Issues[0].Reason, "48 hours") {
		t.Fatalf("persisted check = %+v, %v", sent, err)
	}
	input.ExpectedRevision = 1
	input.Rules.NoticeHours = 72
	if _, err := store.SaveDocument(t.Context(), "family-a", "jordan", "replacement", input); err != nil {
		t.Fatal(err)
	}
	replay, err := store.Send(t.Context(), "family-a", "alex", "sent", draft)
	if err != nil || replay.ID != sent.ID {
		t.Fatalf("old committed command lost after rule replacement: %+v, %v", replay, err)
	}
	if _, err := store.Send(t.Context(), "family-a", "alex", "new-stale", draft); !errors.Is(err, ErrStalePlan) {
		t.Fatalf("stale confirmation accepted: %v", err)
	}
}

func TestReturnedDocumentCannotAlterCommittedReviewOrReplay(t *testing.T) {
	store, err := Open(filepath.Join(t.TempDir(), "family.json"))
	if err != nil {
		t.Fatal(err)
	}
	input := documentInput()
	first, err := store.SaveDocument(t.Context(), "family-a", "alex", "review", input)
	if err != nil {
		t.Fatal(err)
	}
	first.Document.Rules.CallDays[0] = 6
	input.Rules.CallDays[0] = 5
	replayInput := documentInput()
	replay, err := store.SaveDocument(t.Context(), "family-a", "alex", "review", replayInput)
	if err != nil || replay.Document.Rules.CallDays[0] != 0 {
		t.Fatalf("returned review mutated replay: %+v, %v", replay, err)
	}
	library := store.Documents("family-a")
	library.Documents[0].Rules.CallDays[0] = 4
	if got := store.Documents("family-a"); got.Documents[0].Rules.CallDays[0] != 0 {
		t.Fatal("library snapshot mutated committed document")
	}
}

func TestMalformedFamilyStateIsRejectedBeforeUse(t *testing.T) {
	for _, content := range []string{
		`{"version":2,"entries":[],"documents":[],"applied":null,"revisions":null}`,
		`{"version":2,"entries":[],"documents":[],"applied":{"family-a":"missing"},"revisions":{"family-a":1}}`,
	} {
		path := filepath.Join(t.TempDir(), "family.json")
		if err := os.WriteFile(path, []byte(content), 0600); err != nil {
			t.Fatal(err)
		}
		if _, err := Open(path); err == nil {
			t.Fatal("malformed family state accepted")
		}
	}
}

func TestFailedDocumentCommitPreservesAppliedRulesAndVersions(t *testing.T) {
	path := filepath.Join(t.TempDir(), "family.json")
	store, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	input := documentInput()
	input.Apply = true
	first, err := store.SaveDocument(t.Context(), "family-a", "alex", "first", input)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(path, path+".backup"); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(path, 0700); err != nil {
		t.Fatal(err)
	}
	input.ExpectedRevision = 1
	input.Rules.NoticeHours = 72
	if _, err := store.SaveDocument(t.Context(), "family-a", "jordan", "second", input); err == nil {
		t.Fatal("failed persistence returned success")
	}
	library := store.Documents("family-a")
	if library.Revision != 1 || len(library.Documents) != 1 || library.AppliedDocumentID != first.Document.ID {
		t.Fatalf("partial document commit = %+v", library)
	}
	if check := store.Check("family-a", "Swap", "Could we swap tomorrow?"); !strings.Contains(check.Issues[0].Reason, "48 hours") {
		t.Fatalf("failed write changed checks = %+v", check)
	}
}
