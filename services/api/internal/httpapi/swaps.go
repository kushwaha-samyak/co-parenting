package httpapi

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

func (s *server) registerSwaps(router *gin.Engine, actor gin.HandlerFunc) {
	router.POST("/api/v1/swap-checks", actor, replyToBody(s.endpoint, "SwapInput", 40000, http.StatusOK, func(c *gin.Context, in contract.SwapInput) (contract.SwapPreview, error) {
		who := requesterOf(c)
		return s.store.ReviewSwap(c.Request.Context(), who.Family, who.Actor, in)
	}))
	swaps := router.Group("/api/v1/swaps", actor)
	swaps.GET("", reply(s.endpoint, http.StatusOK, func(c *gin.Context) ([]contract.CareSwap, error) {
		return s.store.ReadSwaps(c.Request.Context(), requesterOf(c).Family, c.Query("month"))
	}))
	swaps.POST("", replyToBody(s.endpoint, "SwapInput", 40000, http.StatusCreated, func(c *gin.Context, in contract.SwapInput) (contract.CareSwap, error) {
		who := requesterOf(c)
		return s.store.RequestSwap(c.Request.Context(), who.Family, who.Actor, c.GetHeader("Idempotency-Key"), in)
	}))
	swaps.POST("/:id/decision", replyToBody(s.endpoint, "SwapDecisionInput", 40000, http.StatusOK, func(c *gin.Context, in contract.SwapDecisionInput) (contract.CareSwap, error) {
		who := requesterOf(c)
		return s.store.DecideSwap(c.Request.Context(), who.Family, who.Actor, c.GetHeader("Idempotency-Key"), c.Param("id"), in)
	}))
}
