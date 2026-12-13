package delivery

import (
	"context"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"strconv"
)

// Work contains references only; no credentials or application content enters AWS messages.
type Work struct {
	EventID string `json:"eventId"`
	Attempt int    `json:"attempt"`
}
type Item struct {
	Work
	GroupID string
}

func (w Work) Valid() bool {
	n, err := strconv.ParseInt(w.EventID, 10, 64)
	return err == nil && n > 0 && strconv.FormatInt(n, 10) == w.EventID && w.Attempt > 0 && w.Attempt <= 1000000
}

// Store owns transactional event delivery and the authorized activity projection.
type Store struct{ pool *pgxpool.Pool }

func New(pool *pgxpool.Pool) *Store { return &Store{pool: pool} }
func (s *Store) tx(ctx context.Context, run func(pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'`); err != nil {
			return err
		}
		return run(tx)
	})
}

// Claim leases work atomically; crashed dispatchers recover after the bounded lease.
func (s *Store) Claim(ctx context.Context, limit int) (items []Item, err error) {
	if limit < 1 || limit > 20 {
		return nil, identity.ErrInvalid
	}
	err = s.tx(ctx, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `UPDATE reliability.outbox SET state='failed',lease_until=NULL,last_error='lease_exhausted',updated_at=now() WHERE state IN ('pending','leased') AND available_at<=now() AND attempts>=max_attempts`); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `WITH due AS (SELECT id FROM reliability.outbox WHERE state IN ('pending','leased') AND available_at<=now() AND attempts<max_attempts ORDER BY id FOR UPDATE SKIP LOCKED LIMIT $1) UPDATE reliability.outbox o SET state='leased',attempts=o.attempts+1,lease_until=now()+interval '10 minutes',available_at=now()+interval '10 minutes',updated_at=now() FROM due WHERE o.id=due.id RETURNING o.id::text,o.group_id::text,o.attempts`, limit)
		if err != nil {
			return err
		}
		items, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (v Item, err error) {
			err = row.Scan(&v.EventID, &v.GroupID, &v.Attempt)
			return
		})
		return err
	})
	return
}

// Deliver commits an idempotent activity effect before acknowledging completion.
func (s *Store) Deliver(ctx context.Context, w Work) (active bool, err error) {
	if !w.Valid() {
		return false, identity.ErrInvalid
	}
	err = s.tx(ctx, func(tx pgx.Tx) error {
		var state string
		var attempt int
		if err := tx.QueryRow(ctx, `SELECT state,attempts FROM reliability.outbox WHERE id=$1::bigint FOR UPDATE`, w.EventID).Scan(&state, &attempt); err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return nil
			}
			return err
		}
		if state != "leased" || attempt != w.Attempt {
			return nil
		}
		if _, err := tx.Exec(ctx, `SELECT reliability.advance_review_deadline($1::bigint)`, w.EventID); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `INSERT INTO activity.events(event_id,group_id,actor_id,event_type,entity_type,entity_id,occurred_at) SELECT id,group_id,actor_id,event_type,entity_type,entity_id,CASE WHEN event_type='authority.review.deadline' THEN clock_timestamp() ELSE created_at END FROM reliability.outbox WHERE id=$1::bigint ON CONFLICT(event_id) DO NOTHING`, w.EventID)
		active = err == nil
		return err
	})
	return
}

// Confirm completes delivery only after the durable projection exists.
func (s *Store) Confirm(ctx context.Context, w Work) error {
	if !w.Valid() {
		return identity.ErrInvalid
	}
	return s.tx(ctx, func(tx pgx.Tx) error {
		var state string
		var attempt int
		if err := tx.QueryRow(ctx, `SELECT state,attempts FROM reliability.outbox WHERE id=$1::bigint FOR UPDATE`, w.EventID).Scan(&state, &attempt); err != nil {
			return err
		}
		if state == "completed" || attempt != w.Attempt {
			return nil
		}
		if state != "leased" {
			return identity.ErrConflict
		}
		var delivered bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM activity.events WHERE event_id=$1::bigint)`, w.EventID).Scan(&delivered); err != nil {
			return err
		}
		if !delivered {
			return identity.ErrConflict
		}
		_, err := tx.Exec(ctx, `UPDATE reliability.outbox SET state='completed',completed_at=now(),lease_until=NULL,last_error='',updated_at=now() WHERE id=$1::bigint`, w.EventID)
		return err
	})
}

// Fail schedules a jittered retry or retains an exhausted event for explicit redrive.
func (s *Store) Fail(ctx context.Context, w Work, code string) error {
	if !w.Valid() || (code != "publish_failed" && code != "workflow_failed") {
		return identity.ErrInvalid
	}
	return s.tx(ctx, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx, `UPDATE reliability.outbox SET state=CASE WHEN attempts>=max_attempts THEN 'failed' ELSE 'pending' END,lease_until=NULL,available_at=now()+make_interval(secs=>least(900,5*power(2,least(attempts,7)))+random()*5),last_error=$3,updated_at=now() WHERE id=$1::bigint AND attempts=$2 AND state='leased'`, w.EventID, w.Attempt, code)
		return err
	})
}

// Redrive is an IAM-protected operator action. Attempts remain monotonic for execution identity.
func (s *Store) Redrive(ctx context.Context, id string) error {
	if !(Work{EventID: id, Attempt: 1}).Valid() {
		return identity.ErrInvalid
	}
	return s.tx(ctx, func(tx pgx.Tx) error {
		result, err := tx.Exec(ctx, `UPDATE reliability.outbox SET state='pending',max_attempts=attempts+20,available_at=now(),last_error='',updated_at=now() WHERE id=$1::bigint AND state='failed'`, id)
		if err != nil {
			return err
		}
		if result.RowsAffected() != 1 {
			return identity.ErrConflict
		}
		return nil
	})
}

// List rechecks current membership and returns only the selected workspace's delivered events.
func (s *Store) List(ctx context.Context, p identity.Principal, cursor string) (page contract.ActivityPage, err error) {
	var before any
	if cursor != "" {
		value, e := strconv.ParseInt(cursor, 10, 64)
		if e != nil || value < 1 {
			return page, identity.ErrInvalid
		}
		before = value
	}
	page.Items = []contract.ActivityEvent{}
	err = s.tx(ctx, func(tx pgx.Tx) error {
		if err := identity.LockMembership(ctx, tx, p.User.Id, p.Group.ID); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `SELECT event_id::text,event_type,entity_type,entity_id,actor_id,occurred_at FROM activity.events WHERE group_id=$1::uuid AND (NOT EXISTS(SELECT 1 FROM identity.groups WHERE id=$1::uuid AND kind='family_setup') OR entity_type IN('access_review','membership','invitation')) AND (event_type<>'file.ready' OR actor_id=$3) AND (entity_type<>'access_review' OR EXISTS(SELECT 1 FROM authority.cases c WHERE c.id::text=entity_id AND c.family_id=$1::uuid AND $3 IN(c.parent_a,c.parent_b) AND EXISTS(SELECT 1 FROM identity.memberships WHERE group_id=c.family_id AND user_id=c.parent_a AND instance_id=c.member_a) AND EXISTS(SELECT 1 FROM identity.memberships WHERE group_id=c.family_id AND user_id=c.parent_b AND instance_id=c.member_b) AND (event_type<>'authority.review.deadline' OR c.status='expired'))) AND ($2::bigint IS NULL OR event_id<$2::bigint) ORDER BY event_id DESC LIMIT 51`, p.Group.ID, before, p.User.Id)
		if err != nil {
			return err
		}
		items, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (v contract.ActivityEvent, err error) {
			err = row.Scan(&v.ID, &v.EventType, &v.EntityType, &v.EntityID, &v.ActorID, &v.OccurredAt)
			return
		})
		if err != nil {
			return err
		}
		if len(items) > 50 {
			items = items[:50]
			last := items[49].ID
			page.NextCursor = &last
		}
		page.Items = append(page.Items, items...)
		return nil
	})
	return
}

// Stats reports backlog health without application content or workspace dimensions.
type Stats struct {
	Pending       int64
	Failed        int64
	OldestSeconds float64
}

func (s *Store) Stats(ctx context.Context) (value Stats, err error) {
	err = s.pool.QueryRow(ctx, `SELECT count(*) FILTER(WHERE state IN ('pending','leased')),count(*) FILTER(WHERE state='failed'),coalesce(greatest(0,extract(epoch FROM now()-min(created_at) FILTER(WHERE state IN ('pending','leased')))),0)::float8 FROM reliability.outbox`).Scan(&value.Pending, &value.Failed, &value.OldestSeconds)
	return
}
