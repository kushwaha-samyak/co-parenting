package care

import "time"

// ResolveWallTime rejects invalid dates, unknown zones and ambiguous local times.
func ResolveWallTime(date, clock, timezone string) (time.Time, error) {
	day, err := time.Parse(time.DateOnly, date)
	if err != nil || day.Year() < 1900 || day.Year() > 2200 || timezone == "" || timezone == "Local" {
		return time.Time{}, ErrInvalid
	}
	zone, err := time.LoadLocation(timezone)
	if err != nil {
		return time.Time{}, ErrInvalid
	}
	return wallTime(day, clock, zone)
}
