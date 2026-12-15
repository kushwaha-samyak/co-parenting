package calendarlink

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"regexp"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"golang.org/x/oauth2"
)

type PushSender interface {
	Send(context.Context, string, string, string, string) error
}
type Service struct {
	pool   *pgxpool.Pool
	vault  *Vault
	google Google
	push   PushSender
}

func New(pool *pgxpool.Pool, vault *Vault, google Google, push PushSender) *Service {
	return &Service{pool: pool, vault: vault, google: google, push: push}
}
func (s *Service) Available() bool {
	return s != nil && s.vault != nil && s.google.OAuth.ClientID != "" && s.google.OAuth.RedirectURL != ""
}
func (s *Service) tx(ctx context.Context, run func(pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'`); err != nil {
			return err
		}
		return run(tx)
	})
}
func digest(value string) string { v := sha256.Sum256([]byte(value)); return hex.EncodeToString(v[:]) }
func (s *Service) connection(ctx context.Context, tx pgx.Tx, p identity.Principal) (string, error) {
	if err := identity.LockMembership(ctx, tx, p.User.Id, p.Group.ID); err != nil {
		return "", err
	}
	var id string
	err := tx.QueryRow(ctx, `INSERT INTO calendar_link.connections(user_id,group_id,membership_id)
 SELECT m.user_id,m.group_id,m.instance_id FROM identity.memberships m JOIN identity.groups g ON g.id=m.group_id AND g.kind<>'family_setup'
 WHERE m.user_id=$1 AND m.group_id=$2::uuid ON CONFLICT(user_id,group_id) DO UPDATE SET
 state=CASE WHEN calendar_link.connections.membership_id=EXCLUDED.membership_id THEN calendar_link.connections.state ELSE 'disconnected' END,
 token=CASE WHEN calendar_link.connections.membership_id=EXCLUDED.membership_id THEN calendar_link.connections.token ELSE NULL END,
 include_title=CASE WHEN calendar_link.connections.membership_id=EXCLUDED.membership_id THEN calendar_link.connections.include_title ELSE false END,
 reminder_minutes=CASE WHEN calendar_link.connections.membership_id=EXCLUDED.membership_id THEN calendar_link.connections.reminder_minutes ELSE -1 END,
 membership_id=EXCLUDED.membership_id RETURNING id::text`, p.User.Id, p.Group.ID).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", identity.ErrFamilyReview
	}
	return id, err
}
func (s *Service) Status(ctx context.Context, p identity.Principal) (out contract.CalendarConnection, err error) {
	out = contract.CalendarConnection{Available: s.Available(), State: "disconnected", Calendar: "Google primary calendar", Scope: CalendarScope, Preferences: contract.CalendarPreferences{ReminderMinutes: -1, AllDayTime: "09:00"}}
	err = s.tx(ctx, func(tx pgx.Tx) error {
		if err := identity.LockMembership(ctx, tx, p.User.Id, p.Group.ID); err != nil {
			return err
		}
		err := tx.QueryRow(ctx, `SELECT c.state,c.include_title,c.reminder_minutes,to_char(c.all_day_time,'HH24:MI'),coalesce(to_char(c.quiet_start,'HH24:MI'),''),coalesce(to_char(c.quiet_end,'HH24:MI'),''),(SELECT count(*) FROM calendar_link.jobs j WHERE j.connection_id=c.id AND j.kind IN ('push','invite') AND j.state IN ('attention','failed')) FROM calendar_link.connections c JOIN identity.memberships m ON m.user_id=c.user_id AND m.group_id=c.group_id AND m.instance_id=c.membership_id WHERE c.user_id=$1 AND c.group_id=$2`, p.User.Id, p.Group.ID).Scan(&out.State, &out.Preferences.IncludeTitle, &out.Preferences.ReminderMinutes, &out.Preferences.AllDayTime, &out.Preferences.QuietStart, &out.Preferences.QuietEnd, &out.ReminderAttention)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		return err
	})
	return
}
func clockValid(value string) bool {
	t, err := time.Parse("15:04", value)
	return err == nil && t.Format("15:04") == value
}
func (s *Service) Preferences(ctx context.Context, p identity.Principal, in contract.CalendarPreferences) (contract.CalendarConnection, error) {
	valid := false
	for _, n := range []int{-1, 0, 15, 30, 60, 1440} {
		if int(in.ReminderMinutes) == n {
			valid = true
		}
	}
	if !valid || !clockValid(in.AllDayTime) || ((in.QuietStart == "") != (in.QuietEnd == "")) || (in.QuietStart != "" && (!clockValid(in.QuietStart) || !clockValid(in.QuietEnd) || in.QuietStart == in.QuietEnd)) {
		return contract.CalendarConnection{}, ErrInvalid
	}
	err := s.tx(ctx, func(tx pgx.Tx) error {
		id, err := s.connection(ctx, tx, p)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `UPDATE calendar_link.connections SET include_title=$2,reminder_minutes=$3,all_day_time=$4::time,quiet_start=NULLIF($5,'')::time,quiet_end=NULLIF($6,'')::time,updated_at=clock_timestamp() WHERE id=$1`, id, in.IncludeTitle, in.ReminderMinutes, in.AllDayTime, in.QuietStart, in.QuietEnd)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `UPDATE calendar_link.jobs SET state='skipped',last_code='preferences_changed' WHERE connection_id=$1 AND kind='push' AND state IN ('pending','leased') AND $2<0`, id, in.ReminderMinutes)
		return err
	})
	if err != nil {
		return contract.CalendarConnection{}, err
	}
	return s.Status(ctx, p)
}
func (s *Service) Start(ctx context.Context, p identity.Principal) (out contract.CalendarAuthorization, err error) {
	if !s.Available() {
		return out, ErrUnavailable
	}
	state, verifier := oauth2.GenerateVerifier(), oauth2.GenerateVerifier()
	err = s.tx(ctx, func(tx pgx.Tx) error {
		id, err := s.connection(ctx, tx, p)
		if err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `UPDATE calendar_link.jobs SET state='skipped',last_code='account_changed' WHERE connection_id=$1 AND kind='export' AND state IN ('pending','leased')`, id); err != nil {
			return err
		}
		encrypted, err := s.vault.Seal(id+":oauth", []byte(verifier))
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `UPDATE calendar_link.connections SET state='authorizing',oauth_hash=$2,oauth_verifier=$3,oauth_until=clock_timestamp()+interval '10 minutes',oauth_claimed=false,completion_hash='' WHERE id=$1`, id, digest(state), encrypted)
		return err
	})
	if err != nil {
		return out, err
	}
	out.State = state
	out.Url = s.google.OAuth.AuthCodeURL(state, oauth2.AccessTypeOffline, oauth2.SetAuthURLParam("prompt", "consent select_account"), oauth2.S256ChallengeOption(verifier))
	return
}
func (s *Service) Complete(ctx context.Context, p identity.Principal, in contract.CalendarAuthorizationComplete) (contract.CalendarConnection, error) {
	if !s.Available() {
		return contract.CalendarConnection{}, ErrUnavailable
	}
	if len(in.State) < 32 || len(in.State) > 128 || len(in.Code) < 1 || len(in.Code) > 4096 {
		return contract.CalendarConnection{}, ErrInvalid
	}
	var id string
	var verifier []byte
	replayed := false
	err := s.tx(ctx, func(tx pgx.Tx) error {
		if err := identity.LockMembership(ctx, tx, p.User.Id, p.Group.ID); err != nil {
			return err
		}
		var claimed bool
		var state, completed string
		err := tx.QueryRow(ctx, `SELECT c.id::text,c.oauth_verifier,c.oauth_claimed,c.state,c.completion_hash FROM calendar_link.connections c JOIN identity.memberships m ON m.user_id=c.user_id AND m.group_id=c.group_id AND m.instance_id=c.membership_id WHERE c.user_id=$1 AND c.group_id=$2 AND c.oauth_hash=$3 AND c.oauth_until>clock_timestamp() FOR UPDATE OF c`, p.User.Id, p.Group.ID, digest(in.State)).Scan(&id, &verifier, &claimed, &state, &completed)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrConflict
		}
		if err != nil {
			return err
		}
		if state == "connected" && completed == digest(in.State+in.Code) {
			replayed = true
			return nil
		}
		if state != "authorizing" || claimed {
			return ErrConflict
		}
		_, err = tx.Exec(ctx, `UPDATE calendar_link.connections SET oauth_claimed=true WHERE id=$1`, id)
		return err
	})
	if err != nil {
		return contract.CalendarConnection{}, err
	}
	if replayed {
		return s.Status(ctx, p)
	}
	plain, err := s.vault.Open(id+":oauth", verifier)
	if err != nil {
		return contract.CalendarConnection{}, err
	}
	token, err := s.google.Exchange(ctx, in.Code, string(plain))
	if err != nil {
		return contract.CalendarConnection{}, err
	}
	raw, err := json.Marshal(token)
	if err != nil {
		return contract.CalendarConnection{}, ErrUnavailable
	}
	encrypted, err := s.vault.Seal(id, raw)
	if err != nil {
		return contract.CalendarConnection{}, err
	}
	err = s.tx(ctx, func(tx pgx.Tx) error {
		if err := identity.LockMembership(ctx, tx, p.User.Id, p.Group.ID); err != nil {
			return err
		}
		result, err := tx.Exec(ctx, `UPDATE calendar_link.connections c SET token=$2,state='connected',oauth_verifier=NULL,completion_hash=$4,updated_at=clock_timestamp() WHERE id=$1 AND oauth_hash=$3 AND state='authorizing' AND EXISTS(SELECT 1 FROM identity.memberships m WHERE m.user_id=c.user_id AND m.group_id=c.group_id AND m.instance_id=c.membership_id)`, id, encrypted, digest(in.State), digest(in.State+in.Code))
		if err != nil {
			return err
		}
		if result.RowsAffected() != 1 {
			return ErrConflict
		}
		return nil
	})
	if err != nil {
		return contract.CalendarConnection{}, err
	}
	return s.Status(ctx, p)
}
func (s *Service) Disconnect(ctx context.Context, p identity.Principal) (contract.CalendarConnection, error) {
	err := s.tx(ctx, func(tx pgx.Tx) error {
		if err := identity.LockMembership(ctx, tx, p.User.Id, p.Group.ID); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `UPDATE calendar_link.connections SET state='disconnected',token=NULL,oauth_hash='',oauth_verifier=NULL,oauth_until=NULL,completion_hash='' WHERE user_id=$1 AND group_id=$2`, p.User.Id, p.Group.ID)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `UPDATE calendar_link.jobs SET state='skipped',last_code='disconnected' WHERE kind='export' AND state IN ('pending','leased') AND connection_id IN (SELECT id FROM calendar_link.connections WHERE user_id=$1 AND group_id=$2)`, p.User.Id, p.Group.ID)
		return err
	})
	if err != nil {
		return contract.CalendarConnection{}, err
	}
	return s.Status(ctx, p)
}

var pushTokenPattern = regexp.MustCompile(`^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$`)

func (s *Service) Device(ctx context.Context, p identity.Principal, installation, token string) error {
	if s.vault == nil {
		return ErrUnavailable
	}
	if _, err := uuid.Parse(installation); err != nil || len(token) > 200 || !pushTokenPattern.MatchString(token) {
		return ErrInvalid
	}
	return s.tx(ctx, func(tx pgx.Tx) error {
		_, err := s.connection(ctx, tx, p)
		if err != nil {
			return err
		}
		encrypted, err := s.vault.Seal(p.User.Id+":device:"+installation, []byte(token))
		if err != nil {
			return err
		}
		// A device token must not remain active under a previous account or workspace.
		if _, err = tx.Exec(ctx, `UPDATE calendar_link.devices SET active=false,token=NULL WHERE token_hash=$1`, digest(token)); err != nil {
			return err
		}
		result, err := tx.Exec(ctx, `INSERT INTO calendar_link.devices(installation_id,user_id,token_hash,token,expires_at) VALUES($1,$2,$3,$4,clock_timestamp()+interval '30 days') ON CONFLICT(installation_id) DO UPDATE SET user_id=EXCLUDED.user_id,token_hash=EXCLUDED.token_hash,token=EXCLUDED.token,active=true,expires_at=EXCLUDED.expires_at WHERE calendar_link.devices.user_id=EXCLUDED.user_id OR calendar_link.devices.token_hash=EXCLUDED.token_hash`, installation, p.User.Id, digest(token), encrypted)
		if err != nil {
			return err
		}
		if result.RowsAffected() != 1 {
			return ErrConflict
		}
		return nil
	})
}
func (s *Service) RemoveDevice(ctx context.Context, p identity.Principal, installation string) error {
	if _, err := uuid.Parse(installation); err != nil {
		return ErrInvalid
	}
	return s.tx(ctx, func(tx pgx.Tx) error {
		if err := identity.LockMembership(ctx, tx, p.User.Id, p.Group.ID); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `UPDATE calendar_link.devices SET active=false,token=NULL WHERE installation_id=$1 AND user_id=$2`, installation, p.User.Id)
		return err
	})
}
func (s *Service) Exports(ctx context.Context, p identity.Principal) (out contract.CalendarExports, err error) {
	out.Items = []contract.CalendarExport{}
	err = s.tx(ctx, func(tx pgx.Tx) error {
		if err := identity.LockMembership(ctx, tx, p.User.Id, p.Group.ID); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `SELECT j.event_id,j.state FROM calendar_link.jobs j JOIN calendar_link.connections c ON c.id=j.connection_id JOIN identity.memberships m ON m.group_id=c.group_id AND m.user_id=c.user_id AND m.instance_id=c.membership_id WHERE c.user_id=$1 AND c.group_id=$2 AND j.kind='export' ORDER BY j.id DESC LIMIT 50`, p.User.Id, p.Group.ID)
		if err != nil {
			return err
		}
		out.Items, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (v contract.CalendarExport, err error) {
			err = row.Scan(&v.EventId, &v.State)
			return
		})
		return err
	})
	return
}
