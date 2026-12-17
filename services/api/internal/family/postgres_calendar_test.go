//go:build integration

package family

import (
	"context"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"reflect"
	"sync"
	"testing"
	"time"
)

func calendarSQLFixture(t *testing.T) (*pgxpool.Pool, *pgxpool.Pool, *Postgres, identity.Principal, identity.Principal, identity.Principal) {
	t.Helper()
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
	cfg := admin.Config()
	cfg.AfterConnect = func(ctx context.Context, c *pgx.Conn) error {
		_, err := c.Exec(ctx, "SET ROLE co_parenting_app")
		return err
	}
	app, err := pgxpool.NewWithConfig(t.Context(), cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(app.Close)
	users := identity.New(app)
	owner, err := users.Resolve(t.Context(), "calendar-owner", "owner@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	partner, err := users.Resolve(t.Context(), "calendar-partner", "partner@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	foreign, err := users.Resolve(t.Context(), "calendar-foreign", "foreign@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	invite, err := users.Invite(t.Context(), owner.User.Id, owner.Group.ID, partner.User.Email, "invite")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), partner.User.Id, invite.ID); err != nil {
		t.Fatal(err)
	}
	partner, err = users.Resolve(t.Context(), partner.User.Id, partner.User.Email, owner.Group.ID)
	if err != nil {
		t.Fatal(err)
	}
	return admin, app, NewPostgres(app), owner, partner, foreign
}
func TestPostgresCalendarCommitsRealSubjectsAndReopensExactlyOnce(t *testing.T) {
	admin, app, store, owner, partner, foreign := calendarSQLFixture(t)
	ctx := identity.WithPrincipal(t.Context(), owner)
	other := identity.WithPrincipal(t.Context(), partner)
	f := owner.Group.ID
	plan := documentInput()
	plan.Apply = true
	saved, err := store.SaveDocument(ctx, f, owner.User.Id, "plan", plan)
	if err != nil {
		t.Fatal(err)
	}
	date := time.Now().UTC().AddDate(0, 0, 7).Format(time.DateOnly)
	month := date[:7]
	before, err := store.ReadCareMonth(ctx, f, month)
	if err != nil {
		t.Fatal(err)
	}
	eventInput := contract.EventInput{Kind: "School", Title: "SQL concert", Date: date, EndDate: date, Timezone: "Australia/Melbourne", Participant: "child", CheckedDocumentID: saved.Document.ID}
	event, err := store.SaveEvent(ctx, f, owner.User.Id, "event", eventInput)
	if err != nil {
		t.Fatal(err)
	}
	if event.CreatedBy != owner.User.Id {
		t.Fatal("lost verified event actor")
	}
	if _, err := store.SaveEvent(ctx, f, "alex", "spoof", eventInput); !errors.Is(err, identity.ErrNotFound) {
		t.Fatal("trusted submitted actor", err)
	}
	requested, err := store.RequestSwap(ctx, f, owner.User.Id, "request", contract.SwapInput{Date: date, Reason: "Could we change care for the concert?", CheckedDocumentID: saved.Document.ID})
	if err != nil {
		t.Fatal(err)
	}
	if requested.Recipient != partner.User.Id || requested.Requester != owner.User.Id {
		t.Fatal(requested)
	}
	pending, err := store.ReadCareMonth(other, f, month)
	if err != nil || !reflect.DeepEqual(before, pending) {
		t.Fatal("pending request changed care", err)
	}
	decision := contract.SwapDecisionInput{Decision: "agreed", ExpectedVersion: 1}
	if _, err := store.DecideSwap(ctx, f, owner.User.Id, "self", requested.ID, decision); !errors.Is(err, ErrSwapRecipient) {
		t.Fatal(err)
	}
	if _, err := store.ReadEvents(identity.WithPrincipal(t.Context(), foreign), f, month); !errors.Is(err, identity.ErrNotFound) {
		t.Fatal("foreign workspace read", err)
	}
	var wg sync.WaitGroup
	results := make(chan contract.CareSwap, 4)
	failures := make(chan error, 4)
	for range 4 {
		wg.Go(func() {
			result, err := store.DecideSwap(other, f, partner.User.Id, "agree", requested.ID, decision)
			results <- result
			failures <- err
		})
	}
	wg.Wait()
	close(results)
	close(failures)
	for err := range failures {
		if err != nil {
			t.Fatal(err)
		}
	}
	var agreed contract.CareSwap
	for result := range results {
		if agreed.ID != "" && !reflect.DeepEqual(agreed, result) {
			t.Fatal("replay changed")
		}
		agreed = result
	}
	reopened := NewPostgres(app)
	events, err := reopened.ReadEvents(other, f, month)
	if err != nil || len(events) != 1 || !reflect.DeepEqual(events[0], event) {
		t.Fatalf("event roundtrip %v %+v %+v", err, events, event)
	}
	swaps, err := reopened.ReadSwaps(other, f, month)
	if err != nil || len(swaps) != 1 || !reflect.DeepEqual(swaps[0], agreed) {
		t.Fatalf("decision roundtrip %v %+v %+v", err, swaps, agreed)
	}
	records, err := reopened.ReadMessages(other, f)
	if err != nil || len(records) != 2 || records[0].Sender != owner.User.Id || records[1].Sender != partner.User.Id {
		t.Fatal("written identity/history", err, records)
	}
	care, err := reopened.ReadCareMonth(other, f, month)
	delta := 1
	if agreed.To == "jordan" {
		delta = -1
	}
	if err != nil || care.AlexNights != before.AlexNights+delta {
		t.Fatal("care transfer", err)
	}
	var counts [3]int
	err = admin.QueryRow(t.Context(), `SELECT (SELECT count(*) FROM calendar.events),(SELECT count(*) FROM calendar.swaps),(SELECT count(*) FROM calendar.commands)`).Scan(&counts[0], &counts[1], &counts[2])
	if err != nil || counts != [3]int{1, 1, 3} {
		t.Fatal("persisted SQL counts", counts, err)
	}
	for _, sql := range []string{`UPDATE calendar.events SET title='tampered'`, `DELETE FROM calendar.swaps`, `UPDATE calendar.commands SET result='{}'`, `UPDATE calendar.swaps SET requester='tampered'`, `CREATE TABLE calendar.intrusion(id int)`} {
		if _, err := app.Exec(t.Context(), sql); err == nil {
			t.Fatal("runtime role allowed", sql)
		}
	}
}

func TestPostgresCalendarFailureRollsBackEveryEffectAndCanRetry(t *testing.T) {
	for _, stage := range []string{"event", "request", "decision"} {
		t.Run(stage, func(t *testing.T) {
			admin, _, store, owner, partner, _ := calendarSQLFixture(t)
			f := owner.Group.ID
			ctx := identity.WithPrincipal(t.Context(), owner)
			other := identity.WithPrincipal(t.Context(), partner)
			plan := documentInput()
			plan.Apply = true
			doc, err := store.SaveDocument(ctx, f, owner.User.Id, "plan", plan)
			if err != nil {
				t.Fatal(err)
			}
			date := time.Now().UTC().AddDate(0, 0, 7).Format(time.DateOnly)
			month := date[:7]
			input := contract.SwapInput{Date: date, Reason: "Could we change care for the concert?", CheckedDocumentID: doc.Document.ID}
			var requested contract.CareSwap
			if stage == "decision" {
				requested, err = store.RequestSwap(ctx, f, owner.User.Id, "request", input)
				if err != nil {
					t.Fatal(err)
				}
			}
			before, _ := store.ReadCareMonth(ctx, f, month)
			messages, _ := store.ReadMessages(ctx, f)
			swaps, _ := store.ReadSwaps(ctx, f, month)
			if _, err := admin.Exec(t.Context(), `ALTER TABLE calendar.commands ADD CONSTRAINT simulate_commit_failure CHECK(command_key<>'failed-command')`); err != nil {
				t.Fatal(err)
			}
			run := func() error {
				switch stage {
				case "event":
					_, err = store.SaveEvent(ctx, f, owner.User.Id, "failed-command", contract.EventInput{Kind: "School", Title: "SQL event", Date: date, EndDate: date, Timezone: "Australia/Melbourne", Participant: "child"})
				case "request":
					_, err = store.RequestSwap(ctx, f, owner.User.Id, "failed-command", input)
				case "decision":
					_, err = store.DecideSwap(other, f, partner.User.Id, "failed-command", requested.ID, contract.SwapDecisionInput{Decision: "agreed", ExpectedVersion: 1})
				}
				return err
			}
			if err := run(); err == nil {
				t.Fatal("accepted injected SQL commit failure")
			}
			after, e := store.ReadCareMonth(ctx, f, month)
			if e != nil || !reflect.DeepEqual(before, after) {
				t.Fatal("failed SQL changed care", e)
			}
			written, e := store.ReadMessages(ctx, f)
			if e != nil || !reflect.DeepEqual(messages, written) {
				t.Fatal("failed SQL changed written history", e)
			}
			current, e := store.ReadSwaps(ctx, f, month)
			if e != nil || !reflect.DeepEqual(swaps, current) {
				t.Fatal("failed SQL changed request", e)
			}
			events, e := store.ReadEvents(ctx, f, month)
			if e != nil || len(events) != 0 {
				t.Fatal("failed SQL saved event", e)
			}
			if _, err := admin.Exec(t.Context(), `ALTER TABLE calendar.commands DROP CONSTRAINT simulate_commit_failure`); err != nil {
				t.Fatal(err)
			}
			if err := run(); err != nil {
				t.Fatal("same command could not recover", err)
			}
		})
	}
}

func TestPostgresSwapRecipientDoesNotTransferToReplacementMember(t *testing.T) {
	_, app, store, owner, partner, replacement := calendarSQLFixture(t)
	f := owner.Group.ID
	ctx := identity.WithPrincipal(t.Context(), owner)
	plan := documentInput()
	plan.Apply = true
	doc, err := store.SaveDocument(ctx, f, owner.User.Id, "plan", plan)
	if err != nil {
		t.Fatal(err)
	}
	date := time.Now().UTC().AddDate(0, 0, 7).Format(time.DateOnly)
	request, err := store.RequestSwap(ctx, f, owner.User.Id, "request", contract.SwapInput{Date: date, Reason: "Could we change care for the concert?", CheckedDocumentID: doc.Document.ID})
	if err != nil {
		t.Fatal(err)
	}
	users := identity.New(app)
	if err := users.Remove(t.Context(), owner.User.Id, f, partner.User.Id); err != nil {
		t.Fatal(err)
	}
	invitation, err := users.Invite(t.Context(), owner.User.Id, f, replacement.User.Email, "replacement")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := users.Accept(t.Context(), replacement.User.Id, invitation.ID); err != nil {
		t.Fatal(err)
	}
	replacement, err = users.Resolve(t.Context(), replacement.User.Id, replacement.User.Email, f)
	if err != nil {
		t.Fatal(err)
	}
	input := contract.SwapDecisionInput{Decision: "agreed", ExpectedVersion: 1}
	if _, err := store.DecideSwap(identity.WithPrincipal(t.Context(), partner), f, partner.User.Id, "revoked", request.ID, input); !errors.Is(err, identity.ErrNotFound) {
		t.Fatal("revoked participant allowed", err)
	}
	if _, err := store.DecideSwap(identity.WithPrincipal(t.Context(), replacement), f, replacement.User.Id, "replacement", request.ID, input); !errors.Is(err, ErrSwapRecipient) {
		t.Fatal("recipient identity transferred", err)
	}
}

func TestCalendarSQLRejectsInvalidTravelClockAndUnknownActor(t *testing.T) {
	admin, _, store, owner, _, _ := calendarSQLFixture(t)
	ctx := identity.WithPrincipal(t.Context(), owner)
	date := time.Now().UTC().AddDate(0, 0, 7).Format(time.DateOnly)
	event, err := store.SaveEvent(ctx, owner.Group.ID, owner.User.Id, "event", contract.EventInput{Kind: "School", Title: "Constrained concert", Date: date, EndDate: date, Timezone: "Australia/Melbourne", Participant: "child"})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := admin.Exec(t.Context(), `UPDATE calendar.events SET kind='Travel',travel_scope='within_state',destination='Sydney',local_time='16:00' WHERE id=$1`, event.ID); err == nil {
		t.Fatal("SQL accepted a timed travel event")
	}
	if _, err := admin.Exec(t.Context(), `UPDATE calendar.events SET actor='unknown-verified-subject' WHERE id=$1`, event.ID); err == nil {
		t.Fatal("SQL accepted an unknown subject")
	}
	records, err := store.ReadEvents(ctx, owner.Group.ID, date[:7])
	if err != nil || len(records) != 1 || !reflect.DeepEqual(records[0], event) {
		t.Fatal("rejected SQL changed event", err)
	}
}

func TestPostgresTravelDetailsReopenExactlyAndAreConstrained(t *testing.T) {
	admin, app, store, owner, partner, _ := calendarSQLFixture(t)
	ctx := identity.WithPrincipal(t.Context(), owner)
	date := time.Now().UTC().AddDate(0, 0, 7).Format(time.DateOnly)
	steps := []contract.TravelChecklistItem{contract.TravelDatesShared, contract.TravelPassportValid}
	stops := []contract.TripStop{{Country: "Singapore", City: "Singapore", ArriveOn: date, LeaveOn: date, Transport: "flight", TransportDetails: "XX 123"}, {Country: "Indonesia", Region: "Bali", Stay: "Synthetic hotel"}}
	input := contract.EventInput{Kind: "Travel", Title: "Synthetic trip", Date: date, EndDate: date, Timezone: "Australia/Melbourne", Participant: "child", Destination: "Bali, Indonesia", TravelScope: "overseas", Confirmed: true, TravelChecklist: &steps, Itinerary: &stops}
	trip, err := store.SaveEvent(ctx, owner.Group.ID, owner.User.Id, "trip", input)
	if err != nil {
		t.Fatal(err)
	}
	if replay, err := store.SaveEvent(ctx, owner.Group.ID, owner.User.Id, "trip", input); err != nil || !reflect.DeepEqual(replay, trip) {
		t.Fatalf("replay %v %+v", err, replay)
	}
	events, err := NewPostgres(app).ReadEvents(identity.WithPrincipal(t.Context(), partner), owner.Group.ID, date[:7])
	if err != nil || len(events) != 1 || !reflect.DeepEqual(events[0], trip) || !reflect.DeepEqual(*events[0].Details.TravelChecklist, steps) {
		t.Fatalf("reopened %v %+v", err, events)
	}
	for _, sql := range []string{
		`UPDATE calendar.events SET travel_checklist=ARRAY['approved_by_court']`,
		`UPDATE calendar.events SET travel_scope='interstate'`,
		`UPDATE calendar.events SET itinerary='[]'`,
		`UPDATE calendar.events SET itinerary='{"country":"Japan"}'`,
	} {
		if _, err := admin.Exec(t.Context(), sql); err == nil {
			t.Fatal("SQL accepted", sql)
		}
	}
}
