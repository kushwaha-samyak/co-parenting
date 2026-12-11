package httpapi

import (
	"context"
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"net/http"
)

type eventBackend interface {
	ReadEvents(context.Context, string, string) ([]contract.CalendarEvent, error)
	ReviewEvent(context.Context, string, contract.EventInput) (contract.EventReview, error)
	SaveEvent(context.Context, string, string, string, contract.EventInput) (contract.CalendarEvent, error)
}
type swapBackend interface {
	ReadSwaps(context.Context, string, string) ([]contract.CareSwap, error)
	ReviewSwap(context.Context, string, string, contract.SwapInput) (contract.SwapPreview, error)
	RequestSwap(context.Context, string, string, string, contract.SwapInput) (contract.CareSwap, error)
	DecideSwap(context.Context, string, string, string, string, contract.SwapDecisionInput) (contract.CareSwap, error)
}

func registerCalendar(router *gin.Engine, backend any, schemas openapi3.Schemas) {
	unavailable := func(c *gin.Context) {
		c.JSON(http.StatusServiceUnavailable, contract.Error{Code: "calendar_unavailable", Message: "Shared calendar changes are unavailable on this server. Your existing records are unchanged."})
	}
	if events, ok := backend.(eventBackend); ok {
		registerEvents(router, events, schemas)
	} else {
		router.GET("/api/v1/events", localActor, unavailable)
		router.POST("/api/v1/events", localActor, unavailable)
		router.POST("/api/v1/event-checks", localActor, unavailable)
	}
	if swaps, ok := backend.(swapBackend); ok {
		registerSwaps(router, swaps, schemas)
	} else {
		router.GET("/api/v1/swaps", localActor, unavailable)
		router.POST("/api/v1/swaps", localActor, unavailable)
		router.POST("/api/v1/swap-checks", localActor, unavailable)
		router.POST("/api/v1/swaps/:id/decision", localActor, unavailable)
	}
}
