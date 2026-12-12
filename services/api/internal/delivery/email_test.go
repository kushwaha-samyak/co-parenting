//go:build integration

package delivery

import (
	"context"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	mail "github.com/kushwaha-samyak/co-parenting/services/api/internal/email"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"testing"
)

type captureEmail struct {
	messages []mail.Message
	receipt  mail.Receipt
}

func (c *captureEmail) Send(_ context.Context, m mail.Message) mail.Receipt {
	c.messages = append(c.messages, m)
	return c.receipt
}
func TestInvitationEmailCommitsOnceAndRevocationCancelsQueuedDisclosure(t *testing.T) {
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
	users := identity.New(testdb.App(t, admin))
	a, err := users.Resolve(t.Context(), "email-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	to := "new@example.test"
	send := true
	in := contract.InvitationInput{Email: &to, SendEmail: &send}
	first, err := users.InviteParent(t.Context(), a.User.Id, a.Group.ID, in, "email-once")
	if err != nil {
		t.Fatal(err)
	}
	again, err := users.InviteParent(t.Context(), a.User.Id, a.Group.ID, in, "email-once")
	if err != nil || again.ID != first.ID {
		t.Fatal("command not replayed", err)
	}
	send = false
	if _, err = users.InviteParent(t.Context(), a.User.Id, a.Group.ID, in, "email-once"); err != identity.ErrConflict {
		t.Fatalf("changed email intent replayed: %v", err)
	}
	send = true
	second, err := users.InviteParent(t.Context(), a.User.Id, a.Group.ID, in, "cancel-before-send")
	if err != nil {
		t.Fatal(err)
	}
	if err = users.RevokeInvitation(t.Context(), a.User.Id, second.ID); err != nil {
		t.Fatal(err)
	}
	worker := New(testdb.Worker(t, admin))
	sender := &captureEmail{receipt: mail.Receipt{State: mail.Accepted, ID: "accepted-id"}}
	if err = worker.SendInvitationEmails(t.Context(), "resend", sender); err != nil {
		t.Fatal(err)
	}
	if err = worker.SendInvitationEmails(t.Context(), "ses", sender); err != nil {
		t.Fatal(err)
	}
	if len(sender.messages) != 1 || sender.messages[0].To != to || sender.messages[0].Key != "invitation/"+first.ID+"/v1" {
		t.Fatalf("sent=%+v", sender.messages)
	}
	var state, provider string
	if err = admin.QueryRow(t.Context(), `SELECT state,provider FROM reliability.invitation_emails WHERE invitation_id=$1`, first.ID).Scan(&state, &provider); err != nil || state != "accepted" || provider != "resend" {
		t.Fatalf("receipt=%s %s %v", state, provider, err)
	}
	if err = admin.QueryRow(t.Context(), `SELECT state FROM reliability.invitation_emails WHERE invitation_id=$1`, second.ID).Scan(&state); err != nil || state != "cancelled" {
		t.Fatalf("revoked job=%s %v", state, err)
	}
}

func TestUnknownEmailIsNotResentAndInterruptedSendRequiresReconciliation(t *testing.T) {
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
	users := identity.New(testdb.App(t, admin))
	a, err := users.Resolve(t.Context(), "unknown-a", "a@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	to := "recipient@example.test"
	send := true
	in := contract.InvitationInput{Email: &to, SendEmail: &send}
	first, err := users.InviteParent(t.Context(), a.User.Id, a.Group.ID, in, "unknown")
	if err != nil {
		t.Fatal(err)
	}
	worker := New(testdb.Worker(t, admin))
	sender := &captureEmail{receipt: mail.Receipt{State: mail.Unknown, Code: "provider_unknown"}}
	if err = worker.SendInvitationEmails(t.Context(), "ses", sender); err != nil {
		t.Fatal(err)
	}
	if err = worker.SendInvitationEmails(t.Context(), "resend", sender); err != nil {
		t.Fatal(err)
	}
	if len(sender.messages) != 1 {
		t.Fatal("ambiguous send duplicated")
	}
	var state, provider string
	if err = admin.QueryRow(t.Context(), `SELECT state,provider FROM reliability.invitation_emails WHERE invitation_id=$1`, first.ID).Scan(&state, &provider); err != nil || state != "unknown" || provider != "ses" {
		t.Fatalf("unknown=%s %s %v", state, provider, err)
	}
	interrupted, err := users.InviteParent(t.Context(), a.User.Id, a.Group.ID, in, "interrupted")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = admin.Exec(t.Context(), `UPDATE reliability.invitation_emails SET state='sending',provider='resend',started_at=now()-interval '3 minutes' WHERE invitation_id=$1`, interrupted.ID); err != nil {
		t.Fatal(err)
	}
	if err = worker.SendInvitationEmails(t.Context(), "resend", sender); err != nil {
		t.Fatal(err)
	}
	if len(sender.messages) != 1 {
		t.Fatal("interrupted job blindly resent")
	}
	if err = admin.QueryRow(t.Context(), `SELECT state FROM reliability.invitation_emails WHERE invitation_id=$1`, interrupted.ID).Scan(&state); err != nil || state != "unknown" {
		t.Fatalf("interrupted=%s %v", state, err)
	}
}
