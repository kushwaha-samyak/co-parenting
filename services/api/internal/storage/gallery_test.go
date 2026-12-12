//go:build integration

package storage

import (
	"slices"
	"testing"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/testdb"
)

func galleryFixture(t *testing.T) (*Service, identity.Principal) {
	t.Helper()
	admin := testdb.New(t)
	conn, err := admin.Acquire(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = database.Migrate(t.Context(), conn.Conn())
	conn.Release()
	if err != nil {
		t.Fatal(err)
	}
	pool := testdb.App(t, admin)
	owner, err := identity.New(pool).Resolve(t.Context(), "gallery-owner", "gallery@example.test", "")
	if err != nil {
		t.Fatal(err)
	}
	objects := &testObjects{}
	files := New(pool, objects)
	upload := []struct {
		name, kind string
		size       int64
	}{
		{"b-photo.png", "image/png", 300},
		{"A-plan.pdf", "application/pdf", 100},
		{"c-notes.txt", "text/plain", 200},
		{"100%_report.pdf", "application/pdf", 400},
		{"d-beach.jpeg", "image/jpeg", 50},
	}
	for i, u := range upload {
		sum := "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
		objects.object = Object{Encrypted: true, DetectedType: u.kind, ContentType: u.kind, Size: u.size, Checksum: sum}
		up, err := files.Prepare(t.Context(), owner, contract.FileInput{Name: u.name, ContentType: contract.FileInputContentType(u.kind), Size: u.size, Checksum: sum}, "upload-"+string(rune('a'+i)))
		if err != nil {
			t.Fatal(err)
		}
		if _, err = files.Complete(t.Context(), owner, up.File.ID); err != nil {
			t.Fatal(err)
		}
	}
	return files, owner
}

func names(page contract.FilePage) []string {
	out := []string{}
	for _, f := range page.Files {
		out = append(out, f.Name)
	}
	return out
}

func TestListSortsFiltersAndSearchesTheGallery(t *testing.T) {
	files, owner := galleryFixture(t)
	cases := []struct {
		name  string
		query Query
		want  []string
	}{
		{"newest first by default", Query{}, []string{"d-beach.jpeg", "100%_report.pdf", "c-notes.txt", "A-plan.pdf", "b-photo.png"}},
		{"oldest first", Query{Sort: "date", Order: "asc"}, []string{"b-photo.png", "A-plan.pdf", "c-notes.txt", "100%_report.pdf", "d-beach.jpeg"}},
		{"name ignores case", Query{Sort: "name", Order: "asc"}, []string{"100%_report.pdf", "A-plan.pdf", "b-photo.png", "c-notes.txt", "d-beach.jpeg"}},
		{"largest first", Query{Sort: "size", Order: "desc"}, []string{"100%_report.pdf", "b-photo.png", "c-notes.txt", "A-plan.pdf", "d-beach.jpeg"}},
		{"kind groups by type, oldest first within a type", Query{Sort: "kind", Order: "asc"}, []string{"A-plan.pdf", "100%_report.pdf", "d-beach.jpeg", "b-photo.png", "c-notes.txt"}},
		{"images only", Query{Kind: "image", Sort: "name", Order: "asc"}, []string{"b-photo.png", "d-beach.jpeg"}},
		{"documents only", Query{Kind: "document", Sort: "name", Order: "asc"}, []string{"100%_report.pdf", "A-plan.pdf", "c-notes.txt"}},
		{"search is case-insensitive", Query{Search: "PLAN"}, []string{"A-plan.pdf"}},
		{"search treats wildcards literally", Query{Search: "%"}, []string{"100%_report.pdf"}},
		{"search with no match is empty", Query{Search: "zzz"}, []string{}},
	}
	for _, c := range cases {
		page, err := files.List(t.Context(), owner, c.query)
		if err != nil {
			t.Fatalf("%s: %v", c.name, err)
		}
		if got := names(page); !slices.Equal(got, c.want) {
			t.Errorf("%s: got %v want %v", c.name, got, c.want)
		}
	}
}

func TestListPagesConsistentlyUnderEverySort(t *testing.T) {
	files, owner := galleryFixture(t)
	files.pageSize = 2
	for _, sort := range []string{"date", "name", "size", "kind"} {
		for _, order := range []string{"asc", "desc"} {
			full := Query{Sort: sort, Order: order}
			files.pageSize = 100
			all, err := files.List(t.Context(), owner, full)
			if err != nil {
				t.Fatal(err)
			}
			files.pageSize = 2
			var got []string
			for pages := 0; pages < 5; pages++ {
				page, err := files.List(t.Context(), owner, full)
				if err != nil {
					t.Fatalf("%s %s: %v", sort, order, err)
				}
				got = append(got, names(page)...)
				if page.NextCursor == "" {
					break
				}
				full.Cursor = page.NextCursor
			}
			if !slices.Equal(got, names(all)) {
				t.Errorf("%s %s: paged %v want %v", sort, order, got, names(all))
			}
		}
	}
}

func TestListRejectsInvalidQueries(t *testing.T) {
	files, owner := galleryFixture(t)
	bad := []Query{
		{Sort: "owner"}, {Order: "sideways"}, {Kind: "video"}, {Cursor: "not-a-cursor"},
		{Search: string(make([]rune, 101))},
		{Sort: "name", Cursor: "eyJ2IjoieCIsImlkIjoibm9wZSJ9"},
	}
	for _, q := range bad {
		if _, err := files.List(t.Context(), owner, q); err != identity.ErrInvalid {
			t.Errorf("%+v: got %v want ErrInvalid", q, err)
		}
	}
}
