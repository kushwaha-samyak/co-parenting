//go:build integration

package delivery

import (
	"context"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"sync"
	"testing"
)

func fixture(t *testing.T) (*pgxpool.Pool, *pgxpool.Pool, *pgxpool.Pool, identity.Principal, identity.Principal) {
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
		_, err := c.Exec(ctx, "SET ROLE co_parenting_worker")
		return err
	}
	worker, err := pgxpool.NewWithConfig(t.Context(), cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(worker.Close)
	app := testdb.App(t, admin)
	users := identity.New(app)
	alice, err := users.Resolve(t.Context(), "alice", "alice@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	bob, err := users.Resolve(t.Context(), "bob", "bob@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	return admin, worker, app, alice, bob
}
func TestClaimsAreExclusiveAndDeliverySurvivesRetryAndRestart(t *testing.T) {
	admin, worker, app, alice, bob := fixture(t)
	store := New(worker)
	var wg sync.WaitGroup
	got := make(chan Item, 2)
	errs := make(chan error, 2)
	for range 2 {
		wg.Go(func() {
			items, err := store.Claim(t.Context(), 1)
			errs <- err
			if len(items) == 1 {
				got <- items[0]
			}
		})
	}
	wg.Wait()
	close(got)
	close(errs)
	for err := range errs {
		if err != nil {
			t.Fatal(err)
		}
	}
	items := []Item{}
	for item := range got {
		items = append(items, item)
	}
	if len(items) != 2 || items[0].EventID == items[1].EventID {
		t.Fatal("parallel dispatchers claimed the same event")
	}
	item := items[0]
	if item.GroupID != alice.Group.ID {
		item = items[1]
	}
	if err := store.Confirm(t.Context(), item.Work); err == nil {
		t.Fatal("confirmed an event before its durable effect")
	}
	for range 2 {
		active, err := store.Deliver(t.Context(), item.Work)
		if err != nil || !active {
			t.Fatalf("deliver=%v %v", active, err)
		}
	}
	if err := store.Fail(t.Context(), item.Work, "workflow_failed"); err != nil {
		t.Fatal(err)
	}
	if items, err := store.Claim(t.Context(), 10); err != nil || len(items) != 0 {
		t.Fatalf("retry backoff ignored: %v %v", items, err)
	}
	if _, err := admin.Exec(t.Context(), `UPDATE reliability.outbox SET available_at=now()-interval '1 second' WHERE id=$1::bigint`, item.EventID); err != nil {
		t.Fatal(err)
	}
	retry, err := New(worker).Claim(t.Context(), 1)
	if err != nil || len(retry) != 1 || retry[0].Attempt != 2 {
		t.Fatalf("retry=%v %v", retry, err)
	}
	active, err := store.Deliver(t.Context(), item.Work)
	if err != nil || active {
		t.Fatal("superseded attempt was allowed to run")
	}
	if active, err = New(worker).Deliver(t.Context(), retry[0].Work); err != nil || !active {
		t.Fatal(err)
	}
	for range 2 {
		if err = New(worker).Confirm(t.Context(), retry[0].Work); err != nil {
			t.Fatal(err)
		}
	}
	var count int
	if err = admin.QueryRow(t.Context(), `SELECT count(*) FROM activity.events WHERE event_id=$1::bigint`, item.EventID).Scan(&count); err != nil || count != 1 {
		t.Fatalf("duplicate effects=%d %v", count, err)
	}
	page, err := New(app).List(t.Context(), alice, "")
	if err != nil || len(page.Items) != 1 || page.Items[0].ID != item.EventID {
		t.Fatalf("activity=%+v %v", page, err)
	}
	foreign, err := New(app).List(t.Context(), bob, "")
	if err != nil || len(foreign.Items) != 0 {
		t.Fatal("activity crossed workspace boundary")
	}
	bob.Group = alice.Group
	if _, err = New(app).List(t.Context(), bob, ""); err != identity.ErrNotFound {
		t.Fatalf("forged group allowed: %v", err)
	}
	if _, err = New(app).List(t.Context(), alice, "invalid"); err != identity.ErrInvalid {
		t.Fatal("invalid cursor accepted")
	}
}
func TestExhaustedWorkStaysRecoverableAndCannotRewriteEventIdentity(t *testing.T) {
	admin, worker, _, _, _ := fixture(t)
	store := New(worker)
	items, err := store.Claim(t.Context(), 1)
	if err != nil || len(items) != 1 {
		t.Fatal(err)
	}
	item := items[0]
	if _, err = admin.Exec(t.Context(), `UPDATE reliability.outbox SET max_attempts=1 WHERE id=$1::bigint`, item.EventID); err != nil {
		t.Fatal(err)
	}
	if err = store.Fail(t.Context(), item.Work, "workflow_failed"); err != nil {
		t.Fatal(err)
	}
	var state string
	if err = admin.QueryRow(t.Context(), `SELECT state FROM reliability.outbox WHERE id=$1::bigint`, item.EventID).Scan(&state); err != nil || state != "failed" {
		t.Fatal("exhausted work disappeared")
	}
	stats, statsErr := store.Stats(t.Context())
	if statsErr != nil || stats.Failed != 1 {
		t.Fatalf("failed backlog invisible: %+v %v", stats, statsErr)
	}
	if err = store.Redrive(t.Context(), item.EventID); err != nil {
		t.Fatal(err)
	}
	retry, err := store.Claim(t.Context(), 1)
	if err != nil || len(retry) != 1 || retry[0].EventID != item.EventID || retry[0].Attempt != 2 {
		t.Fatalf("redrive lost identity: %v %v", retry, err)
	}
	if _, err = worker.Exec(t.Context(), `UPDATE reliability.outbox SET actor_id='bob' WHERE id=$1::bigint`, item.EventID); err == nil {
		t.Fatal("worker can forge event actor")
	}
	if _, err = worker.Exec(t.Context(), `DELETE FROM activity.events`); err == nil {
		t.Fatal("worker can erase delivery history")
	}
}

type unavailablePublisher struct{}

func (unavailablePublisher) Publish(context.Context, Work, string) error { return identity.ErrConflict }

func TestPublishFailureAndExpiredLeaseRemainRecoverable(t *testing.T) {
	admin, worker, _, _, _ := fixture(t)
	store := New(worker)
	if sent, err := store.Dispatch(t.Context(), unavailablePublisher{}); err == nil || sent != 0 {
		t.Fatal("publish failure was acknowledged")
	}
	var pending int
	if err := admin.QueryRow(t.Context(), `SELECT count(*) FROM reliability.outbox WHERE state='pending' AND last_error='publish_failed'`).Scan(&pending); err != nil || pending != 2 {
		t.Fatalf("lost failed publishes: %d %v", pending, err)
	}
	if _, err := admin.Exec(t.Context(), `UPDATE reliability.outbox SET available_at=now()-interval '1 second'`); err != nil {
		t.Fatal(err)
	}
	claimed, err := store.Claim(t.Context(), 1)
	if err != nil || len(claimed) != 1 {
		t.Fatal(err)
	}
	if _, err = admin.Exec(t.Context(), `UPDATE reliability.outbox SET available_at=now()-interval '1 second',lease_until=now()-interval '1 second' WHERE id=$1::bigint`, claimed[0].EventID); err != nil {
		t.Fatal(err)
	}
	recovered, err := New(worker).Claim(t.Context(), 20)
	found := false
	for _, item := range recovered {
		if item.EventID == claimed[0].EventID && item.Attempt == claimed[0].Attempt+1 {
			found = true
		}
	}
	if err != nil || !found {
		t.Fatal("expired lease did not recover with monotonic attempt")
	}
}

func TestPrivateUploadActivityIsVisibleOnlyToItsOwner(t *testing.T) {
	admin, worker, app, alice, bob := fixture(t)
	users := identity.New(app)
	invitation, err := users.Invite(t.Context(), alice.User.Id, alice.Group.ID, bob.User.Email, "private-activity")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = users.Accept(t.Context(), bob.User.Id, invitation.ID); err != nil {
		t.Fatal(err)
	}
	bob, err = users.Resolve(t.Context(), bob.User.Id, bob.User.Email, alice.Group.ID)
	if err != nil {
		t.Fatal(err)
	}
	var file string
	if err = admin.QueryRow(t.Context(), `INSERT INTO storage.files(id,group_id,owner_id,name,content_type,size,checksum,command_key) VALUES(gen_random_uuid(),$1::uuid,$2,'Private note.txt','text/plain',1,repeat('A',43)||'=','private-activity') RETURNING id::text`, alice.Group.ID, bob.User.Id).Scan(&file); err != nil {
		t.Fatal(err)
	}
	if _, err = admin.Exec(t.Context(), `UPDATE storage.files SET status='ready' WHERE id=$1::uuid`, file); err != nil {
		t.Fatal(err)
	}
	delivery := New(worker)
	jobs, err := delivery.Claim(t.Context(), 20)
	if err != nil {
		t.Fatal(err)
	}
	for _, job := range jobs {
		if _, err = delivery.Deliver(t.Context(), job.Work); err != nil {
			t.Fatal(err)
		}
		if err = delivery.Confirm(t.Context(), job.Work); err != nil {
			t.Fatal(err)
		}
	}
	reader := New(app)
	page, err := reader.List(t.Context(), alice, "")
	if err != nil {
		t.Fatal(err)
	}
	if len(page.Items) == 0 {
		t.Fatal("ordinary membership activity disappeared")
	}
	for _, event := range page.Items {
		if event.EntityID == file {
			t.Fatal("workspace creator learned about another parent's private upload")
		}
	}
	page, err = reader.List(t.Context(), bob, "")
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, event := range page.Items {
		if event.EntityID == file {
			found = true
		}
	}
	if !found {
		t.Fatal("owner lost their private upload activity")
	}
}
