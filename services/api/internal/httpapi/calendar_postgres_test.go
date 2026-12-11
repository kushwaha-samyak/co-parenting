//go:build integration

package httpapi

import (
	"context"
	"encoding/json"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestPostgresCalendarHTTPUsesVerifiedWorkspaceAndActor(t *testing.T) {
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
	defer app.Close()
	users := identity.New(app)
	owner, err := users.Resolve(t.Context(), "calendar-http-owner", "http-owner@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	other, err := users.Resolve(t.Context(), "calendar-http-foreign", "http-foreign@example.invalid", "")
	if err != nil {
		t.Fatal(err)
	}
	router, err := NewRouter(family.NewPostgres(app))
	if err != nil {
		t.Fatal(err)
	}
	call := func(p identity.Principal, method, path, body string) *httptest.ResponseRecorder {
		request := httptest.NewRequest(method, path, strings.NewReader(body))
		request = request.WithContext(identity.WithPrincipal(request.Context(), p))
		request.Header.Set("X-Local-Parent", "jordan")
		request.Header.Set("X-Local-Family", other.Group.ID)
		request.Header.Set("X-Group-ID", other.Group.ID)
		request.Header.Set("Content-Type", "application/json")
		request.Header.Set("Idempotency-Key", "http-calendar-command")
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)
		return response
	}
	date := time.Now().UTC().AddDate(0, 0, 7).Format(time.DateOnly)
	input := contract.EventInput{Kind: "School", Title: "HTTP SQL concert", Date: date, EndDate: date, Timezone: "Australia/Melbourne", Participant: "child"}
	raw, _ := json.Marshal(input)
	saved := call(owner, "POST", "/api/v1/events", string(raw))
	if saved.Code != 201 {
		t.Fatal(saved.Code, saved.Body.String())
	}
	var event contract.CalendarEvent
	if err := json.Unmarshal(saved.Body.Bytes(), &event); err != nil || event.CreatedBy != owner.User.Id {
		t.Fatal("submitted actor replaced verified subject", err)
	}
	own := call(owner, "GET", "/api/v1/events?month="+date[:7], "")
	if own.Code != 200 || !strings.Contains(own.Body.String(), event.ID) {
		t.Fatal(own.Code, own.Body.String())
	}
	foreign := call(other, "GET", "/api/v1/events?month="+date[:7], "")
	if foreign.Code != 200 || foreign.Body.String() != "[]" {
		t.Fatal("foreign calendar disclosure", foreign.Code, foreign.Body.String())
	}
	review := call(owner, "POST", "/api/v1/swap-checks", `{"date":"`+date+`","reason":"Concert","confirmed":false,"checkedDocumentId":""}`)
	if review.Code != 409 {
		t.Fatal("private workspace invented other parent", review.Code, review.Body.String())
	}
	var f, actor string
	if err := admin.QueryRow(t.Context(), `SELECT family_id,actor FROM calendar.events WHERE id=$1`, event.ID).Scan(&f, &actor); err != nil || f != owner.Group.ID || actor != owner.User.Id {
		t.Fatal("stored workspace/subject mismatch", f, actor, err)
	}
}
