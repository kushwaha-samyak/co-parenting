package httpapi

import (
	"errors"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/authority"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

// AddAuthorityRoutes composes independently authorised parent and staff operations.
func AddAuthorityRoutes(router *gin.Engine, store *authority.Store) error {
	schemas, err := requestSchemas()
	if err != nil {
		return err
	}
	e := endpoint{schemas, authorityError}
	g := router.Group("/api/v1", requireSession, func(c *gin.Context) {
		c.Header("Cache-Control", "private, no-store")
		c.Header("Vary", "Authorization, Cookie, X-Group-ID")
		if store == nil {
			c.AbortWithStatusJSON(503, contract.Error{Code: "review_unavailable", Message: "Review is unavailable. Try again later."})
		}
	})
	g.GET("/authority-policy", reply(e, 200, func(c *gin.Context) (contract.AuthorityReviewPolicy, error) { return authority.Policy(), nil }))
	g.GET("/families/:familyId/access-reviews", reply(e, 200, func(c *gin.Context) (contract.ParentAccessReviewList, error) {
		return store.ParentCases(c.Request.Context(), principalOf(c).User.Id, c.Param("familyId"))
	}))
	g.POST("/families/:familyId/access-reviews", replyToBody(e, "AccessReviewRequestInput", 4096, 201, func(c *gin.Context, in contract.AccessReviewRequestInput) (contract.AccessReviewReceipt, error) {
		return store.Request(c.Request.Context(), principalOf(c).User.Id, c.Param("familyId"), in, c.GetHeader("Idempotency-Key"))
	}))
	g.GET("/access-reviews/:reviewId", reply(e, 200, func(c *gin.Context) (contract.ParentAccessReview, error) {
		return store.ParentCase(c.Request.Context(), principalOf(c).User.Id, c.Param("reviewId"))
	}))
	g.POST("/access-reviews/:reviewId/consent", replyToBody(e, "AccessReviewConsentInput", 4096, 200, func(c *gin.Context, in contract.AccessReviewConsentInput) (contract.AccessReviewReceipt, error) {
		return store.Consent(c.Request.Context(), principalOf(c).User.Id, c.Param("reviewId"), in, c.GetHeader("Idempotency-Key"))
	}))
	g.POST("/access-reviews/:reviewId/cancel", replyToBody(e, "AccessReviewActionInput", 4096, 200, func(c *gin.Context, in contract.AccessReviewActionInput) (contract.AccessReviewReceipt, error) {
		return store.Cancel(c.Request.Context(), principalOf(c).User.Id, c.Param("reviewId"), in, c.GetHeader("Idempotency-Key"))
	}))
	g.POST("/access-reviews/:reviewId/appeals", replyToBody(e, "AccessReviewAppealInput", 4096, 201, func(c *gin.Context, in contract.AccessReviewAppealInput) (contract.AccessReviewReceipt, error) {
		return store.Appeal(c.Request.Context(), principalOf(c).User.Id, c.Param("reviewId"), in, c.GetHeader("Idempotency-Key"))
	}))
	g.GET("/reviewer/access", reply(e, 200, func(c *gin.Context) (contract.ReviewerAccess, error) {
		return store.Roles(c.Request.Context(), principalOf(c).User.Id)
	}))
	g.GET("/reviewer/reviews", reply(e, 200, func(c *gin.Context) (contract.ReviewerQueue, error) {
		return store.Queue(c.Request.Context(), principalOf(c).User.Id, c.Query("cursor"))
	}))
	g.GET("/reviewer/reviews/:reviewId", reply(e, 200, func(c *gin.Context) (contract.StaffAccessReview, error) {
		return store.StaffCase(c.Request.Context(), principalOf(c).User.Id, c.Param("reviewId"))
	}))
	g.POST("/reviewer/reviews/:reviewId/claim", replyToBody(e, "AccessReviewClaimInput", 4096, 200, func(c *gin.Context, in contract.AccessReviewClaimInput) (contract.AccessReviewReceipt, error) {
		return store.Claim(c.Request.Context(), principalOf(c).User.Id, c.Param("reviewId"), in, c.GetHeader("Idempotency-Key"))
	}))
	g.POST("/reviewer/reviews/:reviewId/proposal", replyToBody(e, "AccessReviewProposalInput", 4096, 200, func(c *gin.Context, in contract.AccessReviewProposalInput) (contract.AccessReviewReceipt, error) {
		return store.Propose(c.Request.Context(), principalOf(c).User.Id, c.Param("reviewId"), in, c.GetHeader("Idempotency-Key"))
	}))
	g.POST("/reviewer/reviews/:reviewId/decision", replyToBody(e, "AccessReviewDecisionInput", 4096, 200, func(c *gin.Context, in contract.AccessReviewDecisionInput) (contract.AccessReviewReceipt, error) {
		return store.Decide(c.Request.Context(), principalOf(c).User.Id, c.Param("reviewId"), in, c.GetHeader("Idempotency-Key"))
	}))
	g.GET("/families/:familyId/children", reply(e, 200, func(c *gin.Context) (contract.ReviewedChildProfiles, error) {
		return store.Children(c.Request.Context(), principalOf(c).User.Id, c.Param("familyId"))
	}))
	g.GET("/children/:childId", reply(e, 200, func(c *gin.Context) (contract.ReviewedChildProfile, error) {
		return store.Child(c.Request.Context(), principalOf(c).User.Id, c.Param("childId"))
	}))
	g.PUT("/children/:childId", replyToBody(e, "ReviewedChildProfileInput", 4096, 200, func(c *gin.Context, in contract.ReviewedChildProfileInput) (contract.ChildProfileReceipt, error) {
		return store.SaveChild(c.Request.Context(), principalOf(c).User.Id, c.Param("childId"), in, c.GetHeader("Idempotency-Key"))
	}))
	return nil
}
func authorityError(c *gin.Context, err error) {
	status, code, message := 0, "", ""
	switch {
	case errors.Is(err, authority.ErrInvalid):
		status, code, message = 400, "invalid_review", "Review the required confirmations and current policy."
	case errors.Is(err, authority.ErrDenied):
		status, code, message = 403, "review_denied", "This review action is unavailable for this account or state."
	case errors.Is(err, authority.ErrExpired):
		status, code, message = 409, "review_expired", "The 48-hour request has expired. Start a new request and obtain both parents' consent again."
	case errors.Is(err, authority.ErrStale):
		status, code, message = 409, "stale_revision", "The review or access changed. Reload and review the current version."
	case errors.Is(err, authority.ErrConflict):
		status, code, message = 409, "command_conflict", "The command conflicts with an existing request. Recover the original result before starting another."
	case errors.Is(err, authority.ErrLimit):
		status, code, message = 409, "review_limit", "The development review limit has been reached."
	case errors.Is(err, authority.ErrAccess):
		status, code, message = 403, "child_access_review_required", "Current reviewed permission is required for this child profile."
	default:
		cloudError(c, err)
		return
	}
	c.AbortWithStatusJSON(status, contract.Error{Code: code, Message: message})
}
