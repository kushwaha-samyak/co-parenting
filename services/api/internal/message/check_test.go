package message

import (
	"strings"
	"testing"
)

func TestCalmMessageCanSend(t *testing.T) {
	result := Check("School hat", "Could you pack Leo's hat please?", nil)
	if result.Level != "calm" || result.Blocked || result.ConfirmationRequired || len(result.Issues) != 0 {
		t.Fatalf("calm message check = %+v", result)
	}
}

func TestAbuseInSubjectOrBodyBlocksSend(t *testing.T) {
	for _, input := range []struct{ subject, body string }{
		{"You are a bitch", "Please pack the hat"},
		{"Handover", "I will hurt you"},
		{"Reply", "Fuck you"},
	} {
		t.Run(input.subject+input.body, func(t *testing.T) {
			result := Check(input.subject, input.body, nil)
			if result.Level != "abusive" || !result.Blocked || result.ConfirmationRequired || len(result.Issues) == 0 {
				t.Fatalf("abuse check = %+v", result)
			}
		})
	}
}

func TestConcernsWarnWithoutBlocking(t *testing.T) {
	for _, input := range []struct{ body, level, code string }{
		{"You never pack the hat", "harsh", "absolute"},
		{"You are lazy", "harsh", "insult"},
		{"Must be nice to have a free weekend", "provocative", "sarcasm"},
		{"He told me you are late", "provocative", "triangulate"},
		{"I will take you to court", "plan_legal", "legal_threat"},
		{"Tell Leo to tell your dad", "plan_legal", "child_messenger"},
	} {
		t.Run(input.code, func(t *testing.T) {
			result := Check("Update", input.body, nil)
			if result.Level != input.level || result.Blocked || !result.ConfirmationRequired {
				t.Fatalf("warning = %+v", result)
			}
			found := false
			for _, issue := range result.Issues {
				if issue.Code == input.code {
					found = true
				}
			}
			if !found {
				t.Fatalf("missing %s in %+v", input.code, result)
			}
		})
	}
}

func TestAppliedNoticeUsesReviewedHoursOnly(t *testing.T) {
	body := "Could we swap tomorrow?"
	without := Check("Swap", body, nil)
	if len(without.Issues) != 0 {
		t.Fatalf("invented plan: %+v", without)
	}
	result := Check("Swap", body, &CareRules{NoticeHours: 72})
	if result.Level != "plan_legal" || !result.ConfirmationRequired || len(result.Issues) != 1 || !strings.Contains(result.Issues[0].Reason, "72 hours") {
		t.Fatalf("plan check = %+v", result)
	}
}

func TestRewriteDropsNegativeSentencesAndRechecksSuggestion(t *testing.T) {
	result := Check("School", "You are lazy. Could you pack the school hat?", nil)
	if result.Suggestion != "Could you pack the school hat?" || len(result.LeftOut) != 1 || result.LeftOut[0] != "You are lazy." {
		t.Fatalf("rewrite = %+v", result)
	}
	if check := Check("", result.Suggestion, nil); len(check.Issues) != 0 {
		t.Fatalf("unsafe suggestion = %+v", check)
	}
	dangling := Check("School", "You are lazy. Can you bring that tomorrow?", nil)
	if strings.Contains(dangling.Suggestion, "that") || dangling.Suggestion == "" {
		t.Fatalf("dangling rewrite = %+v", dangling)
	}
	abusive := Check("Handover", "Fuck you", nil)
	if abusive.Suggestion == "" || len(Check("", abusive.Suggestion, nil).Issues) > 0 {
		t.Fatalf("unsafe fallback = %+v", abusive)
	}
}

func TestCapitalsWarnButAustralianAbbreviationsDoNot(t *testing.T) {
	loud := Check("School", "PACK HIS HAT", nil)
	if loud.Level != "harsh" || !loud.ConfirmationRequired {
		t.Fatalf("capitals = %+v", loud)
	}
	normal := Check("VIC school", "OK, FDR in NSW", nil)
	if len(normal.Issues) != 0 {
		t.Fatalf("abbreviations = %+v", normal)
	}
}

func TestSuggestedReplacementIsRecheckedAgainstAppliedRules(t *testing.T) {
	rules := &CareRules{DocumentID: "reviewed-plan", NoticeHours: 72}
	result := Check("Swap", "Could we swap tomorrow?", rules)
	if result.Suggestion == "" || len(Check("", result.Suggestion, rules).Issues) != 0 {
		t.Fatalf("suggestion still violates applied rules: %+v", result)
	}
}

func TestTravelWarningsUseOnlyReviewedTerms(t *testing.T) {
	rules := &CareRules{DocumentID: "plan", NoticeHours: 48, TravelNoticeDays: 21, InterstateItineraryRequired: true, OverseasConsentRequired: true, NoChildMessenger: true}
	interstate := Check("Travel", "I'd like to plan an interstate trip.", rules)
	if len(interstate.Issues) != 1 || !strings.Contains(interstate.Issues[0].Reason, "21 days") || !strings.Contains(interstate.Issues[0].Reason, "itinerary") {
		t.Fatalf("interstate check = %+v", interstate)
	}
	overseas := Check("Travel", "I'd like to plan an overseas trip.", rules)
	if len(overseas.Issues) != 1 || !strings.Contains(overseas.Issues[0].Reason, "written consent") {
		t.Fatalf("overseas check = %+v", overseas)
	}
	child := Check("Arrangements", "Tell Leo to tell your dad.", rules)
	if child.Issues[0].Category != "Your plan" {
		t.Fatalf("child messenger check = %+v", child)
	}
	rules.TravelNoticeDays = 0
	rules.InterstateItineraryRequired = false
	rules.OverseasConsentRequired = false
	if result := Check("Travel", "I'd like to plan an overseas trip.", rules); len(result.Issues) != 0 {
		t.Fatalf("invented travel rule = %+v", result)
	}
	if result := Check("Travel", "I'd like to plan an interstate trip.", nil); len(result.Issues) != 0 {
		t.Fatalf("invented plan = %+v", result)
	}
}
