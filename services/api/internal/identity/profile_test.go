package identity

import (
	"bytes"
	"encoding/base64"
	"image"
	"image/color"
	"image/png"
	"testing"
)

func TestPhotoNormalizesPixelsAndRejectsInvalidOrLargeImages(t *testing.T) {
	source := image.NewRGBA(image.Rect(0, 0, 2, 2))
	source.Set(0, 0, color.RGBA{R: 255, A: 255})
	var data bytes.Buffer
	if err := png.Encode(&data, source); err != nil {
		t.Fatal(err)
	}
	normalized, err := normalizePhoto(base64.StdEncoding.EncodeToString(data.Bytes()))
	if err != nil {
		t.Fatal(err)
	}
	decoded, format, err := image.Decode(bytes.NewReader(normalized))
	if err != nil || format != "jpeg" || decoded.Bounds().Dx() != 2 {
		t.Fatalf("photo not normalized: %s %v", format, err)
	}
	for _, input := range []string{"", "not base64", base64.StdEncoding.EncodeToString([]byte("<svg>not an image</svg>")), base64.StdEncoding.EncodeToString(make([]byte, 524289))} {
		if _, err := normalizePhoto(input); err != ErrInvalid {
			t.Fatalf("invalid photo accepted: %v", err)
		}
	}
}
func TestProviderPhotoAcceptsOnlyGoogleImageOrigins(t *testing.T) {
	for _, u := range []string{"http://lh3.googleusercontent.com/a", "https://evil.test/a", "https://googleusercontent.com.evil.test/a", "https://user:password@lh3.googleusercontent.com/a"} {
		if googlePhoto(u) != "" {
			t.Fatalf("unsafe photo URL accepted")
		}
	}
	if googlePhoto("https://lh3.googleusercontent.com/a") != "https://lh3.googleusercontent.com/a" {
		t.Fatal("provider photo rejected")
	}
}
