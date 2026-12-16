//go:build integration

package storage

import (
	"errors"
	"fmt"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

func TestEventAttachmentsShareOnlyWithTheEventsMembers(t *testing.T) {
	admin := testdb.New(t)
	conn, err := admin.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	pool := testdb.App(t, admin)
	users := identity.New(pool)
	must := func(p identity.Principal, err error) identity.Principal {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
		return p
	}
	ownerHome := must(users.Resolve(t.Context(), "attach-a", "a@example.test", ""))
	peerHome := must(users.Resolve(t.Context(), "attach-b", "b@example.test", ""))
	stranger := must(users.Resolve(t.Context(), "attach-c", "c@example.test", ""))
	group, err := users.CreateGroup(t.Context(), ownerHome.User.Id, "Shared care", "family")
	if err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), ownerHome.User.Id, group.ID, peerHome.User.Email, "invite")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), peerHome.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	owner := must(users.Resolve(t.Context(), ownerHome.User.Id, ownerHome.User.Email, group.ID))
	peer := must(users.Resolve(t.Context(), peerHome.User.Id, peerHome.User.Email, group.ID))
	event, err := family.NewPostgres(pool).SaveEvent(identity.WithPrincipal(t.Context(), owner), group.ID, owner.User.Id, "event",
		contract.EventInput{Kind: "School", Title: "Synthetic event", Date: "2026-12-18", EndDate: "2026-12-18", Timezone: "Australia/Melbourne", Participant: "both"})
	if err != nil {
		t.Fatal(err)
	}
	objects := &testObjects{object: Object{Encrypted: true, DetectedType: "text/plain", ContentType: "text/plain", Size: 4, Checksum: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="}}
	files := New(pool, objects)
	upload := func(name string) string {
		t.Helper()
		ticket, err := files.Prepare(t.Context(), owner, contract.FileInput{Name: name, ContentType: "text/plain", Size: 4, Checksum: objects.object.Checksum}, name)
		if err != nil {
			t.Fatal(err)
		}
		return ticket.File.ID
	}
	ready := func(name string) string {
		t.Helper()
		id := upload(name)
		if _, err := files.Complete(t.Context(), owner, id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	listed := func(p identity.Principal, want int) {
		t.Helper()
		if got, err := files.EventAttachments(t.Context(), p, event.ID); err != nil || got == nil || len(got) != want {
			t.Fatalf("attachments=%v %v want %d", got, err, want)
		}
	}

	if _, err := files.AttachToEvent(t.Context(), owner, event.ID, upload("pending")); !errors.Is(err, ErrPending) {
		t.Fatalf("pending=%v", err)
	}
	id := ready("ticket")
	if _, err := files.Link(t.Context(), peer, id, "inline"); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("shared before attaching: %v", err)
	}
	for name, try := range map[string]func() error{
		"another parent's file": func() error { _, err := files.AttachToEvent(t.Context(), peer, event.ID, id); return err },
		"another group's event": func() error { _, err := files.AttachToEvent(t.Context(), ownerHome, event.ID, id); return err },
		"unknown event":         func() error { _, err := files.AttachToEvent(t.Context(), owner, "none", id); return err },
		"invalid file":          func() error { _, err := files.AttachToEvent(t.Context(), owner, event.ID, "none"); return err },
	} {
		if err := try(); !errors.Is(err, identity.ErrNotFound) {
			t.Errorf("%s=%v", name, err)
		}
	}
	attached, err := files.AttachToEvent(t.Context(), owner, event.ID, id)
	if err != nil {
		t.Fatal(err)
	}
	replay, err := files.AttachToEvent(t.Context(), owner, event.ID, id)
	if err != nil || replay.Revision != attached.Revision {
		t.Fatalf("replay=%+v %v", replay, err)
	}
	listed(owner, 1)
	listed(peer, 1)
	listed(stranger, 0)
	if _, err := files.Link(t.Context(), peer, id, "inline"); err != nil {
		t.Fatalf("peer cannot open: %v", err)
	}
	if got, _ := files.EventAttachments(t.Context(), peer, event.ID); got[0].CanEdit || got[0].CanDelete {
		t.Fatal("attachment granted writes")
	}

	if _, err := files.Manage(t.Context(), owner, id, contract.FileCommand{Action: "revoke", ExpectedRevision: attached.Revision, GroupId: &group.ID}, "stop"); err != nil {
		t.Fatal(err)
	}
	if _, err := files.AttachToEvent(t.Context(), owner, event.ID, id); err != nil {
		t.Fatal(err)
	}
	listed(peer, 0)
	if _, err := files.Link(t.Context(), peer, id, "inline"); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("replay restored a stopped share: %v", err)
	}

	for i := 1; i < maxEventAttachments; i++ {
		if _, err := files.AttachToEvent(t.Context(), owner, event.ID, ready(fmt.Sprint("extra-", i))); err != nil {
			t.Fatal(err)
		}
	}
	extra := ready("one-too-many")
	if _, err := files.AttachToEvent(t.Context(), owner, event.ID, extra); !errors.Is(err, ErrAttachmentLimit) {
		t.Fatalf("limit=%v", err)
	}
	if _, err := files.Link(t.Context(), peer, extra, "inline"); !errors.Is(err, identity.ErrNotFound) {
		t.Fatalf("a refused attachment was shared: %v", err)
	}
}
