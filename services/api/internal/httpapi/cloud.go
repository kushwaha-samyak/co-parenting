package httpapi

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/storage"
)

type cloud struct {
	endpoint
	users *identity.Store
	files *storage.Service
}

// AddCloudRoutes exposes identity/group/file owners only in the authenticated hosted runtime.
func AddCloudRoutes(router *gin.Engine, users *identity.Store, files *storage.Service) error {
	schemas, err := requestSchemas()
	if err != nil {
		return err
	}
	c := &cloud{endpoint{schemas, cloudError}, users, files}
	group := router.Group("/api/v1", requireSession)
	c.registerProfile(group)
	c.registerGroups(group)
	c.registerFiles(group)
	return nil
}

func (c *cloud) registerProfile(group *gin.RouterGroup) {
	group.GET("/parents", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) ([]contract.ParentMatch, error) {
		return c.users.SearchParents(ctx.Request.Context(), principalOf(ctx).User.Id, ctx.Query("q"))
	}))
	group.PATCH("/profile", replyToBody(c.endpoint, "ProfileNameInput", 4096, http.StatusOK, func(ctx *gin.Context, in contract.ProfileNameInput) (contract.Profile, error) {
		return c.users.SetName(ctx.Request.Context(), principalOf(ctx), in.Name)
	}))
	group.GET("/profile", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) (contract.Profile, error) {
		return c.users.Profile(ctx.Request.Context(), principalOf(ctx))
	}))
	group.PUT("/profile", replyToBody(c.endpoint, "ProfilePhotoInput", 710000, http.StatusOK, func(ctx *gin.Context, in contract.ProfilePhotoInput) (contract.Profile, error) {
		return c.users.SetPhoto(ctx.Request.Context(), principalOf(ctx), in)
	}))
}

func (c *cloud) registerGroups(group *gin.RouterGroup) {
	group.POST("/families", replyToBody(c.endpoint, "GroupInput", 4096, http.StatusCreated, func(ctx *gin.Context, in contract.GroupInput) (contract.Group, error) {
		return c.users.CreateFamilySetup(ctx.Request.Context(), principalOf(ctx).User.Id, in.Name, ctx.GetHeader("Idempotency-Key"))
	}))
	group.GET("/groups/:groupId/invitations", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) ([]contract.Invitation, error) {
		return c.users.SentInvitations(ctx.Request.Context(), principalOf(ctx).User.Id, ctx.Param("groupId"))
	}))
	group.DELETE("/invitations/:invitationId", func(ctx *gin.Context) {
		if err := c.users.RevokeInvitation(ctx.Request.Context(), principalOf(ctx).User.Id, ctx.Param("invitationId")); err != nil {
			c.fail(ctx, err)
			return
		}
		ctx.Status(http.StatusNoContent)
	})
	group.GET("/groups", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) ([]contract.Group, error) {
		return c.users.Groups(ctx.Request.Context(), principalOf(ctx).User.Id)
	}))
	group.POST("/groups", replyToBody(c.endpoint, "GroupInput", 4096, http.StatusCreated, func(ctx *gin.Context, in contract.GroupInput) (contract.Group, error) {
		return c.users.CreateGroup(ctx.Request.Context(), principalOf(ctx).User.Id, in.Name, ctx.GetHeader("Idempotency-Key"))
	}))
	group.GET("/groups/:groupId/members", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) ([]contract.User, error) {
		return c.users.Members(ctx.Request.Context(), principalOf(ctx).User.Id, ctx.Param("groupId"))
	}))
	group.DELETE("/groups/:groupId/members/:userId", func(ctx *gin.Context) {
		if err := c.users.Remove(ctx.Request.Context(), principalOf(ctx).User.Id, ctx.Param("groupId"), ctx.Param("userId")); err != nil {
			c.fail(ctx, err)
			return
		}
		ctx.Status(http.StatusNoContent)
	})
	group.POST("/groups/:groupId/invitations", replyToBody(c.endpoint, "InvitationInput", 4096, http.StatusCreated, func(ctx *gin.Context, in contract.InvitationInput) (contract.Invitation, error) {
		return c.users.InviteParent(ctx.Request.Context(), principalOf(ctx).User.Id, ctx.Param("groupId"), in, ctx.GetHeader("Idempotency-Key"))
	}))
	group.GET("/invitations", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) ([]contract.Invitation, error) {
		invitations, err := c.users.Invitations(ctx.Request.Context(), principalOf(ctx).User.Id)
		if invitations == nil {
			invitations = []contract.Invitation{}
		}
		return invitations, err
	}))
	group.POST("/invitations/:invitationId/accept", replyToBody(c.endpoint, "JoinInput", 4096, http.StatusOK, func(ctx *gin.Context, in contract.JoinInput) (contract.Group, error) {
		if !in.Confirmed {
			return contract.Group{}, identity.ErrInvalid
		}
		return c.users.Accept(ctx.Request.Context(), principalOf(ctx).User.Id, ctx.Param("invitationId"))
	}))
}

func (c *cloud) registerFiles(group *gin.RouterGroup) {
	group.GET("/events/:eventId/attachments", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) ([]contract.FileRecord, error) {
		return c.files.EventAttachments(ctx.Request.Context(), principalOf(ctx), ctx.Param("eventId"))
	}))
	group.POST("/events/:eventId/attachments", replyToBody(c.endpoint, "EventAttachmentInput", 4096, http.StatusOK, func(ctx *gin.Context, in contract.EventAttachmentInput) (contract.FileRecord, error) {
		return c.files.AttachToEvent(ctx.Request.Context(), principalOf(ctx), ctx.Param("eventId"), in.FileID)
	}))
	group.POST("/files/:fileId/manage", replyToBody(c.endpoint, "FileCommand", 4096, http.StatusOK, func(ctx *gin.Context, in contract.FileCommand) (contract.FileCommandResult, error) {
		return c.files.Manage(ctx.Request.Context(), principalOf(ctx), ctx.Param("fileId"), in, ctx.GetHeader("Idempotency-Key"))
	}))
	group.GET("/files/:fileId/shares", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) ([]contract.FileShare, error) {
		return c.files.Shares(ctx.Request.Context(), principalOf(ctx), ctx.Param("fileId"))
	}))
	group.GET("/files", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) (contract.FilePage, error) {
		return c.files.List(ctx.Request.Context(), principalOf(ctx), storage.Query{
			FamilyID: ctx.Query("familyId"), Scope: ctx.Query("scope"), Cursor: ctx.Query("cursor"), Sort: ctx.Query("sort"), Order: ctx.Query("order"), Kind: ctx.Query("kind"), Search: ctx.Query("q"),
		})
	}))
	group.POST("/files/uploads", replyToBody(c.endpoint, "FileInput", 4096, http.StatusCreated, func(ctx *gin.Context, in contract.FileInput) (contract.FileUpload, error) {
		return c.files.Prepare(ctx.Request.Context(), principalOf(ctx), in, ctx.GetHeader("Idempotency-Key"))
	}))
	group.POST("/files/:fileId/retry", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) (contract.FileUpload, error) {
		return c.files.Retry(ctx.Request.Context(), principalOf(ctx), ctx.Param("fileId"))
	}))
	group.POST("/files/:fileId/complete", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) (contract.FileRecord, error) {
		return c.files.Complete(ctx.Request.Context(), principalOf(ctx), ctx.Param("fileId"))
	}))
	group.POST("/files/:fileId/download", reply(c.endpoint, http.StatusOK, func(ctx *gin.Context) (contract.FileLink, error) {
		return c.files.Link(ctx.Request.Context(), principalOf(ctx), ctx.Param("fileId"), ctx.DefaultQuery("disposition", "attachment"))
	}))
}
