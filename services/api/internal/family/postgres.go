package family

import (
	"context"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
)

// Postgres serializes each household's decisions and command replay in one transaction.
type Postgres struct{ pool *pgxpool.Pool }

// NewPostgres uses a bounded pool supplied by the runtime.
func NewPostgres(pool *pgxpool.Pool) *Postgres { return &Postgres{pool: pool} }

func runPostgres[T any](ctx context.Context, p *Postgres, family string, operation func(*Store) (T, error)) (result T, err error) {
	err = pgx.BeginFunc(ctx, p.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'`); err != nil {
			return err
		}

		if principal, ok := identity.FromContext(ctx); ok {
			if principal.Group.ID != family {
				return identity.ErrNotFound
			}
			if err := identity.LockMembership(ctx, tx, principal.User.Id, family); err != nil {
				return err
			}
		}
		if _, err := tx.Exec(ctx, "INSERT INTO family.households(id) VALUES($1) ON CONFLICT DO NOTHING", family); err != nil {
			return err
		}
		data := state{Version: 2, Entries: []entry{}, Documents: []storedDocument{}, Applied: map[string]string{}, Revisions: map[string]int{}}
		var applied *string
		var revision int
		if err := tx.QueryRow(ctx, "SELECT applied_document_id,revision FROM family.households WHERE id=$1 FOR UPDATE", family).Scan(&applied, &revision); err != nil {
			return err
		}
		data.Revisions[family] = revision
		if applied != nil {
			data.Applied[family] = *applied
		}
		rows, err := tx.Query(ctx, `SELECT command_key,payload_hash,id,sender,subject,body,check_result,previous_hash,hash,sent_at FROM communication.messages WHERE family_id=$1 ORDER BY position`, family)
		if err != nil {
			return err
		}
		entries, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (entry, error) {
			e := entry{Family: family}
			err := row.Scan(&e.Key, &e.PayloadHash, &e.Message.ID, &e.Message.Sender, &e.Message.Subject, &e.Message.Body, &e.Message.Check, &e.Message.PreviousHash, &e.Message.Hash, &e.Message.SentAt)
			return e, err
		})
		if err != nil {
			return err
		}
		data.Entries = entries
		previous := ""
		for _, e := range entries {
			hash, err := hashEntry(e)
			if err != nil || hash != e.Message.Hash || e.Message.PreviousHash != previous {
				return fmt.Errorf("message integrity check rejected history")
			}
			previous = e.Message.Hash
		}
		rows, err = tx.Query(ctx, `SELECT id,kind,title,signed_date::text,source_text,rules,reviewed_at,reviewed_by,version FROM parenting.documents WHERE family_id=$1 ORDER BY position`, family)
		if err != nil {
			return err
		}
		docs, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (storedDocument, error) {
			d := storedDocument{Family: family}
			err := row.Scan(&d.Document.ID, &d.Document.Kind, &d.Document.Title, &d.Document.SignedDate, &d.Document.SourceText, &d.Document.Rules, &d.Document.ReviewedAt, &d.Document.ReviewedBy, &d.Document.Version)
			return d, err
		})
		if err != nil {
			return err
		}
		data.Documents = docs
		rows, err = tx.Query(ctx, `SELECT actor,command_key,operation,payload_hash,result FROM family.document_commands WHERE family_id=$1`, family)
		if err != nil {
			return err
		}
		commands, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (documentCommand, error) {
			c := documentCommand{Family: family}
			err := row.Scan(&c.Actor, &c.Key, &c.Operation, &c.PayloadHash, &c.Result)
			return c, err
		})
		if err != nil {
			return err
		}
		data.Commands = commands
		if err := loadCalendar(ctx, tx, family, &data); err != nil {
			return err
		}
		actors, err := calendarParents(ctx, tx)
		if err != nil {
			return err
		}
		store := &Store{data: data, parentActors: actors, persistState: func(state) error { return nil }}
		result, err = operation(store)
		if err != nil {
			return err
		}
		for position, e := range store.data.Entries[len(entries):] {
			m := e.Message
			if _, err := tx.Exec(ctx, `INSERT INTO communication.messages(family_id,command_key,payload_hash,id,sender,subject,body,check_result,previous_hash,hash,sent_at,position) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, family, e.Key, e.PayloadHash, m.ID, m.Sender, m.Subject, m.Body, m.Check, m.PreviousHash, m.Hash, m.SentAt, len(entries)+position); err != nil {
				return err
			}
		}
		for position, d := range store.data.Documents[len(docs):] {
			v := d.Document
			if _, err := tx.Exec(ctx, `INSERT INTO parenting.documents(family_id,id,kind,title,signed_date,source_text,rules,reviewed_at,reviewed_by,version,position) VALUES($1,$2,$3,$4,$5::date,$6,$7,$8,$9,$10,$11)`, family, v.ID, v.Kind, v.Title, v.SignedDate, v.SourceText, v.Rules, v.ReviewedAt, v.ReviewedBy, v.Version, len(docs)+position); err != nil {
				return err
			}
		}
		for _, c := range store.data.Commands[len(commands):] {
			if _, err := tx.Exec(ctx, `INSERT INTO family.document_commands(family_id,actor,command_key,operation,payload_hash,result) VALUES($1,$2,$3,$4,$5,$6)`, family, c.Actor, c.Key, c.Operation, c.PayloadHash, c.Result); err != nil {
				return err
			}
		}
		if err := persistCalendar(ctx, tx, family, data, store.data); err != nil {
			return err
		}
		if store.data.Revisions[family] != revision || store.data.Applied[family] != data.Applied[family] {
			var applied any
			if store.data.Applied[family] != "" {
				applied = store.data.Applied[family]
			}
			if _, err := tx.Exec(ctx, `UPDATE family.households SET revision=$2,applied_document_id=$3,updated_at=now() WHERE id=$1`, family, store.data.Revisions[family], applied); err != nil {
				return err
			}
		}
		return nil
	})
	return result, err
}

// ReadMessages returns the ordered, integrity-checked family history.
func (p *Postgres) ReadMessages(ctx context.Context, f string) ([]message.Message, error) {
	return runPostgres(ctx, p, f, func(s *Store) ([]message.Message, error) { return s.List(f), nil })
}

// ReadDocuments returns the authoritative document library.
func (p *Postgres) ReadDocuments(ctx context.Context, f string) (contract.DocumentLibrary, error) {
	return runPostgres(ctx, p, f, func(s *Store) (contract.DocumentLibrary, error) { return s.Documents(f), nil })
}

// Preview checks against the current applied document.
func (p *Postgres) Preview(ctx context.Context, f, subject, body string) (message.CheckResult, error) {
	return runPostgres(ctx, p, f, func(s *Store) (message.CheckResult, error) { return s.Check(f, subject, body), nil })
}

// ReadCareMonth projects the current applied rules.
func (p *Postgres) ReadCareMonth(ctx context.Context, f, month string) (contract.CareMonth, error) {
	return runPostgres(ctx, p, f, func(s *Store) (contract.CareMonth, error) { return s.CareMonth(f, month) })
}

// Send commits the message and replay identity together.
func (p *Postgres) Send(ctx context.Context, f, actor, key string, input message.Draft) (message.Message, error) {
	return runPostgres(ctx, p, f, func(s *Store) (message.Message, error) { return s.Send(ctx, f, actor, key, input) })
}

// SaveDocument commits an explicitly reviewed immutable version.
func (p *Postgres) SaveDocument(ctx context.Context, f, actor, key string, input contract.DocumentInput) (contract.DocumentResult, error) {
	return runPostgres(ctx, p, f, func(s *Store) (contract.DocumentResult, error) { return s.SaveDocument(ctx, f, actor, key, input) })
}

// ApplyDocument commits the applied reference and replay result together.
func (p *Postgres) ApplyDocument(ctx context.Context, f, actor, key, id string, input contract.ApplyDocumentInput) (contract.DocumentResult, error) {
	return runPostgres(ctx, p, f, func(s *Store) (contract.DocumentResult, error) { return s.ApplyDocument(ctx, f, actor, key, id, input) })
}
