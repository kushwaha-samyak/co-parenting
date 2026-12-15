package calendarlink

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"golang.org/x/oauth2"
)

type job struct {
	ID      int64
	Attempt int
}
type projection struct {
	GroupID      string     `json:"groupId"`
	Connection   string     `json:"connection"`
	Kind         string     `json:"kind"`
	Target       string     `json:"target"`
	Token        string     `json:"token"`
	DeviceToken  string     `json:"deviceToken"`
	InviteEmail  string     `json:"inviteEmail"`
	DeviceScope  string     `json:"deviceScope"`
	IncludeTitle bool       `json:"includeTitle"`
	QuietStart   string     `json:"quietStart"`
	QuietEnd     string     `json:"quietEnd"`
	ExpiresAt    *time.Time `json:"expiresAt"`
	EventID      string     `json:"eventId"`
	Date         string     `json:"date"`
	EndDate      string     `json:"endDate"`
	Time         string     `json:"time"`
	Timezone     string     `json:"timezone"`
	Duration     int        `json:"duration"`
	Title        string     `json:"title"`
}

func (s *Service) claim(ctx context.Context, now time.Time) (out []job, err error) {
	err = s.tx(ctx, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `UPDATE calendar_link.jobs SET state=CASE WHEN expires_at<=$1 THEN 'skipped' ELSE 'failed' END,last_code='budget_expired' WHERE state IN ('pending','leased') AND available_at<=$1 AND (attempts>=8 OR expires_at<=$1)`, now); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `WITH due AS(SELECT j.id FROM calendar_link.jobs j WHERE j.state IN ('pending','leased') AND j.available_at<=$1 AND j.attempts<8 AND (j.expires_at IS NULL OR j.expires_at>$1)
 AND NOT EXISTS(SELECT 1 FROM calendar_link.jobs active WHERE active.connection_id=j.connection_id AND active.state='leased' AND active.available_at>$1)
 AND j.id=(SELECT min(first.id) FROM calendar_link.jobs first WHERE first.connection_id=j.connection_id AND first.state IN ('pending','leased') AND first.available_at<=$1 AND first.attempts<8 AND (first.expires_at IS NULL OR first.expires_at>$1))
 ORDER BY j.available_at,j.id FOR UPDATE SKIP LOCKED LIMIT 4) UPDATE calendar_link.jobs j SET state='leased',attempts=j.attempts+1,available_at=$1+interval '2 minutes' FROM due WHERE j.id=due.id RETURNING j.id,j.attempts`, now)
		if err != nil {
			return err
		}
		out, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (v job, err error) { err = row.Scan(&v.ID, &v.Attempt); return })
		return err
	})
	return
}
func (s *Service) load(ctx context.Context, j job) (p projection, err error) {
	var raw []byte
	if err = s.pool.QueryRow(ctx, `SELECT calendar_link.work_projection($1,$2)`, j.ID, j.Attempt).Scan(&raw); err != nil {
		return
	}
	if len(raw) == 0 {
		return p, ErrAuthority
	}
	if err = json.Unmarshal(raw, &p); err != nil {
		return projection{}, ErrUnavailable
	}
	return
}
func (s *Service) checkpoint(ctx context.Context, j job, state, code string, available time.Time) error {
	_, err := s.pool.Exec(ctx, `UPDATE calendar_link.jobs SET state=$3,last_code=$4,available_at=$5 WHERE id=$1 AND attempts=$2 AND (state='leased' OR (state='attention' AND last_code='push_unknown'))`, j.ID, j.Attempt, state, code, available)
	return err
}

// Dispatch reuses the existing bounded delivery invocation for external effects.
func (s *Service) Dispatch(ctx context.Context, now time.Time) error {
	if s == nil || s.vault == nil {
		return ErrUnavailable
	}
	if _, err := s.pool.Exec(ctx, `SELECT calendar_link.expire_credentials()`); err != nil {
		return ErrUnavailable
	}
	jobs, err := s.claim(ctx, now)
	if err != nil {
		return err
	}
	var failures []error
	for _, j := range jobs {
		if deadline, ok := ctx.Deadline(); ok && time.Until(deadline) < 12*time.Second {
			if _, err := s.pool.Exec(ctx, `UPDATE calendar_link.jobs SET state='pending',attempts=attempts-1,available_at=$3 WHERE id=$1 AND attempts=$2 AND state='leased'`, j.ID, j.Attempt, now); err != nil {
				failures = append(failures, ErrUnavailable)
			}
			continue
		}
		p, err := s.load(ctx, j)
		state, code, next := "done", "", now
		if err != nil {
			if errors.Is(err, ErrAuthority) {
				state, code = "skipped", "authority_changed"
			} else {
				state, code, next = "pending", "projection_unavailable", now.Add(time.Minute)
			}
		} else {
			if p.Kind == "push" || p.Kind == "invite" {
				if until := quietUntil(now, p.Timezone, p.QuietStart, p.QuietEnd); until.After(now) {
					state, code, next = "pending", "quiet_hours", until
					if p.ExpiresAt == nil || !until.Before(*p.ExpiresAt) {
						state = "skipped"
					}
					// Quiet-hour deferrals are not provider attempts.
					if _, e := s.pool.Exec(ctx, `UPDATE calendar_link.jobs SET attempts=attempts-1,state=$3,last_code=$4,available_at=$5 WHERE id=$1 AND attempts=$2 AND state='leased'`, j.ID, j.Attempt, state, code, next); e != nil {
						failures = append(failures, ErrUnavailable)
					}
					continue
				}
			}
			err = s.deliver(ctx, j, p)
			switch {
			case err == nil:
			case errors.Is(err, ErrAuthority):
				state, code = "skipped", "authority_changed"
			case errors.Is(err, ErrReconnect):
				state, code = "attention", "reconnect_required"
				_, _ = s.pool.Exec(ctx, `SELECT calendar_link.revoke_work_target($1,$2)`, j.ID, j.Attempt)
			case errors.Is(err, ErrDevice):
				state, code = "skipped", "device_revoked"
				_, _ = s.pool.Exec(ctx, `SELECT calendar_link.revoke_work_target($1,$2)`, j.ID, j.Attempt)
			case errors.Is(err, ErrPushUnknown):
				state, code = "attention", "push_unknown"
			case errors.Is(err, ErrInvalid), errors.Is(err, ErrConflict):
				state, code = "attention", "review_required"
			default:
				state, code = "pending", "provider_unavailable"
				if j.Attempt >= 8 {
					state = "failed"
				}
				next = now.Add(time.Duration(30*(1<<min(j.Attempt, 5))) * time.Second)
			}
		}
		if err = s.checkpoint(ctx, j, state, code, next); err != nil {
			failures = append(failures, ErrUnavailable)
		}
	}
	return errors.Join(failures...)
}
func (s *Service) deliver(ctx context.Context, j job, p projection) error {
	if p.Kind == "push" || p.Kind == "invite" {
		if s.push == nil {
			return ErrUnavailable
		}
		encrypted, err := base64.StdEncoding.DecodeString(p.DeviceToken)
		if err != nil {
			return ErrUnavailable
		}
		token, err := s.vault.Open(p.DeviceScope+":device:"+p.Target, encrypted)
		if err != nil {
			return err
		}
		if _, err = s.load(ctx, j); err != nil {
			return err
		}
		// Mark the send as uncertain BEFORE the external call. A crash cannot
		// safely replay a push provider lacking an idempotency/reconciliation API.
		result, err := s.pool.Exec(ctx, `UPDATE calendar_link.jobs SET state='attention',last_code='push_unknown' WHERE id=$1 AND attempts=$2 AND state='leased'`, j.ID, j.Attempt)
		if err != nil {
			return ErrUnavailable
		}
		if result.RowsAffected() != 1 {
			return ErrAuthority
		}
		return s.push.Send(ctx, string(token), p.EventID, p.GroupID, p.Date)
	}
	encrypted, err := base64.StdEncoding.DecodeString(p.Token)
	if err != nil {
		return ErrUnavailable
	}
	raw, err := s.vault.Open(p.Connection, encrypted)
	if err != nil {
		return err
	}
	var token oauth2.Token
	if json.Unmarshal(raw, &token) != nil {
		return ErrUnavailable
	}
	current, err := s.google.Refresh(ctx, &token)
	if err != nil {
		return err
	}
	if current.AccessToken != token.AccessToken || current.RefreshToken != token.RefreshToken || !current.Expiry.Equal(token.Expiry) {
		updated, err := json.Marshal(current)
		if err != nil {
			return ErrUnavailable
		}
		sealed, err := s.vault.Seal(p.Connection, updated)
		if err != nil {
			return err
		}
		var updatedOK bool
		if err = s.pool.QueryRow(ctx, `SELECT calendar_link.update_work_credential($1,$2,$3,$4)`, j.ID, j.Attempt, encrypted, sealed).Scan(&updatedOK); err != nil {
			return ErrUnavailable
		}
		if !updatedOK {
			return ErrConflict
		}
	}
	event, err := Export(p.Connection, p.EventID, contract.EventInput{Date: p.Date, EndDate: p.EndDate, Time: p.Time, Timezone: p.Timezone, Title: p.Title}, p.IncludeTitle, p.Duration)
	if err != nil {
		return err
	}
	if p.InviteEmail != "" {
		event.Attendees = []Attendee{{Email: p.InviteEmail}}
	}
	if _, err = s.load(ctx, j); err != nil {
		return err
	}
	return s.google.Ensure(ctx, current.AccessToken, event)
}
func quietUntil(now time.Time, zone, start, end string) time.Time {
	if start == "" || end == "" {
		return now
	}
	loc, err := time.LoadLocation(zone)
	if err != nil {
		return now
	}
	local := now.In(loc)
	clock := local.Format("15:04")
	quiet := start < end && clock >= start && clock < end || start > end && (clock >= start || clock < end)
	if !quiet {
		return now
	}
	day := local
	if start > end && clock >= start {
		day = day.AddDate(0, 0, 1)
	}
	until, err := time.ParseInLocation("2006-01-02 15:04", day.Format(time.DateOnly)+" "+end, loc)
	if err != nil || !until.After(now) {
		return now.Add(time.Hour)
	}
	return until
}
