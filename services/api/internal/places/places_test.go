package places

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"
)

const body = `{"error":false,"data":[{"iso2":"ID","states":[{"name":"Bali"},{"name":" Aceh "},{"name":"Bali"},{"name":""}]},{"iso2":"MC","states":[]}]}`

func fixture(t *testing.T, respond func(http.ResponseWriter)) (*Directory, *int, *time.Time) {
	t.Helper()
	calls, now := 0, time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.URL.Path != "/states" || r.URL.RawQuery != "" || r.ContentLength > 0 {
			t.Errorf("the chosen country left the server: %s", r.URL)
		}
		respond(w)
	}))
	t.Cleanup(server.Close)
	d := New()
	d.endpoint, d.now = server.URL, func() time.Time { return now }
	return d, &calls, &now
}

func TestRegionsAreCleanSortedAndFetchedOnce(t *testing.T) {
	d, calls, _ := fixture(t, func(w http.ResponseWriter) { _, _ = w.Write([]byte(body)) })
	var group sync.WaitGroup
	for range 8 {
		group.Go(func() {
			if got, err := d.Regions(t.Context(), "ID"); err != nil || !reflect.DeepEqual(got, []string{"Aceh", "Bali"}) {
				t.Errorf("regions=%v %v", got, err)
			}
		})
	}
	group.Wait()
	for _, code := range []string{"MC", "AQ"} {
		if got, err := d.Regions(t.Context(), code); err != nil || got == nil || len(got) != 0 {
			t.Errorf("%s=%v %v", code, got, err)
		}
	}
	if *calls != 1 {
		t.Fatalf("provider calls=%d", *calls)
	}
}

func TestAnInvalidCountryNeverReachesTheProvider(t *testing.T) {
	d, calls, _ := fixture(t, func(w http.ResponseWriter) { _, _ = w.Write([]byte(body)) })
	for _, code := range []string{"", "id", "IDN", "I1", "Indonesia"} {
		if _, err := d.Regions(t.Context(), code); !errors.Is(err, ErrInvalid) {
			t.Errorf("%q=%v", code, err)
		}
	}
	if *calls != 0 {
		t.Fatal("provider was called")
	}
}

func TestProviderFailuresAreUnavailableAndBackOff(t *testing.T) {
	for name, respond := range map[string]func(http.ResponseWriter){
		"status":    func(w http.ResponseWriter) { w.WriteHeader(500) },
		"redirect":  func(w http.ResponseWriter) { w.Header().Set("Location", "http://127.0.0.1:1/"); w.WriteHeader(302) },
		"not json":  func(w http.ResponseWriter) { _, _ = w.Write([]byte("<html>")) },
		"error":     func(w http.ResponseWriter) { _, _ = w.Write([]byte(`{"error":true,"data":[]}`)) },
		"empty":     func(w http.ResponseWriter) { _, _ = w.Write([]byte(`{"error":false,"data":[]}`)) },
		"oversized": func(w http.ResponseWriter) { _, _ = w.Write([]byte(strings.Repeat(" ", maxBytes) + body)) },
	} {
		t.Run(name, func(t *testing.T) {
			d, calls, now := fixture(t, respond)
			for range 3 {
				if _, err := d.Regions(t.Context(), "ID"); !errors.Is(err, ErrUnavailable) {
					t.Fatalf("error=%v", err)
				}
			}
			if *calls != 1 {
				t.Fatalf("calls during backoff=%d", *calls)
			}
			*now = now.Add(retryAfter)
			_, _ = d.Regions(t.Context(), "ID")
			if *calls != 2 {
				t.Fatalf("calls after backoff=%d", *calls)
			}
		})
	}
}

func TestAnOldListIsKeptWhenRefreshFails(t *testing.T) {
	ok := true
	d, calls, now := fixture(t, func(w http.ResponseWriter) {
		if ok {
			_, _ = w.Write([]byte(body))
			return
		}
		w.WriteHeader(503)
	})
	_, _ = d.Regions(t.Context(), "ID")
	ok, *now = false, now.Add(freshFor)
	if got, err := d.Regions(t.Context(), "ID"); err != nil || len(got) != 2 || *calls != 2 {
		t.Fatalf("regions=%v %v calls=%d", got, err, *calls)
	}
}

func cityFixture(t *testing.T) (*Directory, *[]string) {
	t.Helper()
	asked := []string{}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		asked = append(asked, r.URL.Path+" "+r.URL.Query().Get("country")+"/"+r.URL.Query().Get("state"))
		switch {
		case r.URL.Path == "/states":
			_, _ = w.Write([]byte(`{"data":[{"name":"Indonesia","iso2":"ID","states":[{"name":"Bali"},{"name":"Aceh"},{"name":"Papua"}]}]}`))
		case r.URL.Path == "/" || r.URL.Path == "":
			_, _ = w.Write([]byte(`{"data":[{"iso2":"SG","cities":["Tampines","Bedok"]}]}`))
		case r.URL.Query().Get("state") == "Bali":
			_, _ = w.Write([]byte(`{"data":["Ubud","Denpasar","Ubud"]}`))
		case r.URL.Query().Get("state") == "Aceh":
			w.WriteHeader(404)
		default:
			w.WriteHeader(500)
		}
	}))
	t.Cleanup(server.Close)
	d := New()
	d.endpoint = server.URL
	return d, &asked
}

func TestCitiesFollowTheListedRegion(t *testing.T) {
	d, asked := cityFixture(t)
	for range 2 {
		if got, err := d.Cities(t.Context(), "ID", "Bali"); err != nil || !reflect.DeepEqual(got, []string{"Denpasar", "Ubud"}) {
			t.Fatalf("cities=%v %v", got, err)
		}
	}
	if got, err := d.Cities(t.Context(), "ID", "Aceh"); err != nil || len(got) != 0 {
		t.Errorf("no cities=%v %v", got, err)
	}
	if _, err := d.Cities(t.Context(), "ID", "Papua"); !errors.Is(err, ErrUnavailable) {
		t.Errorf("failure=%v", err)
	}
	if want := []string{"/states /", "/state/cities/q Indonesia/Bali", "/state/cities/q Indonesia/Aceh", "/state/cities/q Indonesia/Papua"}; !reflect.DeepEqual(*asked, want) {
		t.Fatalf("asked=%v", *asked)
	}
}

func TestTypedRegionsAreNeverSentToTheProvider(t *testing.T) {
	d, asked := cityFixture(t)
	if got, err := d.Cities(t.Context(), "ID", "our private villa"); err != nil || got == nil || len(got) != 0 {
		t.Fatalf("cities=%v %v", got, err)
	}
	if _, err := d.Cities(t.Context(), "ID", strings.Repeat("x", 81)); !errors.Is(err, ErrInvalid) {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(*asked, []string{"/states /"}) {
		t.Fatalf("asked=%v", *asked)
	}
}

func TestACountryWithoutRegionsOffersAllItsCities(t *testing.T) {
	d, _ := cityFixture(t)
	if got, err := d.Cities(t.Context(), "SG", ""); err != nil || !reflect.DeepEqual(got, []string{"Bedok", "Tampines"}) {
		t.Fatalf("cities=%v %v", got, err)
	}
	if _, err := d.Cities(t.Context(), "sg", ""); !errors.Is(err, ErrInvalid) {
		t.Fatal(err)
	}
}
