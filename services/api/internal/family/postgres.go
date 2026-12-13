package family

import (
	"context"
	"errors"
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

// loader fills the part of a household snapshot that one operation reads.
type loader func(ctx context.Context, tx pgx.Tx, family string, data *state) error

func newState() state {
	return state{Version: 2, Entries: []entry{}, Documents: []storedDocument{}, Applied: map[string]string{}, Revisions: map[string]int{}}
}

func chain(loaders ...loader) loader {
	return func(ctx context.Context, tx pgx.Tx, family string, data *state) error {
		for _, load := range loaders {
			if err := load(ctx, tx, family, data); err != nil {
				return err
			}
		}
		return nil
	}
}

// authorize bounds the transaction and rechecks that the verified principal still belongs to the workspace.
func authorize(ctx context.Context, tx pgx.Tx, family string, lock bool) error {
	if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'`); err != nil {
		return err
	}
	principal, ok := identity.FromContext(ctx)
	if !ok {
		return nil
	}
	if principal.Group.ID != family {
		return identity.ErrNotFound
	}
	if lock {
		return identity.LockCollaboration(ctx, tx, principal.User.Id, family)
	}
	return identity.CheckCollaboration(ctx, tx, principal.User.Id, family)
}

// writePostgres loads the whole locked household, applies one command and commits only what it appended.
func writePostgres[T any](ctx context.Context, p *Postgres, family string, operation func(*Store) (T, error)) (result T, err error) {
	err = pgx.BeginFunc(ctx, p.pool, func(tx pgx.Tx) error {
		if err := authorize(ctx, tx, family, true); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, "INSERT INTO family.households(id) VALUES($1) ON CONFLICT DO NOTHING", family); err != nil {
			return err
		}
		before := newState()
		if err := chain(loadHouseholdLocked, loadMessages, loadDocuments, loadDocumentCommands, loadEvents(""), loadSwaps(allSwaps), loadCalendarCommands)(ctx, tx, family, &before); err != nil {
			return err
		}
		actors, err := calendarParents(ctx, tx, true)
		if err != nil {
			return err
		}
		store := &Store{data: before, parentActors: actors, persistState: func(state) error { return nil }}
		result, err = operation(store)
		if err != nil {
			return err
		}
		return commitHousehold(ctx, tx, family, before, store.data)
	})
	return result, err
}

// readPostgres answers from a consistent read-only snapshot holding no household lock and loading only what the read needs.
func readPostgres[T any](ctx context.Context, p *Postgres, family string, load loader, withActors bool, operation func(*Store) (T, error)) (result T, err error) {
	err = pgx.BeginTxFunc(ctx, p.pool, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		if err := authorize(ctx, tx, family, false); err != nil {
			return err
		}
		data := newState()
		if err := load(ctx, tx, family, &data); err != nil {
			return err
		}
		var actors map[contract.Parent]string
		if withActors {
			var err error
			if actors, err = calendarParents(ctx, tx, false); err != nil {
				return err
			}
		}
		result, err = operation(&Store{data: data, parentActors: actors, persistState: func(state) error { return nil }})
		return err
	})
	return result, err
}

func commitHousehold(ctx context.Context, tx pgx.Tx, family string, before, after state) error {
	for i, e := range after.Entries[len(before.Entries):] {
		m := e.Message
		if _, err := tx.Exec(ctx, `INSERT INTO communication.messages(family_id,command_key,payload_hash,id,sender,subject,body,check_result,previous_hash,hash,sent_at,position) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, family, e.Key, e.PayloadHash, m.ID, m.Sender, m.Subject, m.Body, m.Check, m.PreviousHash, m.Hash, m.SentAt, len(before.Entries)+i); err != nil {
			return err
		}
	}
	for i, d := range after.Documents[len(before.Documents):] {
		v := d.Document
		if _, err := tx.Exec(ctx, `INSERT INTO parenting.documents(family_id,id,kind,title,signed_date,source_text,rules,reviewed_at,reviewed_by,version,position) VALUES($1,$2,$3,$4,$5::date,$6,$7,$8,$9,$10,$11)`, family, v.ID, v.Kind, v.Title, v.SignedDate, v.SourceText, v.Rules, v.ReviewedAt, v.ReviewedBy, v.Version, len(before.Documents)+i); err != nil {
			return err
		}
	}
	for _, c := range after.Commands[len(before.Commands):] {
		if _, err := tx.Exec(ctx, `INSERT INTO family.document_commands(family_id,actor,command_key,operation,payload_hash,result) VALUES($1,$2,$3,$4,$5,$6)`, family, c.Actor, c.Key, c.Operation, c.PayloadHash, c.Result); err != nil {
			return err
		}
	}
	if err := persistCalendar(ctx, tx, family, before, after); err != nil {
		return err
	}
	if after.Revisions[family] == before.Revisions[family] && after.Applied[family] == before.Applied[family] {
		return nil
	}
	var applied any
	if after.Applied[family] != "" {
		applied = after.Applied[family]
	}
	_, err := tx.Exec(ctx, `UPDATE family.households SET revision=$2,applied_document_id=$3,updated_at=now() WHERE id=$1`, family, after.Revisions[family], applied)
	return err
}

func loadHousehold(lock string) loader {
	return func(ctx context.Context, tx pgx.Tx, family string, data *state) error {
		var applied *string
		var revision int
		err := tx.QueryRow(ctx, "SELECT applied_document_id,revision FROM family.households WHERE id=$1"+lock, family).Scan(&applied, &revision)
		if errors.Is(err, pgx.ErrNoRows) && lock == "" {
			return nil
		}
		if err != nil {
			return err
		}
		data.Revisions[family] = revision
		if applied != nil {
			data.Applied[family] = *applied
		}
		return nil
	}
}

var (
	loadHouseholdLocked = loadHousehold(" FOR UPDATE")
	loadHouseholdShared = loadHousehold("")
)

func loadMessages(ctx context.Context, tx pgx.Tx, family string, data *state) error {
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
	previous := ""
	for _, e := range entries {
		hash, err := hashEntry(e)
		if err != nil || hash != e.Message.Hash || e.Message.PreviousHash != previous {
			return fmt.Errorf("message integrity check rejected history")
		}
		previous = e.Message.Hash
	}
	data.Entries = entries
	return nil
}

const documentColumns = `SELECT id,kind,title,signed_date::text,source_text,rules,reviewed_at,reviewed_by,version FROM parenting.documents WHERE family_id=$1`

func collectDocuments(ctx context.Context, tx pgx.Tx, family, extra string, args ...any) ([]storedDocument, error) {
	rows, err := tx.Query(ctx, documentColumns+extra+` ORDER BY position`, append([]any{family}, args...)...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (storedDocument, error) {
		d := storedDocument{Family: family}
		err := row.Scan(&d.Document.ID, &d.Document.Kind, &d.Document.Title, &d.Document.SignedDate, &d.Document.SourceText, &d.Document.Rules, &d.Document.ReviewedAt, &d.Document.ReviewedBy, &d.Document.Version)
		return d, err
	})
}

func loadDocuments(ctx context.Context, tx pgx.Tx, family string, data *state) (err error) {
	data.Documents, err = collectDocuments(ctx, tx, family, "")
	return err
}

// loadApplied needs the household loaded first so it knows which version is applied.
func loadApplied(ctx context.Context, tx pgx.Tx, family string, data *state) (err error) {
	id := data.Applied[family]
	if id == "" {
		return nil
	}
	data.Documents, err = collectDocuments(ctx, tx, family, ` AND id=$2`, id)
	return err
}

func loadDocumentCommands(ctx context.Context, tx pgx.Tx, family string, data *state) error {
	rows, err := tx.Query(ctx, `SELECT actor,command_key,operation,payload_hash,result FROM family.document_commands WHERE family_id=$1`, family)
	if err != nil {
		return err
	}
	data.Commands, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (documentCommand, error) {
		c := documentCommand{Family: family}
		err := row.Scan(&c.Actor, &c.Key, &c.Operation, &c.PayloadHash, &c.Result)
		return c, err
	})
	return err
}

// Reads load only the tables they answer from; the narrow scopes below are each pinned by TestPostgresReads*.
var (
	messagesScope = loadMessages
	libraryScope  = chain(loadHouseholdShared, loadDocuments)
	appliedScope  = chain(loadHouseholdShared, loadApplied)
	careScope     = chain(loadHouseholdShared, loadApplied, loadSwaps(openSwaps))
)

// ReadMessages returns the ordered, integrity-checked family history.
func (p *Postgres) ReadMessages(ctx context.Context, f string) ([]message.Message, error) {
	return readPostgres(ctx, p, f, messagesScope, false, func(s *Store) ([]message.Message, error) { return s.List(f), nil })
}

// ReadDocuments returns the authoritative document library.
func (p *Postgres) ReadDocuments(ctx context.Context, f string) (contract.DocumentLibrary, error) {
	return readPostgres(ctx, p, f, libraryScope, false, func(s *Store) (contract.DocumentLibrary, error) { return s.Documents(f), nil })
}

// Preview checks against the current applied document.
func (p *Postgres) Preview(ctx context.Context, f, subject, body string) (message.CheckResult, error) {
	return readPostgres(ctx, p, f, appliedScope, false, func(s *Store) (message.CheckResult, error) { return s.Check(f, subject, body), nil })
}

// ReadCareMonth projects the current applied rules.
func (p *Postgres) ReadCareMonth(ctx context.Context, f, month string) (contract.CareMonth, error) {
	return readPostgres(ctx, p, f, careScope, false, func(s *Store) (contract.CareMonth, error) { return s.CareMonth(f, month) })
}

// Send commits the message and replay identity together.
func (p *Postgres) Send(ctx context.Context, f, actor, key string, input message.Draft) (message.Message, error) {
	return writePostgres(ctx, p, f, func(s *Store) (message.Message, error) { return s.Send(ctx, f, actor, key, input) })
}

// SaveDocument commits an explicitly reviewed immutable version.
func (p *Postgres) SaveDocument(ctx context.Context, f, actor, key string, input contract.DocumentInput) (contract.DocumentResult, error) {
	return writePostgres(ctx, p, f, func(s *Store) (contract.DocumentResult, error) { return s.SaveDocument(ctx, f, actor, key, input) })
}

// ApplyDocument commits the applied reference and replay result together.
func (p *Postgres) ApplyDocument(ctx context.Context, f, actor, key, id string, input contract.ApplyDocumentInput) (contract.DocumentResult, error) {
	return writePostgres(ctx, p, f, func(s *Store) (contract.DocumentResult, error) { return s.ApplyDocument(ctx, f, actor, key, id, input) })
}
