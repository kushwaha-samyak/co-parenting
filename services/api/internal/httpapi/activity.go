package httpapi

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/delivery"
)

// AddActivityRoutes exposes delivered metadata with current workspace authorization.
func AddActivityRoutes(router *gin.Engine, store *delivery.Store) {
	e := endpoint{fail: cloudError}
	router.GET("/api/v1/activity", requireSession, reply(e, http.StatusOK, func(c *gin.Context) (contract.ActivityPage, error) {
		return store.List(c.Request.Context(), principalOf(c), c.Query("cursor"))
	}))
}
