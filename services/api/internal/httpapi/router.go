package httpapi

import (
	"errors"
	"fmt"
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/care"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
)

const localFamily = "local-synthetic-family"

// NewRouter serves only synthetic local data. Local actor headers are not authentication.
func NewRouter(store *family.Store) (*gin.Engine, error) {
	specification, err := openapi3.NewLoader().LoadFromData([]byte(contract.Specification))
	if err != nil {
		return nil, fmt.Errorf("load API contract: %w", err)
	}
	schemas := specification.Components.Schemas

	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(gin.Recovery())
	router.GET("/healthz", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "ok"}) })
	router.POST("/api/v1/message-checks", func(c *gin.Context) {
		var input contract.CheckInput
		if err := decodeJSON(c, &input, schemas["CheckInput"].Value, 40000); err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, store.Check(localFamily, input.Subject, input.Body))
	})
	messages := router.Group("/api/v1/messages", localActor)
	messages.GET("", func(c *gin.Context) { c.JSON(http.StatusOK, store.List(localFamily)) })
	messages.POST("", func(c *gin.Context) {
		var input message.Draft
		if err := decodeJSON(c, &input, schemas["Draft"].Value, 40000); err != nil {
			respondErr(c, err)
			return
		}
		sent, err := store.Send(c.Request.Context(), localFamily, c.GetString("localParent"), c.GetHeader("Idempotency-Key"), input)
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusCreated, sent)
	})
	documents := router.Group("/api/v1/documents", localActor)
	documents.GET("", func(c *gin.Context) { c.JSON(http.StatusOK, store.Documents(localFamily)) })
	documents.POST("", func(c *gin.Context) {
		var input contract.DocumentInput
		if err := decodeJSON(c, &input, schemas["DocumentInput"].Value, 200000); err != nil {
			respondErr(c, err)
			return
		}
		saved, err := store.SaveDocument(c.Request.Context(), localFamily, c.GetString("localParent"), c.GetHeader("Idempotency-Key"), input)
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
		saved, err := store.ApplyDocument(c.Request.Context(), localFamily, c.GetString("localParent"), c.GetHeader("Idempotency-Key"), c.Param("id"), input)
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
		month, err := store.CareMonth(localFamily, months[0])
		if err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, month)
	})
	return router, nil
}

func localActor(c *gin.Context) {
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
	case errors.Is(err, message.ErrInvalid), errors.Is(err, family.ErrInvalidDocument), errors.Is(err, care.ErrInvalid):
		status, code, description = 400, "invalid_input", "Check the required fields, dates and limits before trying again."
	case errors.Is(err, family.ErrReviewRequired):
		status, code, description = 409, "document_review_required", "Check the terms against your document and confirm the review."
	case errors.Is(err, family.ErrRevision):
		status, code, description = 409, "library_changed", "The document library changed. Refresh and review the current version before applying."
	case errors.Is(err, family.ErrStalePlan):
		status, code, description = 409, "stale_plan", "The applied document changed. Review the updated message check before sending."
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
