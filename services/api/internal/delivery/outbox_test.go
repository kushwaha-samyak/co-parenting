//go:build integration

package delivery

import (
	"context"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"testing"
)

func TestCommittedMessagesEmitOneEventAndRollbackLeavesNoEvent(t *testing.T) {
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
	app := testdb.App(t, admin)
	alice, err := identity.New(app).Resolve(t.Context(), "outbox-alice", "alice@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	ctx := identity.WithPrincipal(t.Context(), alice)
	store := family.NewPostgres(app)
	input := message.Draft{Subject: "hello", Body: "please pack the hat", Confirmed: true}
	saved, err := store.Send(ctx, alice.Group.ID, alice.User.Id, "one", input)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = store.Send(ctx, alice.Group.ID, alice.User.Id, "one", input); err != nil {
		t.Fatal(err)
	}
	var count int
	err = admin.QueryRow(ctx, `SELECT count(*) FROM reliability.outbox WHERE group_id=$1::uuid AND event_type='message.sent' AND entity_id=$2`, alice.Group.ID, saved.ID).Scan(&count)
	if err != nil || count != 1 {
		t.Fatalf("outbox events=%d err=%v", count, err)
	}
	tx, err := app.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	_, err = tx.Exec(ctx, `INSERT INTO communication.messages(family_id,id,command_key,payload_hash,sender,subject,body,check_result,previous_hash,hash,sent_at,position) VALUES($1,'rolled-back','rollback','hash',$2,'hello','body','{}','','hash','2026-12-11T00:00:00Z',99)`, alice.Group.ID, alice.User.Id)
	if err != nil {
		t.Fatal(err)
	}
	if err = tx.Rollback(context.Background()); err != nil {
		t.Fatal(err)
	}
	if err = admin.QueryRow(ctx, `SELECT count(*) FROM reliability.outbox WHERE entity_id='rolled-back'`).Scan(&count); err != nil || count != 0 {
		t.Fatalf("uncommitted event escaped: %d %v", count, err)
	}
	var denied bool
	err = admin.QueryRow(ctx, `SELECT NOT has_table_privilege('co_parenting_app','reliability.outbox','INSERT') AND NOT has_table_privilege('co_parenting_app','reliability.outbox','UPDATE') AND NOT has_table_privilege('co_parenting_app','activity.events','INSERT') AND NOT has_table_privilege('co_parenting_worker','communication.messages','SELECT') AND NOT has_schema_privilege('co_parenting_worker','reliability','CREATE')`).Scan(&denied)
	if err != nil || !denied {
		t.Fatalf("worker/runtime privileges too broad: %v", err)
	}
}

func TestReviewedAndAppliedDocumentsEmitDistinctReplaySafeEvents(t *testing.T) {
	admin, _, app, alice, _ := fixture(t)
	ctx := identity.WithPrincipal(t.Context(), alice)
	store := family.NewPostgres(app)
	input := contract.DocumentInput{Kind: contract.Plan, Title: "Synthetic reviewed plan", SignedDate: "2026-12-01", SourceText: "Week about", Confirmed: true, Rules: contract.CareRules{AnchorDate: "2026-12-07", AnchorParent: contract.Alex, Timezone: "Australia/Melbourne", HandoverTime: "15:15", HandoverLocation: "School", NoticeHours: 48, CallDays: []int{0}, CallTime: "18:00", TravelNoticeDays: 14, InformationNoticeDays: 7, Overrides: []contract.CareOverride{}}}
	saved, err := store.SaveDocument(ctx, alice.Group.ID, alice.User.Id, "review", input)
	if err != nil {
		t.Fatal(err)
	}
	input.Apply = true
	input.ExpectedRevision = saved.Revision
	combined, combinedErr := store.SaveDocument(ctx, alice.Group.ID, alice.User.Id, "combined", input)
	if combinedErr != nil {
		t.Fatal(combinedErr)
	}
	var combinedCount int
	if err = admin.QueryRow(ctx, `SELECT count(*) FROM reliability.outbox WHERE group_id=$1::uuid AND event_type='document.applied' AND entity_id=$2`, alice.Group.ID, combined.Document.ID).Scan(&combinedCount); err != nil || combinedCount != 1 {
		t.Fatalf("combined apply missing: %d %v", combinedCount, err)
	}
	apply := contract.ApplyDocumentInput{Confirmed: true, ExpectedRevision: combined.Revision}
	for range 2 {
		if _, err = store.ApplyDocument(ctx, alice.Group.ID, alice.User.Id, "apply", saved.Document.ID, apply); err != nil {
			t.Fatal(err)
		}
	}
	var reviewed, applied int
	if err = admin.QueryRow(ctx, `SELECT count(*) FILTER(WHERE event_type='document.reviewed'),count(*) FILTER(WHERE event_type='document.applied') FROM reliability.outbox WHERE group_id=$1::uuid AND entity_id=$2`, alice.Group.ID, saved.Document.ID).Scan(&reviewed, &applied); err != nil || reviewed != 1 || applied != 1 {
		t.Fatalf("review=%d apply=%d %v", reviewed, applied, err)
	}
}
