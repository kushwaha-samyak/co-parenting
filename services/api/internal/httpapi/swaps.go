package httpapi

import (
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"net/http"
)

func registerSwaps(router *gin.Engine, store swapBackend, schemas openapi3.Schemas) {
	router.POST("/api/v1/swap-checks", localActor, func(c *gin.Context) {
		var input contract.SwapInput
		if err := decodeJSON(c, &input, schemas["SwapInput"].Value, 40000); err != nil {
			respondErr(c, err)
			return
		}
		result, err := store.ReviewSwap(c.Request.Context(), requestFamily(c), c.GetString("localParent"), input)
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, result)
	})
	swaps := router.Group("/api/v1/swaps", localActor)
	swaps.GET("", func(c *gin.Context) {
		result, err := store.ReadSwaps(c.Request.Context(), requestFamily(c), c.Query("month"))
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, result)
	})
	swaps.POST("", func(c *gin.Context) {
		var input contract.SwapInput
		if err := decodeJSON(c, &input, schemas["SwapInput"].Value, 40000); err != nil {
			respondErr(c, err)
			return
		}
		result, err := store.RequestSwap(c.Request.Context(), requestFamily(c), c.GetString("localParent"), c.GetHeader("Idempotency-Key"), input)
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusCreated, result)
	})
	swaps.POST("/:id/decision", func(c *gin.Context) {
		var input contract.SwapDecisionInput
		if err := decodeJSON(c, &input, schemas["SwapDecisionInput"].Value, 40000); err != nil {
			respondErr(c, err)
			return
		}
		result, err := store.DecideSwap(c.Request.Context(), requestFamily(c), c.GetString("localParent"), c.GetHeader("Idempotency-Key"), c.Param("id"), input)
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, result)
	})
}
