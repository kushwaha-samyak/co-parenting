package httpapi

import (
	"context"
	"errors"
	"fmt"
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/care"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
)

const localFamily = "local-synthetic-family"

// NewRouter serves only synthetic local data. Local actor headers are not authentication.
type Backend interface {
	ReadMessages(context.Context, string) ([]message.Message, error)
	ReadDocuments(context.Context, string) (contract.DocumentLibrary, error)
	Preview(context.Context, string, string, string) (message.CheckResult, error)
	ReadCareMonth(context.Context, string, string) (contract.CareMonth, error)
	Send(context.Context, string, string, string, message.Draft) (message.Message, error)
	SaveDocument(context.Context, string, string, string, contract.DocumentInput) (contract.DocumentResult, error)
	ApplyDocument(context.Context, string, string, string, string, contract.ApplyDocumentInput) (contract.DocumentResult, error)
}

func NewRouter(store Backend) (*gin.Engine, error) {
	specification, err := openapi3.NewLoader().LoadFromData([]byte(contract.Specification))
	if err != nil {
		return nil, fmt.Errorf("load API contract: %w", err)
	}
	schemas := specification.Components.Schemas

	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(gin.Recovery())
	router.GET("/api/v1/session", localActor, func(c *gin.Context) {
		if p, ok := identity.FromContext(c.Request.Context()); ok {
			c.JSON(http.StatusOK, contract.Session{Parent: contract.Alex, User: &p.User, Group: &p.Group})
			return
		}
		c.JSON(http.StatusOK, contract.Session{Parent: contract.Parent(c.GetString("localParent"))})
	})
	registerCalendar(router, store, schemas)
	router.GET("/healthz", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "ok"}) })
	router.POST("/api/v1/message-checks", func(c *gin.Context) {
		var input contract.CheckInput
		if err := decodeJSON(c, &input, schemas["CheckInput"].Value, 40000); err != nil {
			respondErr(c, err)
			return
		}
		result, err := store.Preview(c.Request.Context(), requestFamily(c), input.Subject, input.Body)
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, result)
	})
	messages := router.Group("/api/v1/messages", localActor)
	messages.GET("", func(c *gin.Context) {
		result, err := store.ReadMessages(c.Request.Context(), requestFamily(c))
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, result)
	})
	messages.POST("", func(c *gin.Context) {
		var input message.Draft
		if err := decodeJSON(c, &input, schemas["Draft"].Value, 40000); err != nil {
			respondErr(c, err)
			return
		}
		sent, err := store.Send(c.Request.Context(), requestFamily(c), c.GetString("localParent"), c.GetHeader("Idempotency-Key"), input)
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusCreated, sent)
	})
	documents := router.Group("/api/v1/documents", localActor)
	documents.GET("", func(c *gin.Context) {
		result, err := store.ReadDocuments(c.Request.Context(), requestFamily(c))
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, result)
	})
	documents.POST("", func(c *gin.Context) {
		var input contract.DocumentInput
		if err := decodeJSON(c, &input, schemas["DocumentInput"].Value, 200000); err != nil {
			respondErr(c, err)
			return
		}
		saved, err := store.SaveDocument(c.Request.Context(), requestFamily(c), c.GetString("localParent"), c.GetHeader("Idempotency-Key"), input)
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusCreated, saved)
	})
	documents.POST("/:id/apply", func(c *gin.Context) {
		var input contract.ApplyDocumentInput
		if err := decodeJSON(c, &input, schemas["ApplyDocumentInput"].Value, 40000); err != nil {
			respondErr(c, err)
			return
		}
		saved, err := store.ApplyDocument(c.Request.Context(), requestFamily(c), c.GetString("localParent"), c.GetHeader("Idempotency-Key"), c.Param("id"), input)
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, saved)
	})
	router.GET("/api/v1/care-calendar", localActor, func(c *gin.Context) {
		months := c.QueryArray("month")
		if len(months) != 1 {
			respondErr(c, care.ErrInvalid)
			return
		}
		month, err := store.ReadCareMonth(c.Request.Context(), requestFamily(c), months[0])
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, month)
	})
	return router, nil
}

func localActor(c *gin.Context) {
	if p, ok := identity.FromContext(c.Request.Context()); ok {
		c.Set("localParent", p.User.Id)
		c.Next()
		return
	}
	actor := c.GetHeader("X-Local-Parent")
	if actor != "alex" && actor != "jordan" {
		c.AbortWithStatusJSON(http.StatusBadRequest, contract.Error{Code: "invalid_local_actor", Message: "Choose Alex or Jordan for local synthetic testing."})
		return
	}
	c.Set("localParent", actor)
	c.Next()
}

func respondErr(c *gin.Context, err error) {
	status, code, description := http.StatusServiceUnavailable, "store_unavailable", "This change could not be saved. Retry with the same command identity."
	var maxBytes *http.MaxBytesError
	switch {
	case errors.As(err, &maxBytes):
		status, code, description = 413, "body_too_large", "The request is too large."
	case errors.Is(err, family.ErrSwapRecipient):
		status, code, description = 403, "swap_decision_forbidden", "Only the recipient can agree or decline this request."
	case errors.Is(err, family.ErrCalendarParticipants):
		status, code, description = 409, "calendar_participants_required", "Care requests need exactly two current workspace members. Review workspace sharing before continuing."
	case errors.Is(err, family.ErrSwapChanged):
		status, code, description = 409, "swap_changed", "This request has already changed. Refresh its current decision."
	case errors.Is(err, family.ErrSwapOverlap):
		status, code, description = 409, "swap_overlap", "This care period already has a pending request or agreement. Review it first."
	case errors.Is(err, family.ErrSwapExpired):
		status, code, description = 409, "swap_expired", "This care period has already started. Choose a future period."
	case errors.Is(err, family.ErrCarePlanRequired):
		status, code, description = 409, "care_plan_required", "Review and apply your parenting rules before requesting a care swap."
	case errors.Is(err, family.ErrSwapNotFound):
		status, code, description = 404, "swap_unavailable", "This care request is unavailable. Refresh the list."
	case errors.Is(err, family.ErrEventReview):
		status, code, description = 409, "event_review_required", "Review the event concerns and confirm before saving."
	case errors.Is(err, family.ErrCalendarInput), errors.Is(err, message.ErrInvalid), errors.Is(err, family.ErrInvalidDocument), errors.Is(err, care.ErrInvalid):
		status, code, description = 400, "invalid_input", "Check the required fields, dates and limits before trying again."
	case errors.Is(err, family.ErrReviewRequired):
		status, code, description = 409, "document_review_required", "Check the terms against your document and confirm the review."
	case errors.Is(err, family.ErrRevision):
		status, code, description = 409, "library_changed", "The document library changed. Refresh and review the current version before applying."
	case errors.Is(err, family.ErrStalePlan):
		status, code, description = 409, "stale_plan", "The applied document changed. Refresh and review the current rules before continuing."
	case errors.Is(err, identity.ErrNotFound):
		status, code, description = 404, "group_unavailable", "This group is unavailable. Return to your own workspace or ask its owner for an invitation."
	case errors.Is(err, family.ErrNotFound):
		status, code, description = 404, "document_unavailable", "This document is unavailable. Refresh the library."
	case errors.Is(err, message.ErrBlocked):
		status, code, description = 422, "message_blocked", "Reword abusive language or threats before sending."
	case errors.Is(err, message.ErrConfirmation):
		status, code, description = 409, "confirmation_required", "Review the concerns and confirm before sending this wording."
	case errors.Is(err, message.ErrConflict):
		status, code, description = 409, "command_conflict", "This command identity was already used for different content. Refresh before trying again."
	}
	c.JSON(status, contract.Error{Code: code, Message: description})
}

func requestFamily(c *gin.Context) string {
	if p, ok := identity.FromContext(c.Request.Context()); ok {
		return p.Group.ID
	}
	return localFamily
}
