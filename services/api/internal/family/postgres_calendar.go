package family

import (
	"context"
	"errors"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"time"
)

type swapFilter struct{ clause string }

var (
	allSwaps  = swapFilter{}
	openSwaps = swapFilter{clause: ` AND status IN ('requested','agreed')`}
)

// loadEvents reads every event, or only those overlapping the month when one is given; an invalid month loads nothing so the operation reports it.
func loadEvents(month string) loader {
	return func(ctx context.Context, tx pgx.Tx, family string, data *state) error {
		query, args := eventsQuery, []any{family}
		if month != "" {
			lower, upper, err := monthRange(month)
			if err != nil {
				return nil
			}
			query, args = eventsQuery+` AND starts_on<=$3::date AND ends_on>=$2::date`, []any{family, lower, upper}
		}
		return readEventRows(ctx, tx, family, query+` ORDER BY position`, args, data)
	}
}
func loadEventInvitations(actor string) loader {
	return func(ctx context.Context, tx pgx.Tx, family string, data *state) error {
		query := eventsQuery + ` AND id IN (SELECT event_id FROM calendar.event_invitations WHERE family_id=$1 AND recipient_id=$2 ORDER BY (state='pending') DESC,created_at DESC LIMIT 50)`
		return readEventRows(ctx, tx, family, query, []any{family, actor}, data)
	}
}
func readEventRows(ctx context.Context, tx pgx.Tx, family, query string, args []any, data *state) error {
	rows, err := tx.Query(ctx, query, args...)
	if err != nil {
		return err
	}
	data.Events, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (storedEvent, error) {
		item := storedEvent{Family: family}
		e := &item.Event
		d := &e.Details
		var created time.Time
		err := row.Scan(&e.ID, &d.Kind, &d.Title, &d.Date, &d.EndDate, &d.Time, &d.Timezone, &d.Participant, &d.Notes, &d.Destination, &d.TravelScope, &d.ItineraryShared, &d.Confirmed, &d.CheckedDocumentID, &e.CreatedBy, &e.Review, &created, &d.DurationMinutes, &d.InviteParents, &d.InvitedParentId, &d.InvitedParentEmail, &d.InvitationMode, &d.TravelChecklist, &d.Itinerary, &e.Invitation)
		e.CreatedAt = created.UTC().Format(time.RFC3339Nano)
		return item, err
	})
	return err
}

const eventsQuery = `SELECT id,kind,title,starts_on::text,ends_on::text,COALESCE(to_char(local_time,'HH24:MI'),''),timezone,participant,notes,destination,travel_scope,itinerary_shared,confirmed,checked_document_id,actor,review,created_at,duration_minutes,invite_parents,invited_parent_id,invited_parent_email,NULLIF(invitation_mode,'calendar'),travel_checklist,itinerary,
 (SELECT jsonb_strip_nulls(jsonb_build_object('state',i.state,'version',i.version,'expiresAt',i.expires_at,'decidedAt',i.decided_at)) FROM calendar.event_invitations i
 JOIN identity.memberships a ON a.group_id::text=i.family_id AND a.user_id=i.creator_id AND a.instance_id=i.creator_membership_id
 JOIN identity.memberships b ON b.group_id=a.group_id AND b.user_id=i.recipient_id AND b.instance_id=i.recipient_membership_id
 WHERE i.family_id=e.family_id AND i.event_id=e.id AND (SELECT count(*) FROM identity.memberships m WHERE m.group_id=a.group_id)=2)
 FROM calendar.events e WHERE family_id=$1`

func loadSwaps(filter swapFilter) loader {
	return func(ctx context.Context, tx pgx.Tx, family string, data *state) error {
		return queryStoredSwaps(ctx, tx, family, swapsQuery+filter.clause, nil, data)
	}
}

func loadSwapsInMonth(month string) loader {
	return func(ctx context.Context, tx pgx.Tx, family string, data *state) error {
		lower, upper, err := monthRange(month)
		if err != nil {
			return nil
		}
		return queryStoredSwaps(ctx, tx, family, swapsQuery+` AND care_date>=$2::date AND care_date<=$3::date`, []any{lower, upper}, data)
	}
}

const swapsQuery = `SELECT id,care_date::text,reason,requester,recipient,starts_at,ends_at,timezone,from_parent,to_parent,document_id,notice_hours,version,status,request_message_id,decision_by,decision_at,decision_message_id,created_at FROM calendar.swaps WHERE family_id=$1`

func queryStoredSwaps(ctx context.Context, tx pgx.Tx, family, query string, extra []any, data *state) (err error) {
	rows, err := tx.Query(ctx, query+` ORDER BY position`, append([]any{family}, extra...)...)
	if err != nil {
		return err
	}
	data.Swaps, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (storedSwap, error) {
		item := storedSwap{Family: family}
		s := &item.Swap
		var start, end, created time.Time
		var zone string
		var by, msg *string
		var at *time.Time
		err := row.Scan(&s.ID, &s.Date, &s.Reason, &s.Requester, &s.Recipient, &start, &end, &zone, &s.From, &s.To, &s.DocumentID, &s.NoticeHours, &s.Version, &s.Status, &s.RequestMessageID, &by, &at, &msg, &created)
		if err != nil {
			return item, err
		}
		location, err := time.LoadLocation(zone)
		if err != nil {
			return item, err
		}
		s.Start = start.In(location).Format(time.RFC3339)
		s.End = end.In(location).Format(time.RFC3339)
		s.CreatedAt = created.UTC().Format(time.RFC3339Nano)
		if by != nil && at != nil && msg != nil {
			s.Decision = &contract.SwapDecision{By: *by, At: at.UTC().Format(time.RFC3339Nano), MessageID: *msg}
		}
		return item, nil
	})
	return err
}

func loadCalendarCommands(ctx context.Context, tx pgx.Tx, family string, data *state) error {
	rows, err := tx.Query(ctx, `SELECT actor,command_key,operation,payload_hash,result FROM calendar.commands WHERE family_id=$1 ORDER BY position`, family)
	if err != nil {
		return err
	}
	data.CalendarCommands, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (calendarCommand, error) {
		c := calendarCommand{Family: family}
		err := row.Scan(&c.Actor, &c.Key, &c.Operation, &c.PayloadHash, &c.Result)
		return c, err
	})
	return err
}

func persistCalendar(ctx context.Context, tx pgx.Tx, family string, before, after state) error {
	for i, item := range after.Events[len(before.Events):] {
		e := item.Event
		d := e.Details
		at, err := time.Parse(time.RFC3339Nano, e.CreatedAt)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO calendar.events(family_id,id,kind,title,starts_on,ends_on,local_time,timezone,participant,notes,destination,travel_scope,itinerary_shared,confirmed,checked_document_id,actor,review,position,created_at,duration_minutes,invite_parents,invited_parent_id,invited_parent_email,invitation_mode,travel_checklist,itinerary) VALUES($1,$2,$3,$4,$5::date,$6::date,NULLIF($7,'')::time,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,COALESCE($24,'calendar'),$25,$26)`, family, e.ID, d.Kind, d.Title, d.Date, d.EndDate, d.Time, d.Timezone, d.Participant, d.Notes, d.Destination, d.TravelScope, d.ItineraryShared, d.Confirmed, d.CheckedDocumentID, e.CreatedBy, e.Review, len(before.Events)+i, at, d.DurationMinutes, d.InviteParents, d.InvitedParentId, d.InvitedParentEmail, d.InvitationMode, d.TravelChecklist, d.Itinerary)
		if err != nil {
			var pgErr *pgconn.PgError
			if errors.As(err, &pgErr) && pgErr.ConstraintName == "calendar_invitation_review" {
				return ErrEventInvitation
			}
			return err
		}
	}
	for i, item := range after.Events[:len(before.Events)] {
		prior := before.Events[i].Event.Invitation
		next := item.Event.Invitation
		if prior == nil || next == nil || prior.Version == next.Version {
			continue
		}
		result, err := tx.Exec(ctx, `UPDATE calendar.event_invitations SET state=$3,version=$4,decided_at=$5::timestamptz WHERE family_id=$1 AND event_id=$2 AND version=$6 AND recipient_id=$7`, family, item.Event.ID, next.State, next.Version, next.DecidedAt, prior.Version, item.Event.Details.InvitedParentId)
		if err != nil {
			var pgErr *pgconn.PgError
			if errors.As(err, &pgErr) && pgErr.ConstraintName == "event_invitation_decision" {
				return ErrEventInvitationChanged
			}
			return err
		}
		if result.RowsAffected() != 1 {
			return ErrEventInvitationChanged
		}
	}
	for i, item := range after.Swaps {
		s := item.Swap
		if i < len(before.Swaps) {
			prior := before.Swaps[i].Swap
			if s.Version == prior.Version {
				continue
			}
			if s.Decision == nil {
				return fmt.Errorf("missing care decision")
			}
			at, err := time.Parse(time.RFC3339Nano, s.Decision.At)
			if err != nil {
				return err
			}
			result, err := tx.Exec(ctx, `UPDATE calendar.swaps SET status=$3,version=$4,decision_by=$5,decision_at=$6,decision_message_id=$7,updated_at=now() WHERE family_id=$1 AND id=$2 AND version=$8`, family, s.ID, s.Status, s.Version, s.Decision.By, at, s.Decision.MessageID, prior.Version)
			if err != nil {
				return err
			}
			if result.RowsAffected() != 1 {
				return ErrSwapChanged
			}
			continue
		}
		zone := ""
		for _, d := range after.Documents {
			if d.Document.ID == s.DocumentID {
				zone = d.Document.Rules.Timezone
				break
			}
		}
		start, err := time.Parse(time.RFC3339, s.Start)
		if err != nil {
			return err
		}
		end, err := time.Parse(time.RFC3339, s.End)
		if err != nil {
			return err
		}
		at, err := time.Parse(time.RFC3339Nano, s.CreatedAt)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO calendar.swaps(family_id,id,care_date,reason,requester,recipient,starts_at,ends_at,timezone,from_parent,to_parent,document_id,notice_hours,version,status,request_message_id,position,created_at) VALUES($1,$2,$3::date,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`, family, s.ID, s.Date, s.Reason, s.Requester, s.Recipient, start, end, zone, s.From, s.To, s.DocumentID, s.NoticeHours, s.Version, s.Status, s.RequestMessageID, i, at)
		if err != nil {
			return err
		}
	}
	for i, c := range after.CalendarCommands[len(before.CalendarCommands):] {
		if _, err := tx.Exec(ctx, `INSERT INTO calendar.commands(family_id,actor,command_key,operation,payload_hash,result,position) VALUES($1,$2,$3,$4,$5,$6,$7)`, family, c.Actor, c.Key, c.Operation, c.PayloadHash, c.Result, len(before.CalendarCommands)+i); err != nil {
			return err
		}
	}
	return nil
}

func calendarParents(ctx context.Context, tx pgx.Tx, lock bool) (map[contract.Parent]string, error) {
	principal, ok := identity.FromContext(ctx)
	if !ok {
		return nil, nil
	}
	query := `SELECT user_id FROM identity.memberships WHERE group_id=$1::uuid ORDER BY user_id LIMIT 3`
	if lock {
		query += ` FOR SHARE`
	}
	rows, err := tx.Query(ctx, query, principal.Group.ID)
	if err != nil {
		return nil, err
	}
	members, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, err
	}
	actors := map[contract.Parent]string{}
	if len(members) == 2 {
		for _, member := range members {
			if member == principal.Group.OwnerID {
				actors[contract.Alex] = member
			} else {
				actors[contract.Jordan] = member
			}
		}
	}
	return actors, nil
}
func calendarActor(ctx context.Context, actor string) error {
	if p, ok := identity.FromContext(ctx); ok && p.User.Id != actor {
		return identity.ErrNotFound
	}
	return nil
}

func (p *Postgres) ReadEvents(ctx context.Context, f, month string) ([]contract.CalendarEvent, error) {
	return readPostgres(ctx, p, f, loadEvents(month), false, func(s *Store) ([]contract.CalendarEvent, error) { return s.Events(f, month) })
}
func (p *Postgres) ReviewEvent(ctx context.Context, f string, input contract.EventInput) (contract.EventReview, error) {
	return readPostgres(ctx, p, f, appliedScope, false, func(s *Store) (contract.EventReview, error) { return s.PreviewEvent(f, input) })
}
func (p *Postgres) SaveEvent(ctx context.Context, f, actor, key string, input contract.EventInput) (contract.CalendarEvent, error) {
	if err := calendarActor(ctx, actor); err != nil {
		return contract.CalendarEvent{}, err
	}
	return writePostgres(ctx, p, f, func(s *Store) (contract.CalendarEvent, error) { return s.SaveEvent(ctx, f, actor, key, input) })
}
func (p *Postgres) ReadSwaps(ctx context.Context, f, month string) ([]contract.CareSwap, error) {
	return readPostgres(ctx, p, f, loadSwapsInMonth(month), false, func(s *Store) ([]contract.CareSwap, error) { return s.Swaps(f, month) })
}
func (p *Postgres) ReviewSwap(ctx context.Context, f, actor string, input contract.SwapInput) (contract.SwapPreview, error) {
	if err := calendarActor(ctx, actor); err != nil {
		return contract.SwapPreview{}, err
	}
	return readPostgres(ctx, p, f, careScope, true, func(s *Store) (contract.SwapPreview, error) { return s.PreviewSwap(f, actor, input) })
}
func (p *Postgres) RequestSwap(ctx context.Context, f, actor, key string, input contract.SwapInput) (contract.CareSwap, error) {
	if err := calendarActor(ctx, actor); err != nil {
		return contract.CareSwap{}, err
	}
	return writePostgres(ctx, p, f, func(s *Store) (contract.CareSwap, error) { return s.RequestSwap(ctx, f, actor, key, input) })
}
func (p *Postgres) DecideSwap(ctx context.Context, f, actor, key, id string, input contract.SwapDecisionInput) (contract.CareSwap, error) {
	if err := calendarActor(ctx, actor); err != nil {
		return contract.CareSwap{}, err
	}
	return writePostgres(ctx, p, f, func(s *Store) (contract.CareSwap, error) { return s.DecideSwap(ctx, f, actor, key, id, input) })
}

// ReadEventInvitations reads the current participant's bounded inbox.
func (p *Postgres) ReadEventInvitations(ctx context.Context, f, actor string) ([]contract.CalendarEvent, error) {
	if err := calendarActor(ctx, actor); err != nil {
		return nil, err
	}
	return readPostgres(ctx, p, f, loadEventInvitations(actor), false, func(s *Store) ([]contract.CalendarEvent, error) { return s.ReadEventInvitations(ctx, f, actor) })
}

// DecideEventInvitation commits the response and recipient delivery intent atomically.
func (p *Postgres) DecideEventInvitation(ctx context.Context, f, actor, key, id string, in contract.EventInvitationDecisionInput) (contract.CalendarEvent, error) {
	if err := calendarActor(ctx, actor); err != nil {
		return contract.CalendarEvent{}, err
	}
	return writePostgres(ctx, p, f, func(s *Store) (contract.CalendarEvent, error) {
		return s.DecideEventInvitation(ctx, f, actor, key, id, in)
	})
}
