package httpapi

import (
	"github.com/gin-gonic/gin"
	"strings"
	"testing"
)

func TestCalendarUnavailableIsExplicitAndMatchesContract(t *testing.T) {
	router := gin.New()
	registerCalendar(router, struct{}{}, nil)
	for _, route := range []struct{ method, path string }{
		{"GET", "/api/v1/events?month=2026-12"},
		{"POST", "/api/v1/events"},
		{"POST", "/api/v1/event-checks"},
		{"GET", "/api/v1/swaps?month=2026-12"},
		{"POST", "/api/v1/swaps"},
		{"POST", "/api/v1/swap-checks"},
		{"POST", "/api/v1/swaps/test/decision"},
	} {
		t.Run(route.method+route.path, func(t *testing.T) {
			rec := calendarRequest(t, router, route.method, route.path, "{}", "unavailable", "alex", 503)
			if !strings.Contains(rec.Body.String(), `"code":"calendar_unavailable"`) {
				t.Fatal(rec.Body.String())
			}
		})
	}
}
