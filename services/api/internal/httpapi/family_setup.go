package httpapi

import (
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

func restrictedFamilyRequests() gin.HandlerFunc {
	return func(c *gin.Context) {
		principal, ok := identity.FromContext(c.Request.Context())
		if !ok || !identity.RestrictedFamily(principal.Group) || !strings.HasPrefix(c.Request.URL.Path, "/api/") {
			return
		}
		switch c.Request.Method + " " + c.FullPath() {
		case "GET /api/v1/files", "POST /api/v1/files/uploads", "POST /api/v1/files/:fileId/manage", "GET /api/v1/files/:fileId/shares",
			"POST /api/v1/files/:fileId/retry", "POST /api/v1/files/:fileId/complete", "POST /api/v1/files/:fileId/download",
			"GET /api/v1/authority-policy", "GET /api/v1/families/:familyId/access-reviews", "POST /api/v1/families/:familyId/access-reviews",
			"GET /api/v1/access-reviews/:reviewId", "POST /api/v1/access-reviews/:reviewId/consent", "POST /api/v1/access-reviews/:reviewId/cancel", "POST /api/v1/access-reviews/:reviewId/appeals",
			"GET /api/v1/families/:familyId/children", "GET /api/v1/children/:childId", "PUT /api/v1/children/:childId", "GET /api/v1/activity",
			"GET /api/v1/reviewer/access", "GET /api/v1/reviewer/reviews", "GET /api/v1/reviewer/reviews/:reviewId", "POST /api/v1/reviewer/reviews/:reviewId/claim", "POST /api/v1/reviewer/reviews/:reviewId/proposal", "POST /api/v1/reviewer/reviews/:reviewId/decision",
			"GET /api/v1/session", "GET /api/v1/groups", "POST /api/v1/groups", "POST /api/v1/families",
			"GET /api/v1/groups/:groupId/members", "GET /api/v1/groups/:groupId/invitations", "POST /api/v1/groups/:groupId/invitations",
			"GET /api/v1/invitations", "DELETE /api/v1/invitations/:invitationId", "POST /api/v1/invitations/:invitationId/accept",
			"GET /api/v1/parents", "GET /api/v1/profile", "PATCH /api/v1/profile", "PUT /api/v1/profile",
			"GET /api/v1/location-options", "GET /api/v1/onboarding", "PUT /api/v1/profile/residence",
			"GET /api/v1/profile/policy-acceptance", "PUT /api/v1/profile/policy-acceptance",
			"PUT /api/v1/groups/:groupId/care-declaration", "GET /api/v1/groups/:groupId/care-context":
			return
		default:
			c.AbortWithStatusJSON(403, contract.Error{Code: "family_authority_review_required", Message: "Family authority needs review. Use personal setup or return to your private workspace."})
		}
	}
}
