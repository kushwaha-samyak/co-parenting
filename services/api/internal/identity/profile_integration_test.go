//go:build integration

package identity

import (
	"bytes"
	"encoding/base64"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
	"image"
	"image/png"
	"testing"
)

func TestProfilePhotoPersistsPrivatelyAndDoesNotOverwriteGoogleIdentity(t *testing.T) {
	pool := testdb.New(t)
	conn, err := pool.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	app := testdb.App(t, pool)
	store := New(app)
	alice, err := store.Resolve(t.Context(), "alice", "alice@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	bob, err := store.Resolve(t.Context(), "bob", "bob@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	alice.Name = "Alice"
	alice.Picture = "https://lh3.googleusercontent.com/a"
	profile, err := store.Profile(t.Context(), alice)
	if err != nil || profile.PhotoUrl != alice.Picture || !profile.GooglePhotoAvailable {
		t.Fatalf("provider profile=%+v err=%v", profile, err)
	}
	var data bytes.Buffer
	if err := png.Encode(&data, image.NewRGBA(image.Rect(0, 0, 8, 8))); err != nil {
		t.Fatal(err)
	}
	encoded := base64.StdEncoding.EncodeToString(data.Bytes())
	uploaded, err := store.SetPhoto(t.Context(), alice, contract.ProfilePhotoInput{Source: contract.ProfilePhotoInputSourceUpload, ImageBase64: &encoded})
	if err != nil || uploaded.PhotoSource != contract.ProfilePhotoSourceUpload {
		t.Fatalf("upload: %v", err)
	}
	persisted, err := New(app).Profile(t.Context(), alice)
	if err != nil || persisted.PhotoUrl != uploaded.PhotoUrl || persisted.Name != "Alice" {
		t.Fatalf("not persisted: %v", err)
	}
	private, err := store.Profile(t.Context(), bob)
	if err != nil || private.PhotoUrl != "" {
		t.Fatal("another user sees uploaded photo")
	}
	removed, err := store.SetPhoto(t.Context(), alice, contract.ProfilePhotoInput{Source: contract.ProfilePhotoInputSourceNone})
	if err != nil || removed.PhotoUrl != "" {
		t.Fatalf("remove failed: %v", err)
	}
	restored, err := store.SetPhoto(t.Context(), alice, contract.ProfilePhotoInput{Source: contract.ProfilePhotoInputSourceGoogle})
	if err != nil || restored.PhotoUrl != alice.Picture {
		t.Fatalf("Google restore failed: %v", err)
	}
	if _, err := store.SetPhoto(t.Context(), bob, contract.ProfilePhotoInput{Source: contract.ProfilePhotoInputSourceGoogle}); err != ErrInvalid {
		t.Fatal("unavailable provider photo accepted")
	}
	if _, err := app.Exec(t.Context(), `UPDATE identity.profile_photos SET user_id='bob' WHERE user_id='alice'`); err == nil {
		t.Fatal("runtime can transfer photo ownership")
	}
	if _, err := app.Exec(t.Context(), `INSERT INTO identity.profile_photos(user_id,source,image_data) VALUES('bob','upload',NULL)`); err == nil {
		t.Fatal("SQL accepts missing uploaded image")
	}
}
