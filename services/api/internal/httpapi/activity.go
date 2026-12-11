package httpapi

import (
	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/delivery"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

// AddActivityRoutes exposes delivered metadata with current workspace authorization.
func AddActivityRoutes(router *gin.Engine, store *delivery.Store) {
	router.GET("/api/v1/activity", func(c *gin.Context) {
		principal, ok := identity.FromContext(c.Request.Context())
		if !ok {
			c.JSON(401, contract.Error{Code: "session_required", Message: "Sign in with Google to continue."})
			return
		}
		page, err := store.List(c.Request.Context(), principal, c.Query("cursor"))
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(200, page)
	})
}
