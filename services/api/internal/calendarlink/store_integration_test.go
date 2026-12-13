//go:build integration

package calendarlink

import (
	"context"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"testing"
	"time"
)

func fixture(t *testing.T) (*pgxpool.Pool, *pgxpool.Pool, identity.Principal, *Service) {
	t.Helper()
	admin := testdb.New(t)
	c, err := admin.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), c.Conn())
	c.Release()
	if err != nil {
		t.Fatal(err)
	}
	app := testdb.App(t, admin)
	p, err := identity.New(app).Resolve(t.Context(), "calendar-link-parent", "parent@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	v, _ := NewVault(make([]byte, 32))
	return admin, app, p, New(app, v, Google{}, nil)
}

// Use the database clock for due work; the disposable PostgreSQL VM and host
// are separate clocks, so a host timestamp can precede the committed job.
func databaseNow(t *testing.T, pool *pgxpool.Pool) time.Time {
	t.Helper()
	var now time.Time
	if err := pool.QueryRow(t.Context(), `SELECT clock_timestamp()`).Scan(&now); err != nil {
		t.Fatal(err)
	}
	return now
}

func TestPreferencesAndJobsStayScopedAndCommitWithEvent(t *testing.T) {
	admin, app, p, s := fixture(t)
	prefs := contract.CalendarPreferences{AllDayTime: "09:00", ReminderMinutes: 15}
	if _, err := s.Preferences(t.Context(), p, prefs); err != nil {
		t.Fatal(err)
	}
	// Provider setup is synthetic; this test proves database/authority guarantees.
	if _, err := admin.Exec(t.Context(), `UPDATE calendar_link.connections SET state='connected',token='cipher'::bytea WHERE user_id=$1`, p.User.Id); err != nil {
		t.Fatal(err)
	}
	in := contract.EventInput{Date: "2027-04-04", EndDate: "2027-04-04", Timezone: "Australia/Melbourne", Title: "Synthetic", Kind: "School", Participant: "both"}
	ctx := identity.WithPrincipal(t.Context(), p)
	event, err := family.NewPostgres(app).SaveEvent(ctx, p.Group.ID, p.User.Id, "once", in)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = family.NewPostgres(app).SaveEvent(ctx, p.Group.ID, p.User.Id, "once", in); err != nil {
		t.Fatal(err)
	}
	exports, err := s.Exports(t.Context(), p)
	if err != nil || len(exports.Items) != 1 || exports.Items[0].EventId != event.ID {
		t.Fatalf("missing unique durable export: %+v %v", exports, err)
	}
	foreign, err := identity.New(app).Resolve(t.Context(), "foreign", "foreign@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	foreign.Group = p.Group
	if _, err = s.Exports(t.Context(), foreign); err == nil {
		t.Fatal("foreign account read exports")
	}
	if _, err = admin.Exec(t.Context(), `DELETE FROM identity.memberships WHERE group_id=$1 AND user_id=$2`, p.Group.ID, p.User.Id); err != nil {
		t.Fatal(err)
	}
	worker := New(testdb.Worker(t, admin), s.vault, Google{}, nil)
	jobs, err := worker.claim(t.Context(), databaseNow(t, admin))
	if err != nil {
		t.Fatal(err)
	}
	for _, job := range jobs {
		if _, err = worker.load(t.Context(), job); err == nil {
			t.Fatal("revoked member released export")
		}
	}
	if _, err = worker.pool.Exec(context.Background(), `SELECT title FROM calendar.events`); err == nil {
		t.Fatal("worker has broad event read permission")
	}
}

type unknownPush struct{ calls int }

func (p *unknownPush) Send(context.Context, string, string, string, string) error {
	p.calls++
	return ErrPushUnknown
}
func TestUnknownPushAndCrashCannotReplayAnAlert(t *testing.T) {
	admin, app, p, s := fixture(t)
	if _, err := s.Preferences(t.Context(), p, contract.CalendarPreferences{AllDayTime: "09:00", ReminderMinutes: 15}); err != nil {
		t.Fatal(err)
	}
	if err := s.Device(t.Context(), p, "5298adab-2596-4097-a629-689c54b62815", "ExpoPushToken[synthetic_device_only]"); err != nil {
		t.Fatal(err)
	}
	start := time.Now().UTC().Add(5 * time.Minute)
	duration := 30
	in := contract.EventInput{Date: start.Format(time.DateOnly), EndDate: start.Format(time.DateOnly), Time: start.Format("15:04"), Timezone: "UTC", DurationMinutes: &duration, Title: "Private", Kind: "School", Participant: "both"}
	if _, err := family.NewPostgres(app).SaveEvent(identity.WithPrincipal(t.Context(), p), p.Group.ID, p.User.Id, "push-once", in); err != nil {
		t.Fatal(err)
	}
	sender := &unknownPush{}
	worker := New(testdb.Worker(t, admin), s.vault, Google{}, sender)
	if err := worker.Dispatch(t.Context(), databaseNow(t, admin)); err != nil {
		t.Fatal(err)
	}
	if err := worker.Dispatch(t.Context(), databaseNow(t, admin).Add(3*time.Minute)); err != nil {
		t.Fatal(err)
	}
	var state string
	if err := admin.QueryRow(t.Context(), `SELECT state FROM calendar_link.jobs WHERE kind='push'`).Scan(&state); err != nil {
		t.Fatal(err)
	}
	if sender.calls != 1 || state != "attention" {
		t.Fatal("unknown push was replayed", sender.calls, state)
	}
}

func TestGroupInvitationHasOneOrganizerAndRechecksExactRecipient(t *testing.T) {
	admin, app, p, s := fixture(t)
	users := identity.New(app)
	second, err := users.Resolve(t.Context(), "calendar-link-second", "second@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	invitation, err := users.Invite(t.Context(), p.User.Id, p.Group.ID, second.User.Email, "invite-parent")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), second.User.Id, invitation.ID); err != nil {
		t.Fatal(err)
	}
	second, err = users.Resolve(t.Context(), second.User.Id, second.User.Email, p.Group.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, parent := range []identity.Principal{p, second} {
		if _, err = s.Preferences(t.Context(), parent, contract.CalendarPreferences{AllDayTime: "09:00", ReminderMinutes: -1}); err != nil {
			t.Fatal(err)
		}
		if _, err = admin.Exec(t.Context(), `UPDATE calendar_link.connections SET state='connected',token='cipher'::bytea WHERE user_id=$1 AND group_id=$2`, parent.User.Id, p.Group.ID); err != nil {
			t.Fatal(err)
		}
	}
	yes := true
	id, email := second.User.Id, second.User.Email
	in := contract.EventInput{Date: "2027-04-04", EndDate: "2027-04-04", Timezone: "Australia/Melbourne", Title: "Parent group meeting", Kind: "School", Participant: "both", InviteParents: &yes, InvitedParentId: &id, InvitedParentEmail: &email}
	ctx := identity.WithPrincipal(t.Context(), p)
	event, err := family.NewPostgres(app).SaveEvent(ctx, p.Group.ID, p.User.Id, "group-event", in)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = family.NewPostgres(app).SaveEvent(ctx, p.Group.ID, p.User.Id, "group-event", in); err != nil {
		t.Fatal(err)
	}
	var count int
	if err = admin.QueryRow(t.Context(), `SELECT count(*) FROM calendar_link.jobs WHERE kind='export'`).Scan(&count); err != nil || count != 1 {
		t.Fatal("group invitation created duplicate personal exports", count, err)
	}
	shared, err := family.NewPostgres(app).ReadEvents(identity.WithPrincipal(t.Context(), second), p.Group.ID, "2027-04")
	if err != nil || len(shared) != 1 || shared[0].ID != event.ID {
		t.Fatal("second parent could not reopen the group event", err)
	}
	worker := New(testdb.Worker(t, admin), s.vault, Google{}, nil)
	jobs, err := worker.claim(t.Context(), databaseNow(t, admin))
	if err != nil || len(jobs) != 1 {
		t.Fatal("missing organizer job", err)
	}
	projection, err := worker.load(t.Context(), jobs[0])
	if err != nil || projection.InviteEmail != email || projection.Title != "" {
		t.Fatal("unreviewed recipient or private title leaked", err)
	}
	if err = users.Remove(t.Context(), p.User.Id, p.Group.ID, second.User.Id); err != nil {
		t.Fatal(err)
	}
	if _, err = worker.load(t.Context(), jobs[0]); err == nil {
		t.Fatal("removed invite recipient was still disclosed")
	}
}

func TestPhoneKeepsRemindersAcrossParentsGroupsButNotAccounts(t *testing.T) {
	admin, app, p, s := fixture(t)
	if _, err := s.Preferences(t.Context(), p, contract.CalendarPreferences{AllDayTime: "09:00", ReminderMinutes: 15}); err != nil {
		t.Fatal(err)
	}
	installation, token := "5298adab-2596-4097-a629-689c54b62815", "ExpoPushToken[synthetic_device_only]"
	if err := s.Device(t.Context(), p, installation, token); err != nil {
		t.Fatal(err)
	}
	users := identity.New(app)
	group, err := users.CreateGroup(t.Context(), p.User.Id, "Second group", "second-group")
	if err != nil {
		t.Fatal(err)
	}
	other, err := users.Resolve(t.Context(), p.User.Id, p.User.Email, group.ID)
	if err != nil {
		t.Fatal(err)
	}
	if err = s.Device(t.Context(), other, installation, token); err != nil {
		t.Fatal(err)
	}
	start := time.Now().UTC().Add(5 * time.Minute)
	duration := 30
	in := contract.EventInput{Date: start.Format(time.DateOnly), EndDate: start.Format(time.DateOnly), Time: start.Format("15:04"), Timezone: "UTC", DurationMinutes: &duration, Title: "Private", Kind: "School", Participant: "both"}
	if _, err = family.NewPostgres(app).SaveEvent(identity.WithPrincipal(t.Context(), p), p.Group.ID, p.User.Id, "group-one-reminder", in); err != nil {
		t.Fatal(err)
	}
	sender := &unknownPush{}
	worker := New(testdb.Worker(t, admin), s.vault, Google{}, sender)
	if err = worker.Dispatch(t.Context(), databaseNow(t, admin)); err != nil {
		t.Fatal(err)
	}
	if sender.calls != 1 {
		t.Fatal("changing active group silently removed the first group's reminder")
	}
	foreign, err := users.Resolve(t.Context(), "another-phone-account", "foreign@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	if err = s.Device(t.Context(), foreign, installation, "ExpoPushToken[different_synthetic_token]"); err != ErrConflict {
		t.Fatal("foreign account took over a known installation without its token", err)
	}
	if err = s.Device(t.Context(), foreign, installation, token); err != nil {
		t.Fatal(err)
	}
	var active int
	if err = admin.QueryRow(t.Context(), `SELECT count(*) FROM calendar_link.devices WHERE active`).Scan(&active); err != nil || active != 1 {
		t.Fatal("phone remained registered to multiple accounts", err)
	}
}
