package family

import (
	"context"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"time"
)

func loadCalendar(ctx context.Context, tx pgx.Tx, family string, data *state) error {
	rows, err := tx.Query(ctx, `SELECT id,kind,title,starts_on::text,ends_on::text,COALESCE(to_char(local_time,'HH24:MI'),''),timezone,participant,notes,destination,travel_scope,itinerary_shared,confirmed,checked_document_id,actor,review,created_at FROM calendar.events WHERE family_id=$1 ORDER BY position`, family)
	if err != nil {
		return err
	}
	data.Events, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (storedEvent, error) {
		item := storedEvent{Family: family}
		e := &item.Event
		d := &e.Details
		var created time.Time
		err := row.Scan(&e.ID, &d.Kind, &d.Title, &d.Date, &d.EndDate, &d.Time, &d.Timezone, &d.Participant, &d.Notes, &d.Destination, &d.TravelScope, &d.ItineraryShared, &d.Confirmed, &d.CheckedDocumentID, &e.CreatedBy, &e.Review, &created)
		e.CreatedAt = created.UTC().Format(time.RFC3339Nano)
		return item, err
	})
	if err != nil {
		return err
	}
	rows, err = tx.Query(ctx, `SELECT id,care_date::text,reason,requester,recipient,starts_at,ends_at,timezone,from_parent,to_parent,document_id,notice_hours,version,status,request_message_id,decision_by,decision_at,decision_message_id,created_at FROM calendar.swaps WHERE family_id=$1 ORDER BY position`, family)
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
	if err != nil {
		return err
	}
	rows, err = tx.Query(ctx, `SELECT actor,command_key,operation,payload_hash,result FROM calendar.commands WHERE family_id=$1 ORDER BY position`, family)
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
		_, err = tx.Exec(ctx, `INSERT INTO calendar.events(family_id,id,kind,title,starts_on,ends_on,local_time,timezone,participant,notes,destination,travel_scope,itinerary_shared,confirmed,checked_document_id,actor,review,position,created_at) VALUES($1,$2,$3,$4,$5::date,$6::date,NULLIF($7,'')::time,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`, family, e.ID, d.Kind, d.Title, d.Date, d.EndDate, d.Time, d.Timezone, d.Participant, d.Notes, d.Destination, d.TravelScope, d.ItineraryShared, d.Confirmed, d.CheckedDocumentID, e.CreatedBy, e.Review, len(before.Events)+i, at)
		if err != nil {
			return err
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

func calendarParents(ctx context.Context, tx pgx.Tx) (map[contract.Parent]string, error) {
	principal, ok := identity.FromContext(ctx)
	if !ok {
		return nil, nil
	}
	rows, err := tx.Query(ctx, `SELECT user_id FROM identity.memberships WHERE group_id=$1::uuid ORDER BY user_id LIMIT 3 FOR SHARE`, principal.Group.ID)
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
	return runPostgres(ctx, p, f, func(s *Store) ([]contract.CalendarEvent, error) { return s.Events(f, month) })
}
func (p *Postgres) ReviewEvent(ctx context.Context, f string, input contract.EventInput) (contract.EventReview, error) {
	return runPostgres(ctx, p, f, func(s *Store) (contract.EventReview, error) { return s.PreviewEvent(f, input) })
}
func (p *Postgres) SaveEvent(ctx context.Context, f, actor, key string, input contract.EventInput) (contract.CalendarEvent, error) {
	if err := calendarActor(ctx, actor); err != nil {
		return contract.CalendarEvent{}, err
	}
	return runPostgres(ctx, p, f, func(s *Store) (contract.CalendarEvent, error) { return s.SaveEvent(ctx, f, actor, key, input) })
}
func (p *Postgres) ReadSwaps(ctx context.Context, f, month string) ([]contract.CareSwap, error) {
	return runPostgres(ctx, p, f, func(s *Store) ([]contract.CareSwap, error) { return s.Swaps(f, month) })
}
func (p *Postgres) ReviewSwap(ctx context.Context, f, actor string, input contract.SwapInput) (contract.SwapPreview, error) {
	if err := calendarActor(ctx, actor); err != nil {
		return contract.SwapPreview{}, err
	}
	return runPostgres(ctx, p, f, func(s *Store) (contract.SwapPreview, error) { return s.PreviewSwap(f, actor, input) })
}
func (p *Postgres) RequestSwap(ctx context.Context, f, actor, key string, input contract.SwapInput) (contract.CareSwap, error) {
	if err := calendarActor(ctx, actor); err != nil {
		return contract.CareSwap{}, err
	}
	return runPostgres(ctx, p, f, func(s *Store) (contract.CareSwap, error) { return s.RequestSwap(ctx, f, actor, key, input) })
}
func (p *Postgres) DecideSwap(ctx context.Context, f, actor, key, id string, input contract.SwapDecisionInput) (contract.CareSwap, error) {
	if err := calendarActor(ctx, actor); err != nil {
		return contract.CareSwap{}, err
	}
	return runPostgres(ctx, p, f, func(s *Store) (contract.CareSwap, error) { return s.DecideSwap(ctx, f, actor, key, id, input) })
}
