package database

import (
	"regexp"
	"testing"
)

// 0006 already shipped twice and applied checksums cannot change; new migrations must not repeat a number.
var shippedDuplicates = map[string]bool{"0006": true}

func TestMigrationNumbersAreUniqueExceptShippedHistory(t *testing.T) {
	files, err := migrations.ReadDir("migrations")
	if err != nil {
		t.Fatal(err)
	}
	pattern := regexp.MustCompile(`^(\d{4})_[a-z0-9_]+\.sql$`)
	seen := map[string]string{}
	for _, file := range files {
		match := pattern.FindStringSubmatch(file.Name())
		if match == nil {
			t.Fatalf("migration %q must be named NNNN_description.sql", file.Name())
		}
		if previous, duplicate := seen[match[1]]; duplicate && !shippedDuplicates[match[1]] {
			t.Fatalf("migrations %s and %s share number %s", previous, file.Name(), match[1])
		}
		seen[match[1]] = file.Name()
	}
}
