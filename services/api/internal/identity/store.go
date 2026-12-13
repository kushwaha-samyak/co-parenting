package identity

import (
	"context"
	"errors"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"net/mail"
	"strings"
	"time"
)

var (
	ErrNotFound = errors.New("group or invitation unavailable")
	ErrInvalid  = errors.New("invalid identity input")
	ErrConflict = errors.New("group command conflict")
	ErrLimit    = errors.New("development workspace limit reached")
)

// Principal carries only server-verified identity and current membership.
type Principal struct {
	Name    string
	Picture string
	User    contract.User
	Group   contract.Group
}
type contextKey struct{}

// WithPrincipal binds verified identity to a request without trusting headers.
func WithPrincipal(ctx context.Context, p Principal) context.Context {
	return context.WithValue(ctx, contextKey{}, p)
}

// FromContext returns the verified request identity.
func FromContext(ctx context.Context) (Principal, bool) {
	p, ok := ctx.Value(contextKey{}).(Principal)
	return p, ok
}

// Store owns Google user registration and explicitly accepted sharing.
type Store struct{ pool *pgxpool.Pool }

// New uses the shared bounded application pool.
func New(pool *pgxpool.Pool) *Store { return &Store{pool: pool} }
func emailAddress(email string) (string, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	parsed, err := mail.ParseAddress(email)
	if err != nil || parsed.Address != email || len(email) > 254 {
		return "", ErrInvalid
	}
	return email, nil
}
func newID() (string, error) { v, err := uuid.NewV7(); return v.String(), err }
func transaction(ctx context.Context, pool *pgxpool.Pool, run func(pgx.Tx) error) error {
	return familySetupError(pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'`); err != nil {
			return err
		}
		return run(tx)
	}))
}

// LockMembership keeps revocation from racing an authorized database commit.
func LockMembership(ctx context.Context, tx pgx.Tx, user, group string) error {
	return membership(ctx, tx, user, group, " FOR SHARE")
}

// CheckMembership verifies current membership inside a read-only snapshot, where row locks are unavailable.
func CheckMembership(ctx context.Context, tx pgx.Tx, user, group string) error {
	return membership(ctx, tx, user, group, "")
}

func membership(ctx context.Context, tx pgx.Tx, user, group, lock string) error {
	if _, err := uuid.Parse(group); err != nil {
		return ErrNotFound
	}
	var found string
	err := tx.QueryRow(ctx, `SELECT user_id FROM identity.memberships WHERE group_id=$1::uuid AND user_id=$2`+lock, group, user).Scan(&found)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}
func groupFor(ctx context.Context, tx pgx.Tx, user, id string) (g contract.Group, err error) {
	if err = LockMembership(ctx, tx, user, id); err != nil {
		return g, err
	}
	var kind string
	err = tx.QueryRow(ctx, `SELECT id::text,name,owner_id,kind FROM identity.groups WHERE id=$1::uuid`, id).Scan(&g.ID, &g.Name, &g.OwnerID, &kind)
	setGroupKind(&g, kind)
	return
}
func groupOwner(ctx context.Context, tx pgx.Tx, user, id string) (name string, err error) {
	if _, err := uuid.Parse(id); err != nil {
		return "", ErrNotFound
	}
	err = tx.QueryRow(ctx, `SELECT name FROM identity.groups WHERE id=$1::uuid AND owner_id=$2 FOR UPDATE`, id, user).Scan(&name)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", ErrNotFound
	}
	return name, err
}
func addMember(ctx context.Context, tx pgx.Tx, group, actor, user string) error {
	inserted, err := tx.Exec(ctx, `INSERT INTO identity.memberships(group_id,user_id) VALUES($1::uuid,$2) ON CONFLICT DO NOTHING`, group, user)
	if err != nil {
		return err
	}
	if inserted.RowsAffected() > 0 {
		_, err = tx.Exec(ctx, `INSERT INTO identity.membership_events(group_id,actor_id,user_id,action) VALUES($1::uuid,$2,$3,'joined')`, group, actor, user)
	}
	return err
}

var errNeedsRegistration = errors.New("user requires registration")

// Resolve registers a new user privately and checks the requested group on every request.
func (s *Store) Resolve(ctx context.Context, subject, email, requested string) (Principal, error) {
	email, err := emailAddress(email)
	if err != nil || subject == "" || len(subject) > 128 {
		return Principal{}, ErrInvalid
	}
	if requested != "" {
		if _, err := uuid.Parse(requested); err != nil {
			return Principal{}, ErrNotFound
		}
	}
	p, err := s.lookup(ctx, subject, email, requested)
	if errors.Is(err, errNeedsRegistration) {
		return s.register(ctx, subject, email, requested)
	}
	return p, err
}

// lookup is the read-only path for the common case of an already registered user.
func (s *Store) lookup(ctx context.Context, subject, email, requested string) (p Principal, err error) {
	var storedEmail string
	var groupID, groupName, ownerID, kind *string
	var member bool
	err = s.pool.QueryRow(ctx, `SELECT u.id,u.email,g.id::text,g.name,g.owner_id,m.user_id IS NOT NULL,g.kind FROM identity.users u LEFT JOIN identity.groups g ON g.id=COALESCE(NULLIF($2,'')::uuid,u.default_group_id) LEFT JOIN identity.memberships m ON m.group_id=g.id AND m.user_id=u.id WHERE u.id=$1`, subject, requested).Scan(&p.User.Id, &storedEmail, &groupID, &groupName, &ownerID, &member, &kind)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return p, errNeedsRegistration
	case err != nil:
		return p, err
	case storedEmail != email || (groupID == nil && requested == ""):
		return p, errNeedsRegistration
	case groupID == nil || !member:
		return p, ErrNotFound
	}
	p.User.Email = storedEmail
	p.Group = contract.Group{ID: *groupID, Name: *groupName, OwnerID: *ownerID}
	setGroupKind(&p.Group, *kind)
	return p, nil
}

func (s *Store) register(ctx context.Context, subject, email, requested string) (p Principal, err error) {
	err = transaction(ctx, s.pool, func(tx pgx.Tx) error {
		// Serialize the verified subject before checking its separate unique email key.
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,713122026))`, subject); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `INSERT INTO identity.users(id,email) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET email=EXCLUDED.email,updated_at=now()`, subject, email); err != nil {
			return err
		}
		var defaultGroup *string
		if err := tx.QueryRow(ctx, `SELECT id,email,default_group_id::text FROM identity.users WHERE id=$1 FOR UPDATE`, subject).Scan(&p.User.Id, &p.User.Email, &defaultGroup); err != nil {
			return err
		}
		if defaultGroup == nil {
			id, err := newID()
			if err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, `INSERT INTO identity.groups(id,owner_id,name,command_key) VALUES($1::uuid,$2,'My workspace','default')`, id, subject); err != nil {
				return err
			}
			if err := addMember(ctx, tx, id, subject, subject); err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, `UPDATE identity.users SET default_group_id=$2::uuid,updated_at=now() WHERE id=$1`, subject, id); err != nil {
				return err
			}
			defaultGroup = &id
		}
		if requested == "" {
			requested = *defaultGroup
		}
		p.Group, err = groupFor(ctx, tx, subject, requested)
		return err
	})
	return
}

// Groups returns the caller's groups, never another user's directory.
func (s *Store) Groups(ctx context.Context, user string) ([]contract.Group, error) {
	rows, err := s.pool.Query(ctx, `SELECT g.id::text,g.name,g.owner_id,g.kind FROM identity.groups g JOIN identity.memberships m ON m.group_id=g.id WHERE m.user_id=$1 ORDER BY g.created_at,g.id LIMIT 100`, user)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (g contract.Group, err error) {
		var kind string
		err = row.Scan(&g.ID, &g.Name, &g.OwnerID, &kind)
		setGroupKind(&g, kind)
		return
	})
}

// CreateGroup creates one owned workspace per stable command key.
func (s *Store) CreateGroup(ctx context.Context, user, name, key string) (contract.Group, error) {
	return s.createGroup(ctx, user, name, key, "workspace")
}

// CreateFamilySetup records a separate restricted two-parent setup, without granting authority.
func (s *Store) CreateFamilySetup(ctx context.Context, user, name, key string) (contract.Group, error) {
	return s.createGroup(ctx, user, name, key, FamilySetupKind)
}

func (s *Store) createGroup(ctx context.Context, user, name, key, kind string) (g contract.Group, err error) {
	prefix := "create:"
	if kind == FamilySetupKind {
		prefix = "family:"
	}
	name = strings.TrimSpace(name)
	if name == "" || len([]rune(name)) > 120 || key == "" || len(key) > 128 {
		return g, ErrInvalid
	}
	err = transaction(ctx, s.pool, func(tx pgx.Tx) error {
		var found string
		if err := tx.QueryRow(ctx, `SELECT id FROM identity.users WHERE id=$1 FOR UPDATE`, user).Scan(&found); err != nil {
			return err
		}
		err := tx.QueryRow(ctx, `SELECT id::text,name,owner_id FROM identity.groups WHERE owner_id=$1 AND command_key=$2`, user, prefix+key).Scan(&g.ID, &g.Name, &g.OwnerID)
		if err == nil {
			setGroupKind(&g, kind)
			if g.Name != name {
				return ErrConflict
			}
			return nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		var count int
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM identity.memberships WHERE user_id=$1`, user).Scan(&count); err != nil {
			return err
		}
		if count >= 100 {
			return ErrLimit
		}
		id, err := newID()
		if err != nil {
			return err
		}
		g = contract.Group{ID: id, Name: name, OwnerID: user}
		setGroupKind(&g, kind)
		if _, err := tx.Exec(ctx, `INSERT INTO identity.groups(id,owner_id,name,command_key,kind) VALUES($1::uuid,$2,$3,$4,$5)`, id, user, name, prefix+key, kind); err != nil {
			return err
		}
		return addMember(ctx, tx, id, user, user)
	})
	return
}

// Members discloses verified directory names and roster only to current members.
func (s *Store) Members(ctx context.Context, user, group string) (out []contract.User, err error) {
	err = transaction(ctx, s.pool, func(tx pgx.Tx) error {
		if err := LockMembership(ctx, tx, user, group); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `SELECT u.id,u.email,NULLIF(u.display_name,'') FROM identity.users u JOIN identity.memberships m ON m.user_id=u.id WHERE m.group_id=$1::uuid ORDER BY u.email LIMIT 100`, group)
		if err != nil {
			return err
		}
		out, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (u contract.User, err error) {
			err = row.Scan(&u.Id, &u.Email, &u.Name)
			return
		})
		return err
	})
	return
}

// Invite creates an in-app invitation without email or membership access.
func (s *Store) Invite(ctx context.Context, user, group, email, key string) (invite contract.Invitation, err error) {
	return s.invite(ctx, user, group, email, key, false, "")
}

func (s *Store) invite(ctx context.Context, user, group, email, key string, send bool, recipient string) (invite contract.Invitation, err error) {
	email, err = emailAddress(email)
	if err != nil || key == "" || len(key) > 128 {
		return invite, ErrInvalid
	}
	err = transaction(ctx, s.pool, func(tx pgx.Tx) error {
		groupName, err := groupOwner(ctx, tx, user, group)
		if err != nil {
			return err
		}
		var expiry time.Time
		var status string
		var originalSend bool
		var originalRecipient string
		err = tx.QueryRow(ctx, `SELECT i.email_requested,coalesce(i.recipient_id,''),i.id::text,g.id::text,g.name,i.email,i.expires_at,CASE WHEN i.accepted_by IS NOT NULL THEN 'accepted' WHEN i.revoked_at IS NOT NULL THEN 'revoked' WHEN i.expires_at<=now() THEN 'expired' ELSE 'pending' END FROM identity.invitations i JOIN identity.groups g ON g.id=i.group_id WHERE i.group_id=$1::uuid AND i.invited_by=$2 AND i.command_key=$3`, group, user, key).Scan(&originalSend, &originalRecipient, &invite.ID, &invite.GroupID, &invite.GroupName, &invite.Email, &expiry, &status)
		if err == nil {
			if invite.Email != email || originalSend != send || originalRecipient != recipient {
				return ErrConflict
			}
			invite.ExpiresAt = expiry.UTC().Format(time.RFC3339)
			invite.Status = contract.InvitationStatus(status)
			return nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if err := familyInvitationPolicy(ctx, tx, user, group, email); err != nil {
			return err
		}
		if send {
			if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,12122026))`, user); err != nil {
				return err
			}
			var recent int
			if err := tx.QueryRow(ctx, `SELECT count(*) FROM identity.invitations WHERE invited_by=$1 AND email_requested AND created_at>now()-interval '1 hour'`, user).Scan(&recent); err != nil {
				return err
			}
			if recent >= 20 {
				return ErrLimit
			}
		}
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,72412026))`, email); err != nil {
			return err
		}
		var count int
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM identity.invitations WHERE email=$1 AND accepted_by IS NULL AND revoked_at IS NULL AND expires_at>now()`, email).Scan(&count); err != nil {
			return err
		}
		if count >= 100 {
			return ErrLimit
		}
		id, err := newID()
		if err != nil {
			return err
		}
		err = tx.QueryRow(ctx, `INSERT INTO identity.invitations(id,group_id,invited_by,email,command_key,expires_at,email_requested,recipient_id) VALUES($1::uuid,$2::uuid,$3,$4,$5,now()+interval '7 days',$6,NULLIF($7,'')) RETURNING id::text,expires_at`, id, group, user, email, key, send, recipient).Scan(&invite.ID, &expiry)
		if err != nil {
			return err
		}
		invite.GroupName = groupName
		invite.GroupID = group
		invite.Email = email
		invite.ExpiresAt = expiry.UTC().Format(time.RFC3339)
		invite.Status = "pending"
		return nil
	})
	return
}

// Invitations lists pending invitations for the verified address only.
func (s *Store) Invitations(ctx context.Context, user string) ([]contract.Invitation, error) {
	rows, err := s.pool.Query(ctx, `SELECT i.id::text,i.group_id::text,g.name,i.email,i.expires_at FROM identity.invitations i JOIN identity.groups g ON g.id=i.group_id JOIN identity.users u ON u.email=i.email AND (i.recipient_id IS NULL OR i.recipient_id=u.id) WHERE u.id=$1 AND i.accepted_by IS NULL AND i.revoked_at IS NULL AND i.expires_at>now() ORDER BY i.created_at LIMIT 100`, user)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (v contract.Invitation, err error) {
		var expires time.Time
		err = row.Scan(&v.ID, &v.GroupID, &v.GroupName, &v.Email, &expires)
		v.ExpiresAt = expires.UTC().Format(time.RFC3339)
		v.Status = "pending"
		return
	})
}

// Accept atomically grants membership after the intended recipient chooses to join.
func (s *Store) Accept(ctx context.Context, user, id string) (g contract.Group, err error) {
	if _, err := uuid.Parse(id); err != nil {
		return g, ErrNotFound
	}
	err = transaction(ctx, s.pool, func(tx pgx.Tx) error {
		var email string
		if err := tx.QueryRow(ctx, `SELECT email FROM identity.users WHERE id=$1 FOR UPDATE`, user).Scan(&email); err != nil {
			return err
		}
		var group string
		var accepted *string
		err := tx.QueryRow(ctx, `SELECT group_id::text,accepted_by FROM identity.invitations WHERE id=$1::uuid AND email=$2 AND (recipient_id IS NULL OR recipient_id=$3) AND revoked_at IS NULL AND (expires_at>now() OR accepted_by=$3) FOR UPDATE`, id, email, user).Scan(&group, &accepted)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return err
		}
		if accepted != nil {
			if *accepted != user {
				return ErrNotFound
			}
			g, err = groupFor(ctx, tx, user, group)
			return err
		}
		var kind string
		if err := tx.QueryRow(ctx, `SELECT id::text,name,owner_id,kind FROM identity.groups WHERE id=$1::uuid FOR UPDATE`, group).Scan(&g.ID, &g.Name, &g.OwnerID, &kind); err != nil {
			return err
		}
		setGroupKind(&g, kind)
		var count int
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM identity.memberships WHERE group_id=$1::uuid`, group).Scan(&count); err != nil {
			return err
		}
		if RestrictedFamily(g) && count >= 2 {
			return ErrFamilyFull
		}
		if count >= 100 {
			return ErrLimit
		}
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM identity.memberships WHERE user_id=$1`, user).Scan(&count); err != nil {
			return err
		}
		if count >= 100 {
			return ErrLimit
		}
		if err := addMember(ctx, tx, group, user, user); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `UPDATE identity.invitations SET accepted_by=$2,updated_at=now() WHERE id=$1::uuid`, id, user)
		return err
	})
	return
}

// Remove lets the owner revoke another member and retains an immutable audit event.
func (s *Store) Remove(ctx context.Context, user, group, target string) error {
	return transaction(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := groupOwner(ctx, tx, user, group); err != nil {
			return err
		}
		if user == target {
			return ErrConflict
		}
		result, err := tx.Exec(ctx, `DELETE FROM identity.memberships WHERE group_id=$1::uuid AND user_id=$2`, group, target)
		if err != nil {
			return err
		}
		if result.RowsAffected() > 0 {
			_, err = tx.Exec(ctx, `INSERT INTO identity.membership_events(group_id,actor_id,user_id,action) VALUES($1::uuid,$2,$3,'removed')`, group, user, target)
		}
		return err
	})
}

// RevokeInvitation prevents a pending invitation from being accepted or revived by replay.
func (s *Store) RevokeInvitation(ctx context.Context, user, id string) error {
	if _, err := uuid.Parse(id); err != nil {
		return ErrNotFound
	}
	return transaction(ctx, s.pool, func(tx pgx.Tx) error {
		var accepted *string
		if err := tx.QueryRow(ctx, `SELECT i.accepted_by FROM identity.invitations i JOIN identity.groups g ON g.id=i.group_id WHERE i.id=$1::uuid AND g.owner_id=$2 FOR UPDATE OF i`, id, user).Scan(&accepted); errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		} else if err != nil {
			return err
		}
		if accepted != nil {
			return ErrConflict
		}
		_, err := tx.Exec(ctx, `UPDATE identity.invitations SET revoked_at=coalesce(revoked_at,now()),updated_at=now() WHERE id=$1::uuid`, id)
		return err
	})
}

// SentInvitations lists only the current owner's pending invitations for this workspace.
func (s *Store) SentInvitations(ctx context.Context, user, group string) (out []contract.Invitation, err error) {
	out = []contract.Invitation{}
	err = transaction(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := groupOwner(ctx, tx, user, group); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `SELECT i.id::text,i.group_id::text,g.name,i.email,i.expires_at,coalesce((SELECT state FROM reliability.invitation_emails j WHERE j.invitation_id=i.id),'not_requested') FROM identity.invitations i JOIN identity.groups g ON g.id=i.group_id WHERE i.group_id=$1::uuid AND i.accepted_by IS NULL AND i.revoked_at IS NULL AND i.expires_at>now() ORDER BY i.created_at LIMIT 100`, group)
		if err != nil {
			return err
		}
		out, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (v contract.Invitation, e error) {
			var expiry time.Time
			e = row.Scan(&v.ID, &v.GroupID, &v.GroupName, &v.Email, &expiry, &v.EmailDelivery)
			v.ExpiresAt = expiry.UTC().Format(time.RFC3339)
			v.Status = "pending"
			return
		})
		return err
	})
	return
}
