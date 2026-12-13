package governance

import (
	"crypto/sha256"
	"encoding/hex"
	"os"
	"strings"
	"testing"
)

func TestCurrentNoticeDisclosesActualDevelopmentDirectory(t *testing.T) {
	old, err := os.ReadFile("policies/development-2026-12-13.json")
	if err != nil {
		t.Fatal(err)
	}
	digest := sha256.Sum256(old)
	if hex.EncodeToString(digest[:]) != "1ba36584d452054a53d2694d34c55796ac250b3d622d340f9fc8fb0f39ff55e5" {
		t.Fatal("published prior notice was edited")
	}
	current := CurrentPolicies()
	if current.Version != "development-2026-12-13.2" {
		t.Fatal("corrected notice needs a new version")
	}
	var text string
	for _, section := range current.Privacy.Sections {
		text += " " + section.Text
	}
	for _, required := range []string{"account ID", "display name", "masked email hint", "outside your workspace", "Profile photos remain account-private", "Generic file uploads preserve source bytes"} {
		if !strings.Contains(text, required) {
			t.Errorf("notice omits current processing: %s", required)
		}
	}
}
