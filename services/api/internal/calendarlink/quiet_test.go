package calendarlink

import (
	"testing"
	"time"
)

func TestQuietHoursRespectFamilyClockAcrossMidnight(t *testing.T) {
	now := time.Date(2027, 4, 3, 12, 0, 0, 0, time.UTC)
	until := quietUntil(now, "Australia/Melbourne", "21:00", "08:00")
	if until.In(mustLocation(t, "Australia/Melbourne")).Format("2006-01-02 15:04") != "2027-04-04 08:00" {
		t.Fatal("wrong DST quiet-hour end", until)
	}
	if !quietUntil(now, "Australia/Melbourne", "09:00", "17:00").Equal(now) {
		t.Fatal("deferred outside quiet hours")
	}
}
func mustLocation(t *testing.T, zone string) *time.Location {
	t.Helper()
	l, err := time.LoadLocation(zone)
	if err != nil {
		t.Fatal(err)
	}
	return l
}
