package storage

import (
	"context"
	"crypto/sha256"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

const maxEventAttachments = 10

var ErrAttachmentLimit = errors.New("event attachment limit reached")

// EventAttachments lists only the attached files that the caller can open now.
func (s *Service) EventAttachments(ctx context.Context, p identity.Principal, event string) (out []contract.FileRecord, err error) {
	err = s.tx(ctx, p, func(tx pgx.Tx) error {
		rows, err := tx.Query(ctx, `SELECT `+accessColumns+` FROM storage.files f JOIN calendar.event_attachments a ON a.file_id=f.id `+accessJoin+
			` WHERE a.event_id=$1 AND a.family_id=$2::uuid::text AND f.status='ready' AND `+visible+` ORDER BY a.attached_at,f.id`, event, p.Group.ID, p.User.Id)
		if err != nil {
			return err
		}
		out, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (contract.FileRecord, error) { return scanAccess(row) })
		return err
	})
	return
}

// AttachToEvent links the caller's own ready file to an event and shares it read-only with the event's members.
// A repeated request changes nothing, so it cannot restore a share the owner has since stopped.
func (s *Service) AttachToEvent(ctx context.Context, p identity.Principal, event, id string) (f contract.FileRecord, err error) {
	if _, err := uuid.Parse(id); err != nil {
		return f, identity.ErrNotFound
	}
	err = s.tx(ctx, p, func(tx pgx.Tx) error {
		var exists bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM calendar.events WHERE family_id=$1 AND id=$2)`, p.Group.ID, event).Scan(&exists); err != nil {
			return err
		}
		if !exists {
			return identity.ErrNotFound
		}
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, "event-attachments:"+p.Group.ID+":"+event); err != nil {
			return err
		}
		var locked string
		if err := tx.QueryRow(ctx, `SELECT id::text FROM storage.files WHERE id=$1::uuid AND owner_id=$2 AND removed_at IS NULL FOR UPDATE`, id, p.User.Id).Scan(&locked); errors.Is(err, pgx.ErrNoRows) {
			return identity.ErrNotFound
		} else if err != nil {
			return err
		}
		if f, err = lookup(ctx, tx, p, id); err != nil {
			return err
		}
		if f.Status != "ready" {
			return ErrPending
		}
		var count int
		var attached bool
		if err := tx.QueryRow(ctx, `SELECT count(*),coalesce(bool_or(file_id=$3::uuid),false) FROM calendar.event_attachments WHERE family_id=$1 AND event_id=$2`, p.Group.ID, event, id).Scan(&count, &attached); err != nil {
			return err
		}
		if attached {
			return nil
		}
		if count >= maxEventAttachments {
			return ErrAttachmentLimit
		}
		if _, err := tx.Exec(ctx, `INSERT INTO calendar.event_attachments(family_id,event_id,file_id) VALUES($1,$2,$3::uuid)`, p.Group.ID, event, id); err != nil {
			return err
		}
		if err := shareWithMembers(ctx, tx, p, f, event); err != nil {
			return err
		}
		f, err = lookup(ctx, tx, p, id)
		return err
	})
	return
}

// shareWithMembers grants read access unless every current member of the event's group already has it.
func shareWithMembers(ctx context.Context, tx pgx.Tx, p identity.Principal, f contract.FileRecord, event string) error {
	if f.FamilyID != nil && *f.FamilyID == p.Group.ID {
		return nil
	}
	var shared bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM storage.file_shares WHERE file_id=$1::uuid AND group_id=$2::uuid) AND NOT EXISTS(SELECT 1 FROM identity.memberships m WHERE m.group_id=$2::uuid AND NOT EXISTS(SELECT 1 FROM storage.file_share_members sm WHERE sm.file_id=$1::uuid AND sm.group_id=m.group_id AND sm.user_id=m.user_id AND sm.membership_id=m.instance_id))`, f.ID, p.Group.ID).Scan(&shared); err != nil || shared {
		return err
	}
	if _, err := originalUploadName(ctx, tx, f); err != nil {
		return err
	}
	for _, statement := range []string{
		`DELETE FROM storage.file_shares WHERE file_id=$1::uuid AND group_id=$2::uuid`,
		`INSERT INTO storage.file_shares(file_id,group_id) VALUES($1::uuid,$2::uuid)`,
		`INSERT INTO storage.file_share_members(file_id,group_id,user_id,membership_id) SELECT $1::uuid,group_id,user_id,instance_id FROM identity.memberships WHERE group_id=$2::uuid`,
	} {
		if _, err := tx.Exec(ctx, statement, f.ID, p.Group.ID); err != nil {
			return err
		}
	}
	if _, err := tx.Exec(ctx, `UPDATE storage.files SET revision=$2,updated_at=now() WHERE id=$1::uuid`, f.ID, f.Revision+1); err != nil {
		return err
	}
	command := fmt.Sprintf("%x", sha256.Sum256([]byte("event-attachment\x00"+p.Group.ID+"\x00"+event)))
	_, err := tx.Exec(ctx, `INSERT INTO storage.file_commands(file_id,actor_id,command_key,body,revision) VALUES($1::uuid,$2,$3,jsonb_build_object('kind','event_attachment','groupId',$4::text,'eventId',$5::text),$6)`, f.ID, p.User.Id, command, p.Group.ID, event, f.Revision+1)
	return err
}
