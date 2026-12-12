package identity

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"image"
	"image/jpeg"
	_ "image/png"
	"net/url"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

func normalizePhoto(encoded string) ([]byte, error) {
	if len(encoded) > 699052 {
		return nil, ErrInvalid
	}
	data, err := base64.StdEncoding.Strict().DecodeString(encoded)
	if err != nil || len(data) == 0 || len(data) > 524288 {
		return nil, ErrInvalid
	}
	cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || (format != "jpeg" && format != "png") || cfg.Width < 1 || cfg.Height < 1 || cfg.Width > 2048 || cfg.Height > 2048 {
		return nil, ErrInvalid
	}
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, ErrInvalid
	}
	var out bytes.Buffer
	if err = jpeg.Encode(&out, img, &jpeg.Options{Quality: 85}); err != nil || out.Len() > 524288 {
		return nil, ErrInvalid
	}
	return out.Bytes(), nil
}
func googlePhoto(raw string) string {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" || len(raw) > 2048 || !strings.HasSuffix(strings.ToLower(u.Hostname()), ".googleusercontent.com") {
		return ""
	}
	return u.String()
}

// Profile returns the verified user's own photo choice, independent of workspace selection.
func (s *Store) Profile(ctx context.Context, p Principal) (contract.Profile, error) {
	out := contract.Profile{UserId: &p.User.Id, Email: p.User.Email, Name: p.Name, PhotoSource: contract.ProfilePhotoSourceGoogle}
	var name *string
	if err := s.pool.QueryRow(ctx, `SELECT preferred_name FROM identity.users WHERE id=$1`, p.User.Id).Scan(&name); err != nil {
		return out, err
	}
	if name != nil {
		out.Name = *name
	}
	var source string
	var data []byte
	err := s.pool.QueryRow(ctx, `SELECT source,image_data FROM identity.profile_photos WHERE user_id=$1`, p.User.Id).Scan(&source, &data)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return out, err
	}
	if err == nil {
		out.PhotoSource = contract.ProfilePhotoSource(source)
	}
	provider := googlePhoto(p.Picture)
	out.GooglePhotoAvailable = provider != ""
	switch out.PhotoSource {
	case contract.ProfilePhotoSourceGoogle:
		out.PhotoUrl = provider
	case contract.ProfilePhotoSourceUpload:
		out.PhotoUrl = "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(data)
	}
	return out, nil
}

// SetName saves the verified user's chosen name without changing identity or photo.
func (s *Store) SetName(ctx context.Context, p Principal, name string) (contract.Profile, error) {
	name = strings.TrimSpace(name)
	if name == "" || utf8.RuneCountInString(name) > 120 || strings.ContainsFunc(name, unicode.IsControl) {
		return contract.Profile{}, ErrInvalid
	}
	result, err := s.pool.Exec(ctx, `UPDATE identity.users SET preferred_name=$2,updated_at=now() WHERE id=$1`, p.User.Id, name)
	if err != nil {
		return contract.Profile{}, err
	}
	if result.RowsAffected() != 1 {
		return contract.Profile{}, ErrNotFound
	}
	return s.Profile(ctx, p)
}

// SetPhoto validates and persists only the authenticated user's selected photo.
func (s *Store) SetPhoto(ctx context.Context, p Principal, input contract.ProfilePhotoInput) (contract.Profile, error) {
	var data []byte
	if input.Source == contract.ProfilePhotoInputSourceUpload {
		if input.ImageBase64 == nil {
			return contract.Profile{}, ErrInvalid
		}
		var err error
		data, err = normalizePhoto(*input.ImageBase64)
		if err != nil {
			return contract.Profile{}, err
		}
	} else if (input.Source != contract.ProfilePhotoInputSourceGoogle && input.Source != contract.ProfilePhotoInputSourceNone) || input.ImageBase64 != nil {
		return contract.Profile{}, ErrInvalid
	}
	if input.Source == contract.ProfilePhotoInputSourceGoogle && googlePhoto(p.Picture) == "" {
		return contract.Profile{}, ErrInvalid
	}
	_, err := s.pool.Exec(ctx, `INSERT INTO identity.profile_photos(user_id,source,image_data) VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET source=EXCLUDED.source,image_data=EXCLUDED.image_data,updated_at=now()`, p.User.Id, input.Source, data)
	if err != nil {
		return contract.Profile{}, err
	}
	return s.Profile(ctx, p)
}
