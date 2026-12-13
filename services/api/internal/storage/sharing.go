package storage

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

// Legacy grants bind exact membership instances; an explicitly chosen family docket follows its current parents.
const accessJoin = ` JOIN identity.groups src ON src.id=f.group_id
 LEFT JOIN storage.file_shares s ON s.file_id=f.id AND s.group_id=$2::uuid
 AND EXISTS(SELECT 1 FROM identity.groups target JOIN identity.memberships m ON m.group_id=target.id WHERE target.id=s.group_id AND m.user_id=$3 AND (target.kind='family_setup' OR EXISTS(SELECT 1 FROM storage.file_share_members sm WHERE sm.file_id=s.file_id AND sm.group_id=s.group_id AND sm.user_id=m.user_id AND sm.membership_id=m.instance_id)))
 AND EXISTS(SELECT 1 FROM identity.groups target JOIN identity.memberships o ON o.group_id=target.id WHERE target.id=s.group_id AND o.user_id=f.owner_id AND (target.kind='family_setup' OR EXISTS(SELECT 1 FROM storage.file_share_members sm WHERE sm.file_id=s.file_id AND sm.group_id=s.group_id AND sm.user_id=o.user_id AND sm.membership_id=o.instance_id))) `
const visible = ` f.removed_at IS NULL AND (f.owner_id=$3 OR (f.status='ready' AND (s.file_id IS NOT NULL OR (src.kind='family_setup' AND f.group_id=$2::uuid)))) `
const accessColumns = `f.id::text,f.group_id::text,f.owner_id,f.name,f.content_type,f.size,f.checksum,f.status,f.created_at,f.revision,
 (f.owner_id=$3 OR coalesce(s.can_edit,false)),(f.owner_id=$3 OR coalesce(s.can_delete,false)),
 CASE WHEN src.kind='family_setup' THEN f.group_id::text ELSE NULL END`

func scanAccess(row pgx.Row, extra ...any) (f contract.FileRecord, err error) {
	var created time.Time
	err = row.Scan(append([]any{&f.ID, &f.GroupID, &f.OwnerID, &f.Name, &f.ContentType, &f.Size, &f.Checksum, &f.Status, &created, &f.Revision, &f.CanEdit, &f.CanDelete, &f.FamilyID}, extra...)...)
	f.CreatedAt = created.UTC().Format(time.RFC3339Nano)
	return

}

// Shares reveals grant destinations only to the item's owner.
func (s *Service) Shares(ctx context.Context, p identity.Principal, id string) (out []contract.FileShare, err error) {
	out = []contract.FileShare{}
	err = s.tx(ctx, p, func(tx pgx.Tx) error {
		f, err := lookup(ctx, tx, p, id)
		if err != nil {
			return err
		}
		if f.OwnerID != p.User.Id {
			return identity.ErrNotFound
		}
		rows, err := tx.Query(ctx, `SELECT g.id::text,g.name,s.can_edit,s.can_delete FROM storage.file_shares s JOIN identity.groups g ON g.id=s.group_id JOIN identity.memberships m ON m.group_id=g.id AND m.user_id=$2 AND EXISTS(SELECT 1 FROM storage.file_share_members sm WHERE sm.file_id=s.file_id AND sm.group_id=s.group_id AND sm.user_id=m.user_id AND sm.membership_id=m.instance_id) WHERE s.file_id=$1::uuid ORDER BY g.name,g.id`, id, p.User.Id)
		if err != nil {
			return err
		}
		out, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (v contract.FileShare, e error) {
			e = row.Scan(&v.GroupId, &v.GroupName, &v.CanEdit, &v.CanDelete)
			return
		})
		return err
	})
	return
}

// Manage atomically records the effect and original result; replay never repeats a grant.
func (s *Service) Manage(ctx context.Context, p identity.Principal, id string, in contract.FileCommand, command string) (out contract.FileCommandResult, err error) {
	if _, err := uuid.Parse(id); err != nil {
		return out, identity.ErrNotFound
	}
	if command == "" || len(command) > 128 || in.ExpectedRevision < 1 {
		return out, identity.ErrInvalid
	}
	switch in.Action {
	case "share", "revoke":
		if in.GroupId == nil || in.Name != nil {
			return out, identity.ErrInvalid
		}
		if _, err := uuid.Parse(*in.GroupId); err != nil {
			return out, identity.ErrInvalid
		}
		if in.Action == "revoke" && (in.CanEdit != nil || in.CanDelete != nil) {
			return out, identity.ErrInvalid
		}
	case "rename":
		if in.Name == nil || strings.TrimSpace(*in.Name) == "" || len([]rune(*in.Name)) > 200 || in.GroupId != nil || in.CanEdit != nil || in.CanDelete != nil {
			return out, identity.ErrInvalid
		}
	case "remove":
		if in.Name != nil || in.GroupId != nil || in.CanEdit != nil || in.CanDelete != nil {
			return out, identity.ErrInvalid
		}
	default:
		return out, identity.ErrInvalid
	}
	command = fmt.Sprintf("%x", sha256.Sum256([]byte(p.Group.ID+"\x00"+command)))
	body, _ := json.Marshal(struct {
		ScopeGroupID string               `json:"scopeGroupId"`
		Input        contract.FileCommand `json:"input"`
	}{p.Group.ID, in})
	err = s.tx(ctx, p, func(tx pgx.Tx) error {
		// Serialize all commands for this file, including revocation and replay.
		var locked string
		if err := tx.QueryRow(ctx, `SELECT id::text FROM storage.files WHERE id=$1::uuid AND (owner_id=$2 OR EXISTS(SELECT 1 FROM storage.file_shares WHERE file_id=$1::uuid AND group_id=$3::uuid) OR EXISTS(SELECT 1 FROM storage.file_commands WHERE file_id=$1::uuid AND actor_id=$2 AND command_key=$4)) FOR UPDATE`, id, p.User.Id, p.Group.ID, command).Scan(&locked); errors.Is(err, pgx.ErrNoRows) {
			return identity.ErrNotFound
		} else if err != nil {
			return err
		}
		var same bool
		err := tx.QueryRow(ctx, `SELECT body=$4::jsonb,revision FROM storage.file_commands WHERE file_id=$1::uuid AND actor_id=$2 AND command_key=$3`, id, p.User.Id, command, string(body)).Scan(&same, &out.Revision)
		if err == nil {
			if !same {
				return identity.ErrConflict
			}
			return nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		f, err := lookup(ctx, tx, p, id)
		if err != nil {
			return err
		}
		owner := f.OwnerID == p.User.Id
		if (in.Action == "share" || in.Action == "revoke") && !owner {
			return identity.ErrNotFound
		}
		if in.Action == "rename" && !f.CanEdit {
			return identity.ErrNotFound
		}
		if in.Action == "remove" && !f.CanDelete {
			return identity.ErrNotFound
		}
		if f.Revision != in.ExpectedRevision {
			return identity.ErrConflict
		}
		if _, err := originalUploadName(ctx, tx, f); err != nil {
			return err
		}

		switch in.Action {
		case "share":
			if f.Status != "ready" {
				return ErrPending
			}
			if err := identity.LockMembership(ctx, tx, p.User.Id, *in.GroupId); err != nil {
				return err
			}
			edit, remove := in.CanEdit != nil && *in.CanEdit, in.CanDelete != nil && *in.CanDelete
			var targetKind string
			if err := tx.QueryRow(ctx, `SELECT kind FROM identity.groups WHERE id=$1::uuid`, *in.GroupId).Scan(&targetKind); err != nil {
				return err
			}
			if targetKind == identity.FamilySetupKind && (edit || remove) {
				return identity.ErrInvalid
			}
			_, err = tx.Exec(ctx, `INSERT INTO storage.file_shares(file_id,group_id,can_edit,can_delete) VALUES($1::uuid,$2::uuid,$3,$4) ON CONFLICT(file_id,group_id) DO UPDATE SET can_edit=excluded.can_edit,can_delete=excluded.can_delete,granted_at=clock_timestamp()`, id, *in.GroupId, edit, remove)

			if err == nil {
				_, err = tx.Exec(ctx, `DELETE FROM storage.file_share_members WHERE file_id=$1::uuid AND group_id=$2::uuid`, id, *in.GroupId)
			}
			if err == nil {
				_, err = tx.Exec(ctx, `INSERT INTO storage.file_share_members(file_id,group_id,user_id,membership_id) SELECT $1::uuid,group_id,user_id,instance_id FROM identity.memberships WHERE group_id=$2::uuid`, id, *in.GroupId)
			}
		case "revoke":
			if f.FamilyID != nil && *f.FamilyID == *in.GroupId {
				return identity.ErrInvalid
			}
			_, err = tx.Exec(ctx, `DELETE FROM storage.file_shares WHERE file_id=$1::uuid AND group_id=$2::uuid`, id, *in.GroupId)
		case "rename":
			_, err = tx.Exec(ctx, `UPDATE storage.files SET name=$2 WHERE id=$1::uuid`, id, strings.TrimSpace(*in.Name))
		case "remove":
			_, err = tx.Exec(ctx, `UPDATE storage.files SET removed_at=now() WHERE id=$1::uuid`, id)
		}
		if err != nil {
			return err
		}
		out.Revision = f.Revision + 1
		if _, err = tx.Exec(ctx, `UPDATE storage.files SET revision=$2,updated_at=now() WHERE id=$1::uuid`, id, out.Revision); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO storage.file_commands(file_id,actor_id,command_key,body,revision) VALUES($1::uuid,$2,$3,$4::jsonb,$5)`, id, p.User.Id, command, string(body), out.Revision)
		return err
	})
	return
}
