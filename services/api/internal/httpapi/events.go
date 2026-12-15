package httpapi

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

func (s *server) registerEvents(router *gin.Engine, actor gin.HandlerFunc) {
	router.GET("/api/v1/event-invitations", actor, reply(s.endpoint, http.StatusOK, func(c *gin.Context) ([]contract.CalendarEvent, error) {
		who := requesterOf(c)
		return s.store.ReadEventInvitations(c.Request.Context(), who.Family, who.Actor)
	}))
	router.POST("/api/v1/events/:eventId/invitation-decision", actor, replyToBody(s.endpoint, "EventInvitationDecisionInput", 4096, http.StatusOK, func(c *gin.Context, in contract.EventInvitationDecisionInput) (contract.CalendarEvent, error) {
		who := requesterOf(c)
		return s.store.DecideEventInvitation(c.Request.Context(), who.Family, who.Actor, c.GetHeader("Idempotency-Key"), c.Param("eventId"), in)
	}))
	events := router.Group("/api/v1/events", actor)
	events.GET("", reply(s.endpoint, http.StatusOK, func(c *gin.Context) ([]contract.CalendarEvent, error) {
		return s.store.ReadEvents(c.Request.Context(), requesterOf(c).Family, c.Query("month"))
	}))
	events.POST("", replyToBody(s.endpoint, "EventInput", 40000, http.StatusCreated, func(c *gin.Context, in contract.EventInput) (contract.CalendarEvent, error) {
		who := requesterOf(c)
		return s.store.SaveEvent(c.Request.Context(), who.Family, who.Actor, c.GetHeader("Idempotency-Key"), in)
	}))
	router.POST("/api/v1/event-checks", actor, replyToBody(s.endpoint, "EventInput", 40000, http.StatusOK, func(c *gin.Context, in contract.EventInput) (contract.EventReview, error) {
		return s.store.ReviewEvent(c.Request.Context(), requesterOf(c).Family, in)
	}))
}
