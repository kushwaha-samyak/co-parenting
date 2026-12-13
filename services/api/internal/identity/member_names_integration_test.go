//go:build integration

package identity

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

func TestCurrentFamilyMembersSeeDirectoryNamesWithoutPrivateProfilePreferences(t *testing.T) {
	store, _, parents, setup := restrictedFamilyFixture(t)
	parents[0].Name = "Alex Provider"
	parents[1].Name = "Taylor Provider"
	for _, parent := range parents[:2] {
		if err := store.RememberName(t.Context(), parent); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := store.SetName(t.Context(), parents[1], "Private chosen name"); err != nil {
		t.Fatal(err)
	}
	if _, err := store.Members(t.Context(), parents[1].User.Id, setup.ID); !errors.Is(err, ErrNotFound) {
		t.Fatal("pending account saw shared names")
	}
	invite, err := store.Invite(t.Context(), parents[0].User.Id, setup.ID, parents[1].User.Email, "names-invite")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.Accept(t.Context(), parents[1].User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	members, err := store.Members(t.Context(), parents[0].User.Id, setup.ID)
	if err != nil {
		t.Fatal(err)
	}
	encoded, err := json.Marshal(members)
	if err != nil || !strings.Contains(string(encoded), `"name":"Alex Provider"`) || !strings.Contains(string(encoded), `"name":"Taylor Provider"`) {
		t.Fatal("authorised provider names missing from roster")
	}
	if strings.Contains(string(encoded), "Private chosen name") {
		t.Fatal("private profile preference disclosed")
	}
	if _, err := store.Members(t.Context(), parents[2].User.Id, setup.ID); !errors.Is(err, ErrNotFound) {
		t.Fatal("foreign account saw family names")
	}
	profile, err := store.Profile(t.Context(), parents[1])
	if err != nil || profile.Name != "Private chosen name" {
		t.Fatal("public roster changed private profile preference")
	}
}
