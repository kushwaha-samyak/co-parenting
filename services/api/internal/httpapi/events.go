package httpapi

import (
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"net/http"
)

func registerEvents(router *gin.Engine, store eventBackend, schemas openapi3.Schemas) {
	events := router.Group("/api/v1/events", localActor)
	events.GET("", func(c *gin.Context) {
		result, err := store.ReadEvents(c.Request.Context(), requestFamily(c), c.Query("month"))
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, result)
	})
	events.POST("", func(c *gin.Context) {
		var input contract.EventInput
		if err := decodeJSON(c, &input, schemas["EventInput"].Value, 40000); err != nil {
			respondErr(c, err)
			return
		}
		result, err := store.SaveEvent(c.Request.Context(), requestFamily(c), c.GetString("localParent"), c.GetHeader("Idempotency-Key"), input)
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusCreated, result)
	})
	router.POST("/api/v1/event-checks", localActor, func(c *gin.Context) {
		var input contract.EventInput
		if err := decodeJSON(c, &input, schemas["EventInput"].Value, 40000); err != nil {
			respondErr(c, err)
			return
		}
		result, err := store.ReviewEvent(c.Request.Context(), requestFamily(c), input)
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, result)
	})
}
