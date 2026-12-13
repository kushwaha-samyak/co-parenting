package calendarlink

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
)

type Vault struct{ aead cipher.AEAD }

func NewVault(key []byte) (*Vault, error) {
	if len(key) != 32 {
		return nil, ErrUnavailable
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, ErrUnavailable
	}
	aead, err := cipher.NewGCM(block)
	if err != nil {
		return nil, ErrUnavailable
	}
	return &Vault{aead: aead}, nil
}
func (v *Vault) Seal(scope string, plain []byte) ([]byte, error) {
	nonce := make([]byte, v.aead.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return nil, ErrUnavailable
	}
	return v.aead.Seal(nonce, nonce, plain, []byte(scope)), nil
}
func (v *Vault) Open(scope string, data []byte) ([]byte, error) {
	n := v.aead.NonceSize()
	if len(data) < n {
		return nil, ErrUnavailable
	}
	plain, err := v.aead.Open(nil, data[:n], data[n:], []byte(scope))
	if err != nil {
		return nil, ErrUnavailable
	}
	return plain, nil
}
