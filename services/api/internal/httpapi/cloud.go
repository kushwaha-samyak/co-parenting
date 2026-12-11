package httpapi

import (
	"errors"
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/storage"
	"net/http"
)

// AddCloudRoutes exposes identity/group/file owners only in the authenticated hosted runtime.
func AddCloudRoutes(router *gin.Engine, users *identity.Store, files *storage.Service) error {
	spec, err := openapi3.NewLoader().LoadFromData([]byte(contract.Specification))
	if err != nil {
		return err
	}
	schemas := spec.Components.Schemas
	cloud := router.Group("/api/v1", func(c *gin.Context) {
		if _, ok := identity.FromContext(c.Request.Context()); !ok {
			c.AbortWithStatusJSON(401, contract.Error{Code: "session_required", Message: "Sign in with Google to continue."})
		}
	})
	cloud.GET("/profile", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		result, err := users.Profile(c.Request.Context(), p)
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(200, result)
	})
	cloud.PUT("/profile", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		var input contract.ProfilePhotoInput
		if err := decodeJSON(c, &input, schemas["ProfilePhotoInput"].Value, 710000); err != nil {
			cloudError(c, identity.ErrInvalid)
			return
		}
		result, err := users.SetPhoto(c.Request.Context(), p, input)
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(200, result)
	})
	cloud.GET("/groups", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		result, err := users.Groups(c.Request.Context(), p.User.Id)
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(200, result)
	})
	cloud.POST("/groups", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		var input contract.GroupInput
		if err := decodeJSON(c, &input, schemas["GroupInput"].Value, 4096); err != nil {
			cloudError(c, err)
			return
		}
		result, err := users.CreateGroup(c.Request.Context(), p.User.Id, input.Name, c.GetHeader("Idempotency-Key"))
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(201, result)
	})
	cloud.GET("/groups/:groupId/members", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		result, err := users.Members(c.Request.Context(), p.User.Id, c.Param("groupId"))
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(200, result)
	})
	cloud.DELETE("/groups/:groupId/members/:userId", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		if err := users.Remove(c.Request.Context(), p.User.Id, c.Param("groupId"), c.Param("userId")); err != nil {
			cloudError(c, err)
			return
		}
		c.Status(204)
	})
	cloud.POST("/groups/:groupId/invitations", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		var input contract.InvitationInput
		if err := decodeJSON(c, &input, schemas["InvitationInput"].Value, 4096); err != nil {
			cloudError(c, err)
			return
		}
		result, err := users.Invite(c.Request.Context(), p.User.Id, c.Param("groupId"), input.Email, c.GetHeader("Idempotency-Key"))
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(201, result)
	})
	cloud.GET("/invitations", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		result, err := users.Invitations(c.Request.Context(), p.User.Id)
		if err != nil {
			cloudError(c, err)
			return
		}
		if result == nil {
			result = []contract.Invitation{}
		}
		c.JSON(200, result)
	})
	cloud.POST("/invitations/:invitationId/accept", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		var input contract.JoinInput
		if err := decodeJSON(c, &input, schemas["JoinInput"].Value, 4096); err != nil {
			cloudError(c, err)
			return
		}
		if !input.Confirmed {
			cloudError(c, identity.ErrInvalid)
			return
		}
		result, err := users.Accept(c.Request.Context(), p.User.Id, c.Param("invitationId"))
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(200, result)
	})
	cloud.GET("/files", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		result, err := files.List(c.Request.Context(), p, c.Query("cursor"))
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(200, result)
	})
	cloud.POST("/files/uploads", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		var input contract.FileInput
		if err := decodeJSON(c, &input, schemas["FileInput"].Value, 4096); err != nil {
			cloudError(c, err)
			return
		}
		result, err := files.Prepare(c.Request.Context(), p, input, c.GetHeader("Idempotency-Key"))
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(201, result)
	})
	cloud.POST("/files/:fileId/retry", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		result, err := files.Retry(c.Request.Context(), p, c.Param("fileId"))
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(200, result)
	})
	cloud.POST("/files/:fileId/complete", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		result, err := files.Complete(c.Request.Context(), p, c.Param("fileId"))
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(200, result)
	})
	cloud.POST("/files/:fileId/download", func(c *gin.Context) {
		p, _ := identity.FromContext(c.Request.Context())
		result, err := files.Link(c.Request.Context(), p, c.Param("fileId"))
		if err != nil {
			cloudError(c, err)
			return
		}
		c.JSON(200, result)
	})
	return nil
}
func cloudError(c *gin.Context, err error) {
	status, code, message := 503, "cloud_unavailable", "This operation could not be confirmed. Retry with the same command identity."
	switch {
	case errors.Is(err, identity.ErrInvalid):
		status, code, message = 400, "invalid_input", "Check the required fields and file limits."
	case errors.Is(err, identity.ErrNotFound):
		status, code, message = 404, "resource_unavailable", "This group, invitation or file is unavailable. Refresh your workspace."
	case errors.Is(err, identity.ErrConflict):
		status, code, message = 409, "command_conflict", "This command conflicts with an existing action. Refresh before trying again."
	case errors.Is(err, identity.ErrLimit):
		status, code, message = 409, "development_limit", "The development account or workspace limit has been reached."
	case errors.Is(err, storage.ErrPending):
		status, code, message = 409, "upload_incomplete", "The file upload is not complete. Resume the upload or check again."
	case errors.Is(err, storage.ErrMismatch):
		status, code, message = 409, "upload_mismatch", "The uploaded file does not match its declared size, type or checksum. Resume with the original file."
	default:
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			status, code, message = 413, "body_too_large", "This request is too large."
		}
	}
	c.JSON(status, contract.Error{Code: code, Message: message})
}
