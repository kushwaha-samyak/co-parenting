package hosted

import (
	"crypto/sha256"
	"sync"
	"time"
)

const (
	userInfoTTL = time.Minute
	userInfoCap = 512
)

type userInfo struct{ Name, Picture, Email string }

type cachedUserInfo struct {
	value   userInfo
	expires time.Time
}

// userInfoCache keeps verified profile lookups for one warm runtime; entries are keyed by token digest and never outlive the token.
type userInfoCache struct {
	mu      sync.Mutex
	entries map[[sha256.Size]byte]cachedUserInfo
	now     func() time.Time
}

func newUserInfoCache() userInfoCache {
	return userInfoCache{entries: map[[sha256.Size]byte]cachedUserInfo{}, now: time.Now}
}

func (c *userInfoCache) get(token string) (userInfo, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	key := sha256.Sum256([]byte(token))
	entry, ok := c.entries[key]
	if !ok || !c.now().Before(entry.expires) {
		delete(c.entries, key)
		return userInfo{}, false
	}
	return entry.value, true
}

func (c *userInfoCache) put(token string, value userInfo, tokenExpiry time.Time) {
	c.mu.Lock()
	defer c.mu.Unlock()
	now := c.now()
	if len(c.entries) >= userInfoCap {
		for key, entry := range c.entries {
			if !now.Before(entry.expires) {
				delete(c.entries, key)
			}
		}
	}
	if len(c.entries) >= userInfoCap {
		clear(c.entries)
	}
	expires := now.Add(userInfoTTL)
	if tokenExpiry.Before(expires) {
		expires = tokenExpiry
	}
	c.entries[sha256.Sum256([]byte(token))] = cachedUserInfo{value: value, expires: expires}
}
