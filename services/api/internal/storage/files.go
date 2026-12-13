package storage

import (
	"context"
	"encoding/base64"
	"errors"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"strings"
	"time"
)

const downloadLease = 10 * time.Minute

var (
	ErrPending  = errors.New("upload incomplete")
	ErrMismatch = errors.New("uploaded object differs from declared file")
)

// Ticket grants a short-lived write to one checksum-bound object.
type Ticket struct {
	URL     string
	Headers map[string]string
}

// Object describes the authoritative uploaded bytes.
type Object struct {
	Size                                int64
	ContentType, Checksum, DetectedType string
	Encrypted                           bool
}

// Objects supplies only the object operations required by authenticated file journeys.
type Objects interface {
	Upload(context.Context, string, string, int64, string) (Ticket, error)
	Head(context.Context, string) (Object, error)
	Download(context.Context, string, string) (string, error)
}

// Service binds all objects to current group membership.
type Service struct {
	pool     *pgxpool.Pool
	objects  Objects
	pageSize int
}

// New shares the bounded application pool.
func New(pool *pgxpool.Pool, objects Objects) *Service {
	return &Service{pool: pool, objects: objects, pageSize: defaultPageSize}
}

const columns = `id::text,group_id::text,owner_id,name,content_type,size,checksum,status,created_at,revision`

func scan(row pgx.Row) (f contract.FileRecord, err error) {
	var created time.Time
	err = row.Scan(&f.ID, &f.GroupID, &f.OwnerID, &f.Name, &f.ContentType, &f.Size, &f.Checksum, &f.Status, &created, &f.Revision)
	f.CanEdit, f.CanDelete = true, true
	f.CreatedAt = created.UTC().Format(time.RFC3339Nano)
	return
}

// originalUploadName preserves reservation replay when the display name changes.
func originalUploadName(ctx context.Context, tx pgx.Tx, f contract.FileRecord) (name string, err error) {
	_, err = tx.Exec(ctx, `INSERT INTO storage.file_commands(file_id,actor_id,command_key,body,revision,created_at) VALUES($1::uuid,$2,'upload_metadata',jsonb_build_object('kind','upload_metadata','name',$3::text),1,$4::timestamptz) ON CONFLICT DO NOTHING`, f.ID, f.OwnerID, f.Name, f.CreatedAt)
	if err != nil {
		return "", err
	}
	err = tx.QueryRow(ctx, `SELECT body->>'name' FROM storage.file_commands WHERE file_id=$1::uuid AND actor_id=$2 AND command_key='upload_metadata'`, f.ID, f.OwnerID).Scan(&name)
	return
}

func key(f contract.FileRecord) string { return "groups/" + f.GroupID + "/files/" + f.ID }
func (s *Service) tx(ctx context.Context, p identity.Principal, run func(pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'`); err != nil {
			return err
		}
		if err := identity.LockMembership(ctx, tx, p.User.Id, p.Group.ID); err != nil {
			return err
		}
		return run(tx)
	})
}
func lookup(ctx context.Context, tx pgx.Tx, p identity.Principal, id string) (contract.FileRecord, error) {
	if _, err := uuid.Parse(id); err != nil {
		return contract.FileRecord{}, identity.ErrNotFound
	}
	f, err := scanAccess(tx.QueryRow(ctx, `SELECT `+accessColumns+` FROM storage.files f `+accessJoin+` WHERE f.id=$1::uuid AND `+visible, id, p.Group.ID, p.User.Id))
	if errors.Is(err, pgx.ErrNoRows) {
		return f, identity.ErrNotFound
	}
	return f, err
}
func (s *Service) ticket(ctx context.Context, f contract.FileRecord) (out contract.FileUpload, err error) {
	out.File = f
	out.Headers = map[string]string{}
	if f.Status == "ready" {
		return out, nil
	}
	ticket, err := s.objects.Upload(ctx, key(f), f.ContentType, f.Size, f.Checksum)
	if err != nil {
		return out, err
	}
	out.UploadURL = ticket.URL
	out.Headers = ticket.Headers
	return out, nil
}

// Prepare reserves immutable bytes and ownership, then signs the declared upload.
func (s *Service) Prepare(ctx context.Context, p identity.Principal, input contract.FileInput, command string) (out contract.FileUpload, err error) {
	input.Name = strings.TrimSpace(input.Name)
	digest, e := base64.StdEncoding.DecodeString(input.Checksum)
	allowed := map[string]bool{"application/pdf": true, "image/png": true, "image/jpeg": true, "text/plain": true}
	if input.Name == "" || len([]rune(input.Name)) > 200 || !allowed[string(input.ContentType)] || input.Size < 1 || input.Size > 10485760 || e != nil || len(digest) != 32 || command == "" || len(command) > 128 {
		return out, identity.ErrInvalid
	}
	p, err = s.destination(ctx, p, input.FamilyID)
	if err != nil {
		return out, err
	}
	var f contract.FileRecord
	err = s.tx(ctx, p, func(tx pgx.Tx) error {
		var user string
		if err := tx.QueryRow(ctx, `SELECT id FROM identity.users WHERE id=$1 FOR UPDATE`, p.User.Id).Scan(&user); err != nil {
			return err
		}
		var priorGroup string
		priorErr := tx.QueryRow(ctx, `SELECT group_id::text FROM storage.files WHERE owner_id=$1 AND command_key=$2 ORDER BY created_at LIMIT 1`, p.User.Id, command).Scan(&priorGroup)
		if priorErr != nil && !errors.Is(priorErr, pgx.ErrNoRows) {
			return priorErr
		}
		if priorErr == nil && priorGroup != p.Group.ID {
			return identity.ErrConflict
		}
		var removed bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM storage.files WHERE group_id=$1::uuid AND owner_id=$2 AND command_key=$3 AND removed_at IS NOT NULL)`, p.Group.ID, p.User.Id, command).Scan(&removed); err != nil {
			return err
		}
		if removed {
			return identity.ErrNotFound
		}
		var err error
		f, err = scan(tx.QueryRow(ctx, `SELECT `+columns+` FROM storage.files WHERE group_id=$1::uuid AND owner_id=$2 AND command_key=$3 AND removed_at IS NULL`, p.Group.ID, p.User.Id, command))
		if errors.Is(err, pgx.ErrNoRows) {
			var count int
			if err := tx.QueryRow(ctx, `SELECT count(*) FROM storage.files WHERE owner_id=$1`, p.User.Id).Scan(&count); err != nil {
				return err
			}
			if count >= 100 {
				return identity.ErrLimit
			}
			id, generateErr := uuid.NewV7()
			if generateErr != nil {
				return generateErr
			}
			f, err = scan(tx.QueryRow(ctx, `INSERT INTO storage.files(id,group_id,owner_id,name,content_type,size,checksum,command_key) VALUES($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8) RETURNING `+columns, id.String(), p.Group.ID, p.User.Id, input.Name, string(input.ContentType), input.Size, input.Checksum, command))
		}
		if err != nil {
			return err
		}
		originalName, e := originalUploadName(ctx, tx, f)
		if e != nil {
			return e
		}
		if originalName != input.Name || f.ContentType != string(input.ContentType) || f.Size != input.Size || f.Checksum != input.Checksum {
			return identity.ErrConflict
		}
		return nil
	})
	if err != nil {
		return out, err
	}
	if p.Group.Kind != nil && *p.Group.Kind == identity.FamilySetupKind {
		id := p.Group.ID
		f.FamilyID = &id
	}
	return s.ticket(ctx, f)
}

// Retry renews only the original uploader's still-pending immutable upload.
func (s *Service) Retry(ctx context.Context, p identity.Principal, id string) (out contract.FileUpload, err error) {
	var f contract.FileRecord
	err = s.tx(ctx, p, func(tx pgx.Tx) error {
		var err error
		f, err = lookup(ctx, tx, p, id)
		if err != nil {
			return err
		}
		if f.OwnerID != p.User.Id {
			return identity.ErrNotFound
		}
		if f.Status != "ready" && f.FamilyID != nil {
			if err := lockFamilyDestination(ctx, tx, p.User.Id, *f.FamilyID); err != nil {
				return err
			}
		}
		if f.Status != "pending" {
			return identity.ErrConflict
		}
		return nil
	})
	if err != nil {
		return out, err
	}
	return s.ticket(ctx, f)
}

// Complete checks real object size/type/checksum before making it ready for explicit sharing.
func (s *Service) Complete(ctx context.Context, p identity.Principal, id string) (f contract.FileRecord, err error) {
	err = s.tx(ctx, p, func(tx pgx.Tx) error {
		var err error
		f, err = lookup(ctx, tx, p, id)
		if err != nil {
			return err
		}
		if f.OwnerID != p.User.Id {
			return identity.ErrNotFound
		}
		if f.Status != "ready" && f.FamilyID != nil {
			if err := lockFamilyDestination(ctx, tx, p.User.Id, *f.FamilyID); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil || f.Status == "ready" {
		return f, err
	}
	object, err := s.objects.Head(ctx, key(f))
	if err != nil {
		return f, err
	}
	if object.Size != f.Size || object.ContentType != f.ContentType || object.Checksum != f.Checksum || !object.Encrypted || object.DetectedType != f.ContentType {
		return f, ErrMismatch
	}
	err = s.tx(ctx, p, func(tx pgx.Tx) error {
		var err error
		f, err = lookup(ctx, tx, p, id)
		if err != nil {
			return err
		}
		if f.OwnerID != p.User.Id {
			return identity.ErrNotFound
		}
		if f.Status != "ready" && f.FamilyID != nil {
			if err := lockFamilyDestination(ctx, tx, p.User.Id, *f.FamilyID); err != nil {
				return err
			}
		}
		_, err = tx.Exec(ctx, `UPDATE storage.files SET status='ready',updated_at=now() WHERE id=$1::uuid AND owner_id=$2 AND removed_at IS NULL`, id, p.User.Id)
		return err
	})
	if err == nil {
		f.Status = "ready"
	}
	return
}

// Link rechecks membership and issues a ten-minute read lease only for ready bytes.
func (s *Service) Link(ctx context.Context, p identity.Principal, id, disposition string) (out contract.FileLink, err error) {
	if disposition != "inline" && disposition != "attachment" {
		return out, identity.ErrInvalid
	}
	var f contract.FileRecord
	err = s.tx(ctx, p, func(tx pgx.Tx) error {
		var err error
		f, err = lookup(ctx, tx, p, id)
		if err != nil {
			return err
		}
		if f.Status != "ready" {
			return ErrPending
		}
		return nil
	})
	if err != nil {
		return out, err
	}
	out.URL, err = s.objects.Download(ctx, key(f), disposition)
	if err != nil {
		return contract.FileLink{}, err
	}
	// Signing is external I/O; reauthorise before disclosing the resulting lease.
	err = s.tx(ctx, p, func(tx pgx.Tx) error { _, err := lookup(ctx, tx, p, id); return err })
	if err != nil {
		return contract.FileLink{}, err
	}
	out.ExpiresIn = int(downloadLease / time.Second)
	return
}

// List pages the personal library and explicitly shared files in the active workspace.
func (s *Service) List(ctx context.Context, p identity.Principal, q Query) (out contract.FilePage, err error) {
	out.Files = []contract.FileRecord{}
	if q.Scope != "" && q.Scope != "personal" || q.Scope != "" && q.FamilyID != "" {
		return out, identity.ErrInvalid
	}
	var familyID *string
	if q.FamilyID != "" {
		familyID = &q.FamilyID
	}
	if q.Scope != "" || familyID != nil {
		p, err = s.destination(ctx, p, familyID)
		if err != nil {
			return out, err
		}
	}
	sql, args, err := listSQL(q, p.Group.ID, p.User.Id, s.pageSize+1)
	if err != nil {
		return out, err
	}
	var keys []string
	err = s.tx(ctx, p, func(tx pgx.Tx) error {
		keys = keys[:0]
		rows, err := tx.Query(ctx, sql, args...)
		if err != nil {
			return err
		}
		out.Files, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (contract.FileRecord, error) {
			var key string
			f, err := scanAccess(row, &key)
			keys = append(keys, key)
			return f, err
		})
		return err
	})
	if err != nil {
		return out, err
	}
	if len(out.Files) > s.pageSize {
		out.Files = out.Files[:s.pageSize]
		last := s.pageSize - 1
		out.NextCursor = cursor{Sort: withDefault(q.Sort, "date"), Order: withDefault(q.Order, "desc"), Value: keys[last], ID: out.Files[last].ID}.encode()
	}
	return out, nil
}

func withDefault(value, fallback string) string {
	if value == "" {
		return fallback
	}
	return value
}
