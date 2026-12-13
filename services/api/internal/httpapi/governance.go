package httpapi

import (
	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/governance"
	"net/http"
)

// AddGovernanceRoutes exposes declarations only; it never grants family/legal authority.
func AddGovernanceRoutes(router *gin.Engine, store *governance.Store) error {
	schemas, err := requestSchemas()
	if err != nil {
		return err
	}
	e := endpoint{schemas, cloudError}
	group := router.Group("/api/v1", requireSession, func(c *gin.Context) {
		c.Header("Cache-Control", "private, no-store")
		c.Header("Vary", "Authorization, Cookie, X-Group-ID")
		if store == nil {
			c.AbortWithStatusJSON(http.StatusServiceUnavailable, contract.Error{Code: "governance_unavailable", Message: "Setup is unavailable. Try again later."})
		}
	})
	group.GET("/profile/policy-acceptance", reply(e, http.StatusOK, func(c *gin.Context) (contract.PolicyAcceptance, error) {
		return store.PolicyAcceptance(c.Request.Context(), principalOf(c).User.Id)
	}))
	group.PUT("/profile/policy-acceptance", replyToBody(e, "PolicyAcceptanceInput", 4096, http.StatusOK, func(c *gin.Context, input contract.PolicyAcceptanceInput) (contract.PolicyAcceptance, error) {
		return store.AcceptPolicies(c.Request.Context(), principalOf(c).User.Id, input, c.GetHeader("Idempotency-Key"))
	}))
	group.GET("/location-options", reply(e, http.StatusOK, func(c *gin.Context) (contract.LocationCatalogue, error) { return store.Catalogue(c.Request.Context()) }))
	group.GET("/onboarding", reply(e, http.StatusOK, func(c *gin.Context) (contract.GovernanceOnboarding, error) {
		return store.Onboarding(c.Request.Context(), principalOf(c))
	}))
	group.PUT("/profile/residence", replyToBody(e, "ResidenceInput", 4096, http.StatusOK, func(c *gin.Context, input contract.ResidenceInput) (contract.GovernanceReceipt, error) {
		return store.SetResidence(c.Request.Context(), principalOf(c).User.Id, input, c.GetHeader("Idempotency-Key"))
	}))
	group.GET("/groups/:groupId/care-context", reply(e, http.StatusOK, func(c *gin.Context) (contract.CareContext, error) {
		return store.CareContext(c.Request.Context(), principalOf(c).User.Id, c.Param("groupId"))
	}))
	group.PUT("/groups/:groupId/care-declaration", replyToBody(e, "CareDeclarationInput", 4096, http.StatusOK, func(c *gin.Context, input contract.CareDeclarationInput) (contract.GovernanceReceipt, error) {
		return store.SetCareDeclaration(c.Request.Context(), principalOf(c).User.Id, c.Param("groupId"), input, c.GetHeader("Idempotency-Key"))
	}))
	return nil
}
