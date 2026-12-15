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

func TestInAppAcceptanceQueuesOneRecipientExportAndReminder(t *testing.T) {
	admin, app, p, s := fixture(t)
	users := identity.New(app)
	second, err := users.Resolve(t.Context(), "app-event-second", "app-second@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), p.User.Id, p.Group.ID, second.User.Email, "app-parent-invite")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), second.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	second, err = users.Resolve(t.Context(), second.User.Id, second.User.Email, p.Group.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, parent := range []identity.Principal{p, second} {
		if _, err = s.Preferences(t.Context(), parent, contract.CalendarPreferences{AllDayTime: "09:00", ReminderMinutes: 15}); err != nil {
			t.Fatal(err)
		}
		if _, err = admin.Exec(t.Context(), `UPDATE calendar_link.connections SET state='connected',token='cipher'::bytea WHERE user_id=$1 AND group_id=$2`, parent.User.Id, p.Group.ID); err != nil {
			t.Fatal(err)
		}
	}
	if err = s.Device(t.Context(), second, "d2f46051-eebc-4a51-8da8-39b4bc7e1950", "ExpoPushToken[synthetic_app_invite]"); err != nil {
		t.Fatal(err)
	}
	zone, _ := time.LoadLocation("Australia/Melbourne")
	start := databaseNow(t, admin).Add(24 * time.Hour).In(zone)
	yes := true
	mode := contract.EventInvitationModeApp
	duration := 45
	recipient := second.User.Id
	in := contract.EventInput{Kind: "Other", Title: "Synthetic app invitation", Date: start.Format(time.DateOnly), EndDate: start.Format(time.DateOnly), Time: start.Format("15:04"), Timezone: "Australia/Melbourne", DurationMinutes: &duration, Participant: "both", InviteParents: &yes, InvitationMode: &mode, InvitedParentId: &recipient}
	store := family.NewPostgres(app)
	event, err := store.SaveEvent(identity.WithPrincipal(t.Context(), p), p.Group.ID, p.User.Id, "app-event", in)
	if err != nil {
		t.Fatal(err)
	}
	count := func(kind string) int {
		var n int
		if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM calendar_link.jobs j JOIN calendar_link.connections c ON c.id=j.connection_id WHERE j.event_id=$1 AND c.user_id=$2 AND j.kind=$3`, event.ID, second.User.Id, kind).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if count("export") != 0 || count("push") != 0 || count("invite") != 1 {
		t.Fatal("recipient delivery escaped acceptance gate")
	}
	decision := contract.EventInvitationDecisionInput{Decision: "accept", Version: 1}
	if _, err = store.DecideEventInvitation(identity.WithPrincipal(t.Context(), p), p.Group.ID, p.User.Id, "self", event.ID, decision); err != family.ErrEventInvitationUnavailable {
		t.Fatal("creator self-accepted", err)
	}
	results := make(chan error, 2)
	for range 2 {
		go func() {
			_, err := store.DecideEventInvitation(identity.WithPrincipal(t.Context(), second), p.Group.ID, second.User.Id, "accept-once", event.ID, decision)
			results <- err
		}()
	}
	for range 2 {
		if err = <-results; err != nil {
			t.Fatal(err)
		}
	}
	if count("export") != 1 || count("push") != 1 {
		t.Fatal("acceptance did not enqueue exactly one recipient export and reminder")
	}
	got, err := store.ReadEventInvitations(identity.WithPrincipal(t.Context(), second), p.Group.ID, second.User.Id)
	if err != nil || len(got) != 1 || got[0].Invitation == nil || got[0].Invitation.State != "accepted" || got[0].Invitation.Version != 2 {
		t.Fatal("accepted state did not reopen", err)
	}
	worker := New(testdb.Worker(t, admin), s.vault, Google{}, nil)
	jobs, err := worker.claim(t.Context(), databaseNow(t, admin))
	if err != nil {
		t.Fatal(err)
	}
	for _, job := range jobs {
		projection, err := worker.load(t.Context(), job)
		if err != nil {
			t.Fatal(err)
		}
		if projection.Kind == "export" && projection.InviteEmail != "" {
			t.Fatal("app acceptance sent a second Google invitation")
		}
	}
	if err = users.Remove(t.Context(), p.User.Id, p.Group.ID, second.User.Id); err != nil {
		t.Fatal(err)
	}
	again, err := users.Invite(t.Context(), p.User.Id, p.Group.ID, second.User.Email, "reinvite")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), second.User.Id, again.ID); err != nil {
		t.Fatal(err)
	}
	second, err = users.Resolve(t.Context(), second.User.Id, second.User.Email, p.Group.ID)
	if err != nil {
		t.Fatal(err)
	}
	got, err = store.ReadEventInvitations(identity.WithPrincipal(t.Context(), second), p.Group.ID, second.User.Id)
	if err != nil || len(got) != 0 {
		t.Fatal("rejoined member revived a previous invitation", err)
	}
	if _, err = store.DecideEventInvitation(identity.WithPrincipal(t.Context(), second), p.Group.ID, second.User.Id, "accept-once", event.ID, decision); err != family.ErrEventInvitationUnavailable {
		t.Fatal("rejoined member replayed previous acceptance", err)
	}
}

func pendingAppInvitation(t *testing.T, recipientConnected bool) (*pgxpool.Pool, *pgxpool.Pool, identity.Principal, identity.Principal, *Service, contract.CalendarEvent) {
	t.Helper()
	admin, app, p, s := fixture(t)
	users := identity.New(app)
	second, err := users.Resolve(t.Context(), "pending-app-second", "pending-second@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	invitation, err := users.Invite(t.Context(), p.User.Id, p.Group.ID, second.User.Email, "pending-pair")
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
		if _, err = s.Preferences(t.Context(), parent, contract.CalendarPreferences{AllDayTime: "09:00", ReminderMinutes: 15}); err != nil {
			t.Fatal(err)
		}
	}
	if recipientConnected {
		if _, err = admin.Exec(t.Context(), `UPDATE calendar_link.connections SET state='connected',token='cipher'::bytea`); err != nil {
			t.Fatal(err)
		}
	}
	if err = s.Device(t.Context(), second, "a3bb2636-6000-4191-8779-5277aa533a17", "ExpoPushToken[synthetic_pending_app]"); err != nil {
		t.Fatal(err)
	}
	start := databaseNow(t, admin).Add(24 * time.Hour)
	duration := 30
	yes := true
	mode := contract.EventInvitationModeApp
	id := second.User.Id
	input := contract.EventInput{Kind: "Other", Title: "Synthetic pending invitation", Date: start.Format(time.DateOnly), EndDate: start.Format(time.DateOnly), Time: start.Format("15:04"), Timezone: "UTC", DurationMinutes: &duration, Participant: "both", InviteParents: &yes, InvitationMode: &mode, InvitedParentId: &id}
	event, err := family.NewPostgres(app).SaveEvent(identity.WithPrincipal(t.Context(), p), p.Group.ID, p.User.Id, "pending-app-event", input)
	if err != nil {
		t.Fatal(err)
	}
	return admin, app, p, second, s, event
}
func TestDeclinedAppInvitationNeverQueuesRecipientCalendarOrReminder(t *testing.T) {
	admin, app, p, second, _, event := pendingAppInvitation(t, true)
	store := family.NewPostgres(app)
	ctx := identity.WithPrincipal(t.Context(), second)
	declined, err := store.DecideEventInvitation(ctx, p.Group.ID, second.User.Id, "decline", event.ID, contract.EventInvitationDecisionInput{Decision: "decline", Version: 1})
	if err != nil || declined.Invitation.State != "declined" {
		t.Fatal("decline failed", err)
	}
	var effects int
	if err = admin.QueryRow(t.Context(), `SELECT count(*) FROM calendar_link.jobs j JOIN calendar_link.connections c ON c.id=j.connection_id WHERE j.event_id=$1 AND c.user_id=$2 AND j.kind IN ('export','push')`, event.ID, second.User.Id).Scan(&effects); err != nil || effects != 0 {
		t.Fatal("decline created delivery", err)
	}
	if _, err = store.DecideEventInvitation(ctx, p.Group.ID, second.User.Id, "later-accept", event.ID, contract.EventInvitationDecisionInput{Decision: "accept", Version: 1}); err != family.ErrEventInvitationChanged {
		t.Fatal("decline later accepted", err)
	}
}
func TestAcceptedAppInvitationSyncsAfterFirstCalendarConnection(t *testing.T) {
	admin, app, p, second, _, event := pendingAppInvitation(t, false)
	store := family.NewPostgres(app)
	if _, err := store.DecideEventInvitation(identity.WithPrincipal(t.Context(), second), p.Group.ID, second.User.Id, "accept-before-connect", event.ID, contract.EventInvitationDecisionInput{Decision: "accept", Version: 1}); err != nil {
		t.Fatal(err)
	}
	var exports int
	count := func() {
		if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM calendar_link.jobs j JOIN calendar_link.connections c ON c.id=j.connection_id WHERE j.event_id=$1 AND c.user_id=$2 AND j.kind='export'`, event.ID, second.User.Id).Scan(&exports); err != nil {
			t.Fatal(err)
		}
	}
	count()
	if exports != 0 {
		t.Fatal("unconnected account exported")
	}
	if _, err := admin.Exec(t.Context(), `UPDATE calendar_link.connections SET state='connected',token='cipher'::bytea WHERE user_id=$1 AND group_id=$2`, second.User.Id, p.Group.ID); err != nil {
		t.Fatal(err)
	}
	count()
	if exports != 1 {
		t.Fatal("explicitly accepted future invitation did not sync on connection")
	}
}

func TestAppInvitationNoticeUsesOptedInPhoneWithoutGoogleAndNeverReplaysUnknownSend(t *testing.T) {
	admin, _, _, recipient, service, event := pendingAppInvitation(t, false)
	// Timed reminders may be off while the phone remains opted in to invitations.
	if _, err := service.Preferences(t.Context(), recipient, contract.CalendarPreferences{AllDayTime: "09:00", ReminderMinutes: -1}); err != nil {
		t.Fatal(err)
	}
	sender := &unknownPush{}
	worker := New(testdb.Worker(t, admin), service.vault, Google{}, sender)
	for range 2 {
		if err := worker.Dispatch(t.Context(), databaseNow(t, admin)); err != nil {
			t.Fatal(err)
		}
	}
	var state, code string
	if err := admin.QueryRow(t.Context(), `SELECT state,last_code FROM calendar_link.jobs WHERE event_id=$1 AND kind='invite'`, event.ID).Scan(&state, &code); err != nil {
		t.Fatal(err)
	}
	if sender.calls != 1 || state != "attention" || code != "push_unknown" {
		t.Fatal("invitation notice missing or replayed", sender.calls, state, code)
	}
}
