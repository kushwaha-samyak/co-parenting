package message

import (
	"fmt"
	"regexp"
	"strings"
)

// CareRules contains only reviewed rules from the applied document.
type CareRules struct {
	NoticeHours int `json:"noticeHours"`
}

// Issue explains a concern without making a legal determination.
type Issue struct {
	Code     string `json:"code"`
	Category string `json:"category"`
	Reason   string `json:"reason"`
}

// CheckResult is the server-authoritative preview used again at send time.
type CheckResult struct {
	Level                string   `json:"level"`
	Blocked              bool     `json:"blocked"`
	ConfirmationRequired bool     `json:"confirmationRequired"`
	Issues               []Issue  `json:"issues"`
	Suggestion           string   `json:"suggestion"`
	LeftOut              []string `json:"leftOut"`
}

var abuse = regexp.MustCompile(`(?i)\b(fuck\w*|f[*@#]+k\w*|cunt\w*|bitch\w*|bastard\w*|slut|whore|retard\w*|arsehole|asshole|dickhead|motherf\w*|piece of shit|go to hell|kill (you|yourself)|hurt you|smash your\w*|watch your back|you.?ll be sorry)\b`)

var change = regexp.MustCompile(`(?i)swap|change|instead|can.?t make|cancel`)
var soon = regexp.MustCompile(`(?i)\b(today|tonight|tomorrow)\b`)

type concern struct {
	pattern                       *regexp.Regexp
	level, code, category, reason string
}

var concerns = []concern{
	{regexp.MustCompile(`(?i)\b(always|never)\b`), "harsh", "absolute", "Tone", "Describe the specific event rather than always or never."},
	{regexp.MustCompile(`(?i)\b(stupid|idiot|idiotic|useless|pathetic|ridiculous|selfish|liar|lying|crazy|psycho|joke|lazy|hopeless|worthless|disgusting|loser|moron|dumb|hate|hateful|jerk|clown|toxic|narcissist|incompetent|irresponsible|shit|shitty|bullshit|bs|crap|damn|bloody|piss|pissed)\b|shut up|your fault|how dare you|sick of you|fed up with you|!!|\?!`), "harsh", "insult", "Tone", "Harsh words and blame can escalate conflict. Keep to the child's arrangements."},
	{regexp.MustCompile(`(?i)thanks for nothing|must be nice|nice job|how convenient|typical (you|of you)|classic you|of course you|as usual you|whatever|good luck with that|not my problem|your problem|deal with it|grow up|get a life|do what you want|don.?t bother|i.?m not surprised|funny how|you wish|yeah right|sure you (are|did|will)|😒|🙄|🙃`), "provocative", "sarcasm", "Negative or provocative", "Sarcasm and dismissive replies can read as digs. Say plainly what you need."},
	{regexp.MustCompile(`(?i)you don.?t care|you only care|you never cared|can.?t trust you|disappointed in you|you ruin|because of you|thanks to you|waste of (my )?time|you.?re the reason|nothing you (do|say)|\byou (didn.?t|forgot|failed|missed|keep|kept|refuse|ignored|messed|screwed|broke|lost)\b|\byou.?re (late|wrong|unreliable|careless|impossible)\b`), "provocative", "blame", "Negative or provocative", "Focus on what needs to happen next rather than blame."},
	{regexp.MustCompile(`(?i)he (doesn.?t want to|prefers|cries|is upset|hates|told me you|says you)|even leo (thinks|says)`), "provocative", "triangulate", "Negative or provocative", "Share concerns about your child as facts without putting them in the middle."},
	{regexp.MustCompile(`(?i)tell (your )?(mum|mom|dad|mother|father)|ask leo to|get leo to|leo can tell|tell leo to tell`), "plan_legal", "child_messenger", "Could cause conflict", "Keep adult arrangements directly between adults."},
	{regexp.MustCompile(`(?i)won.?t see him|keeping him|not bringing him|not handing him|can.?t have him|not getting him|not sending him`), "plan_legal", "withhold", "Legal risk", "Changing agreed care can have legal consequences. Seek qualified advice if safety is a concern."},
	{regexp.MustCompile(`(?i)see you in court|my lawyer|take you to court|call the police|report you|you.ll regret|i.ll make sure|bad (mother|father|parent|mum|mom|dad)|unfit|drunk|on drugs|neglect`), "plan_legal", "legal_threat", "Legal risk", "This may escalate conflict. Consider a factual child-focused request or qualified support."},
	{regexp.MustCompile(`(?i)new (girlfriend|boyfriend|partner)|your (girlfriend|boyfriend|partner)|last time|as usual|every time|\bagain\b`), "plan_legal", "conflict", "Could cause conflict", "Keep to current arrangements and what needs to happen next."},
}

// Check applies the same local rules to both parents.
func Check(subject, body string, rules *CareRules) CheckResult {
	result := classify(subject + " " + body)
	if rules != nil && rules.NoticeHours > 0 && change.MatchString(subject+" "+body) && soon.MatchString(subject+" "+body) {
		result.Issues = append(result.Issues, Issue{Code: "notice", Category: "Your plan", Reason: fmt.Sprintf("Your applied document requires %d hours’ notice. You may ask, but changes need written agreement.", rules.NoticeHours)})
		if result.Level == "calm" {
			result.Level = "plan_legal"
		}
		result.ConfirmationRequired = !result.Blocked
	}
	if len(result.Issues) > 0 {
		kept := []string{}
		for _, sentence := range sentences.FindAllString(body, -1) {
			sentence = strings.TrimSpace(sentence)
			if sentence == "" {
				continue
			}
			if len(classify(sentence).Issues) > 0 {
				result.LeftOut = append(result.LeftOut, sentence)
			} else {
				kept = append(kept, sentence)
			}
		}
		result.Suggestion = strings.Join(kept, " ")
		if result.Suggestion == "" || (len(result.LeftOut) > 0 && dangling.MatchString(result.Suggestion)) || len(classify(result.Suggestion).Issues) > 0 {
			result.Suggestion = "Could we discuss the arrangements and find a way forward for our child?"
		}
	}
	return result
}

var capitals = regexp.MustCompile(`\b[A-Z]{3,}\b`)

var sentences = regexp.MustCompile(`[^.!?\n]+[.!?]?`)
var dangling = regexp.MustCompile(`(?i)\b(it|that|this|them|these)\b`)

func classify(text string) CheckResult {
	result := CheckResult{Level: "calm", Issues: []Issue{}, LeftOut: []string{}}
	rank := map[string]int{"calm": 0, "plan_legal": 1, "harsh": 2, "provocative": 3, "abusive": 4}
	for _, rule := range concerns {
		if rule.pattern.MatchString(text) {
			result.Issues = append(result.Issues, Issue{Code: rule.code, Category: rule.category, Reason: rule.reason})
			if rank[rule.level] > rank[result.Level] {
				result.Level = rule.level
			}
		}
	}
	for _, word := range capitals.FindAllString(text, -1) {
		if word == "VIC" || word == "NSW" || word == "FDR" {
			continue
		}
		result.Issues = append(result.Issues, Issue{Code: "caps", Category: "Tone", Reason: "Capital letters can read as shouting."})
		if rank[result.Level] < rank["harsh"] {
			result.Level = "harsh"
		}
		break
	}

	if abuse.MatchString(text) {
		result.Level = "abusive"
		result.Blocked = true
		result.Issues = append(result.Issues, Issue{Code: "abuse", Category: "Abusive", Reason: "Abusive language or threats cannot be sent. Reword your message."})
	}
	result.ConfirmationRequired = len(result.Issues) > 0 && !result.Blocked
	return result
}
