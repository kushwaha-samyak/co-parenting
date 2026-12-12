package identity

import (
	"context"
	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"strings"
	"unicode"
)

// RememberName persists only the name supplied by the verified identity boundary.
func (s *Store) RememberName(ctx context.Context, p Principal) error {
	name := strings.Join(strings.Fields(p.Name), " ")
	if name == "" {
		return nil
	}
	if len([]rune(name)) > 120 || strings.ContainsFunc(name, unicode.IsControl) {
		return ErrInvalid
	}
	_, err := s.pool.Exec(ctx, `UPDATE identity.users SET display_name=$2,updated_at=now() WHERE id=$1 AND display_name IS DISTINCT FROM $2`, p.User.Id, name)
	return err
}

// SearchParents exposes a bounded directory independent of workspace membership.
func (s *Store) SearchParents(ctx context.Context, user, query string) ([]contract.ParentMatch, error) {
	query = strings.ToLower(strings.TrimSpace(query))
	if len([]rune(query)) < 3 || len([]rune(query)) > 120 || strings.ContainsFunc(query, unicode.IsControl) {
		return nil, ErrInvalid
	}
	prefix := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(query) + "%"
	rows, err := s.pool.Query(ctx, `SELECT id,display_name,left(email,1)||'***@'||split_part(email,'@',2) FROM identity.users WHERE id<>$1 AND (email=$2 OR (display_name<>'' AND lower(display_name) LIKE $3)) ORDER BY lower(display_name),id LIMIT 10`, user, query, prefix)
	if err != nil {
		return nil, err
	}
	out, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (m contract.ParentMatch, err error) {
		err = row.Scan(&m.ID, &m.Name, &m.EmailHint)
		return
	})
	if out == nil {
		out = []contract.ParentMatch{}
	}
	return out, err
}

// InviteParent resolves a selected directory entry on the server, then commits the invitation and optional email job together.
func (s *Store) InviteParent(ctx context.Context, user, group string, in contract.InvitationInput, key string) (contract.Invitation, error) {
	email := ""
	recipient := ""
	if in.Email != nil {
		email = *in.Email
	}
	if in.RecipientId != nil {
		if email != "" || *in.RecipientId == user {
			return contract.Invitation{}, ErrInvalid
		}
		recipient = *in.RecipientId
		if err := s.pool.QueryRow(ctx, `SELECT email FROM identity.users WHERE id=$1`, recipient).Scan(&email); err != nil {
			if err == pgx.ErrNoRows {
				return contract.Invitation{}, ErrNotFound
			}
			return contract.Invitation{}, err
		}
	}
	send := in.SendEmail != nil && *in.SendEmail
	invitation, err := s.invite(ctx, user, group, email, key, send, recipient)
	if err != nil {
		return invitation, err
	}
	var state string
	err = s.pool.QueryRow(ctx, `SELECT coalesce((SELECT state FROM reliability.invitation_emails WHERE invitation_id=$1::uuid),'not_requested')`, invitation.ID).Scan(&state)
	invitation.EmailDelivery = &state
	return invitation, err
}
