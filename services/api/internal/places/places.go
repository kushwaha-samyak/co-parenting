// Package places supplies region and city names that help a parent fill in a trip.
// The names come from a public list. They are suggestions, not verified or legal subdivisions.
package places

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

const (
	provider   = "https://countriesnow.space/api/v0.1/countries"
	maxBytes   = 4 << 20
	maxName    = 80
	freshFor   = 24 * time.Hour
	retryAfter = 2 * time.Minute // The provider rate-limits all its users together and asks for this wait.
)

var (
	ErrInvalid     = errors.New("invalid country or region")
	ErrUnavailable = errors.New("place list unavailable")
)

type country struct {
	name    string // As the provider spells it.
	regions []string
}

// Directory caches provider lists in memory. Whole-world lists hide which country was chosen;
// only a region name that the provider itself listed is ever sent back to it.
type Directory struct {
	client   *http.Client
	endpoint string
	now      func() time.Time

	countries cached[map[string]country]
	allCities cached[map[string][]string]
	mu        sync.Mutex
	byRegion  map[[2]string]*cached[[]string]
}

func New() *Directory {
	return &Directory{
		client:   &http.Client{Timeout: 4 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }},
		endpoint: provider,
		now:      time.Now,
		byRegion: map[[2]string]*cached[[]string]{},
	}
}

// Regions returns the known regions of an ISO 3166-1 alpha-2 country. An unlisted country has none.
func (d *Directory) Regions(ctx context.Context, code string) ([]string, error) {
	found, err := d.country(ctx, code)
	return append([]string{}, found.regions...), err
}

// Cities returns the known cities of a listed region, or of the whole country when region is blank.
func (d *Directory) Cities(ctx context.Context, code, region string) ([]string, error) {
	if utf8.RuneCountInString(region) > maxName {
		return nil, ErrInvalid
	}
	if region == "" {
		if !validCode(code) {
			return nil, ErrInvalid
		}
		all, err := d.allCities.get(ctx, d.now(), d.fetchAllCities)
		return append([]string{}, all[code]...), err
	}
	found, err := d.country(ctx, code)
	if err != nil || !slices.Contains(found.regions, region) {
		return []string{}, err
	}
	key := [2]string{code, region}
	d.mu.Lock()
	entry := d.byRegion[key]
	if entry == nil {
		entry = &cached[[]string]{}
		d.byRegion[key] = entry
	}
	d.mu.Unlock()
	names, err := entry.get(ctx, d.now(), func(ctx context.Context) ([]string, error) {
		return d.fetchCities(ctx, found.name, region)
	})
	return append([]string{}, names...), err
}

func (d *Directory) country(ctx context.Context, code string) (country, error) {
	if !validCode(code) {
		return country{}, ErrInvalid
	}
	all, err := d.countries.get(ctx, d.now(), d.fetchCountries)
	return all[code], err
}

func validCode(code string) bool {
	return len(code) == 2 && strings.Trim(code, "ABCDEFGHIJKLMNOPQRSTUVWXYZ") == ""
}

func (d *Directory) fetchCountries(ctx context.Context) (map[string]country, error) {
	var list []struct {
		Name   string `json:"name"`
		ISO2   string `json:"iso2"`
		States []struct {
			Name string `json:"name"`
		} `json:"states"`
	}
	if err := d.fetch(ctx, "/states", &list); err != nil {
		return nil, err
	}
	if len(list) == 0 {
		return nil, errors.New("country list is empty")
	}
	result := make(map[string]country, len(list))
	for _, item := range list {
		names := make([]string, 0, len(item.States))
		for _, state := range item.States {
			names = append(names, state.Name)
		}
		result[item.ISO2] = country{item.Name, clean(names)}
	}
	return result, nil
}

func (d *Directory) fetchAllCities(ctx context.Context) (map[string][]string, error) {
	var list []struct {
		ISO2   string   `json:"iso2"`
		Cities []string `json:"cities"`
	}
	if err := d.fetch(ctx, "", &list); err != nil {
		return nil, err
	}
	if len(list) == 0 {
		return nil, errors.New("city list is empty")
	}
	result := make(map[string][]string, len(list))
	for _, item := range list {
		result[item.ISO2] = clean(item.Cities)
	}
	return result, nil
}

func (d *Directory) fetchCities(ctx context.Context, country, region string) ([]string, error) {
	var names []string
	err := d.fetch(ctx, "/state/cities/q?"+url.Values{"country": {country}, "state": {region}}.Encode(), &names)
	if errors.Is(err, errNotListed) {
		return []string{}, nil
	}
	return clean(names), err
}

var errNotListed = errors.New("not listed by the provider")

func (d *Directory) fetch(ctx context.Context, path string, data any) error {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, d.endpoint+path, nil)
	if err != nil {
		return err
	}
	response, err := d.client.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode == http.StatusNotFound {
		return errNotListed
	}
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("place list status %d", response.StatusCode)
	}
	var body struct {
		Error bool            `json:"error"`
		Data  json.RawMessage `json:"data"`
	}
	if err := json.NewDecoder(io.LimitReader(response.Body, maxBytes)).Decode(&body); err != nil {
		return err
	}
	if body.Error {
		return errors.New("place list rejected")
	}
	return json.Unmarshal(body.Data, data)
}

func clean(names []string) []string {
	result := make([]string, 0, len(names))
	for _, name := range names {
		if name = strings.TrimSpace(name); name != "" && utf8.RuneCountInString(name) <= maxName {
			result = append(result, name)
		}
	}
	slices.Sort(result)
	return slices.Compact(result)
}

// cached keeps the last good value: refreshed daily, retried after a pause when it fails.
type cached[T any] struct {
	mu        sync.Mutex
	value     T
	loaded    bool
	nextFetch time.Time
}

func (c *cached[T]) get(ctx context.Context, now time.Time, fetch func(context.Context) (T, error)) (T, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if !now.Before(c.nextFetch) {
		// One caller leaving must not fail the shared refresh; the client timeout still bounds it.
		if value, err := fetch(context.WithoutCancel(ctx)); err == nil {
			c.value, c.loaded, c.nextFetch = value, true, now.Add(freshFor)
		} else {
			c.nextFetch = now.Add(retryAfter)
		}
	}
	if !c.loaded {
		return c.value, ErrUnavailable
	}
	return c.value, nil
}
