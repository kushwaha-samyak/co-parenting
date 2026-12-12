package email

import (
	"golang.org/x/net/html"
	"strings"
	"testing"
)

func TestInvitationRendersAsAReadableEmailCardWithMatchingPlainTextInstructions(t *testing.T) {
	m := InvitationV1("invitation", "parent@example.test", "Common Ground <noreply@tesserix.app>", "https://co-parenting-dev.tesserix.app/join")
	doc, err := html.Parse(strings.NewReader(m.HTML))
	if err != nil {
		t.Fatal(err)
	}
	cards, buttons := 0, 0
	var visit func(*html.Node)
	visit = func(n *html.Node) {
		if n.Type == html.ElementNode {
			if n.Data == "main" {
				t.Error("Gmail can discard the card styling on unsupported main elements")
			}
			attrs := map[string]string{}
			for _, a := range n.Attr {
				attrs[a.Key] = a.Val
			}
			if n.Data == "table" && attrs["role"] == "presentation" && attrs["width"] == "600" {
				cards++
			}
			if n.Data == "a" && attrs["href"] == "https://co-parenting-dev.tesserix.app/join" {
				buttons++
			}
			if n.Data == "img" || n.Data == "script" {
				t.Error("transactional invitation must not load tracking or scripts")
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			visit(c)
		}
	}
	visit(doc)
	if cards != 1 || buttons != 1 {
		t.Fatalf("readable centered card=%d invitation action=%d", cards, buttons)
	}
	for _, instruction := range []string{"Google account", "Workspaces", "seven days", "private preview", "view only"} {
		if !strings.Contains(m.Text, instruction) || !strings.Contains(m.HTML, instruction) {
			t.Errorf("missing matching instruction: %s", instruction)
		}
	}
	if m.Key != "invitation/invitation/v1" || m.To != "parent@example.test" || m.From != "Common Ground <noreply@tesserix.app>" {
		t.Fatal("presentation change altered delivery identity")
	}
}
