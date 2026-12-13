// Command reviewer-access validates an explicitly approved development role change.
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/authority"
)

func run() error {
	var in authority.BindingChange
	var action string
	flag.StringVar(&in.Subject, "subject", "", "Exact existing verified identity subject; never an email or GitHub name")
	flag.StringVar(&in.Role, "role", "", "reviewer or approver")
	flag.StringVar(&action, "action", "", "appoint or revoke; no default")
	flag.StringVar(&in.AppointmentReference, "qualification-reference", "", "Opaque reference to authorised identity, training, strong-auth and evidence-channel checks")
	flag.StringVar(&in.OperatorReference, "approval-reference", "", "Opaque named approval reference")
	flag.IntVar(&in.ExpectedRevision, "expected-revision", -1, "Current binding revision, or zero for first appointment")
	flag.BoolVar(&in.Apply, "apply", false, "Apply the named approved change; defaults to dry run")
	flag.Parse()
	if action != "appoint" && action != "revoke" {
		return authority.ErrInvalid
	}
	in.Active = action == "appoint"
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	conn, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer conn.Close(context.Background())
	var database, role string
	if err := conn.QueryRow(ctx, `SELECT current_database(),current_user`).Scan(&database, &role); err != nil {
		return err
	}
	if database != "co_parenting" || role != "co_parenting_migrator" {
		return authority.ErrDenied
	}
	if err := authority.ChangeBinding(ctx, conn, in); err != nil {
		return err
	}
	if in.Apply {
		fmt.Println("Approved development binding change applied; audit recorded.")
	} else {
		fmt.Println("Dry run passed. No binding changed.")
	}
	return nil
}
func main() {
	if run() != nil {
		fmt.Fprintln(os.Stderr, "Reviewer binding change refused or unavailable; verify target, approval and current revision.")
		os.Exit(1)
	}
}
