package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
)

const localFamily = "local-synthetic-family"

// NewRouter serves only synthetic local data. Local actor headers are not authentication.
func NewRouter(store *message.Store) *gin.Engine {
	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(gin.Recovery())
	router.GET("/healthz", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "ok"}) })
	router.POST("/api/v1/message-checks", func(c *gin.Context) {
		var input message.Draft
		if err := decodeInput(c, &input, false); err != nil {
			respondErr(c, err)
			return
		}
		c.JSON(http.StatusOK, message.Check(input.Subject, input.Body, nil))
	})
	messages := router.Group("/api/v1/messages", localActor)
	messages.GET("", func(c *gin.Context) { c.JSON(http.StatusOK, store.List(localFamily)) })
	messages.POST("", func(c *gin.Context) {
		var input message.Draft
		if err := decodeInput(c, &input, true); err != nil {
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
	return router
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
	status, code, description := http.StatusServiceUnavailable, "store_unavailable", "The message could not be saved. Retry with the same command identity."
	var maxBytes *http.MaxBytesError
	switch {
	case errors.As(err, &maxBytes):
		status, code, description = 413, "body_too_large", "The request is too large."
	case errors.Is(err, message.ErrInvalid):
		status, code, description = 400, "invalid_input", "Enter a message up to 8,000 characters and a subject up to 200 characters."
	case errors.Is(err, message.ErrBlocked):
		status, code, description = 422, "message_blocked", "Reword abusive language or threats before sending."
	case errors.Is(err, message.ErrConfirmation):
		status, code, description = 409, "confirmation_required", "Review the concerns and confirm before sending this wording."
	case errors.Is(err, message.ErrConflict):
		status, code, description = 409, "command_conflict", "This command identity was already used for different content. Refresh before trying again."
	}
	c.JSON(status, contract.Error{Code: code, Message: description})
}

func decodeInput(c *gin.Context, input *message.Draft, send bool) error {
	contentType, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil || contentType != "application/json" {
		return message.ErrInvalid
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 40000)
	content, err := io.ReadAll(c.Request.Body)
	if err != nil {
		return err
	}
	if !utf8.Valid(content) {
		return message.ErrInvalid
	}
	decoder := json.NewDecoder(strings.NewReader(string(content)))
	token, err := decoder.Token()
	if err != nil || token != json.Delim('{') {
		return message.ErrInvalid
	}
	seen := map[string]bool{}
	for decoder.More() {
		key, err := decoder.Token()
		if err != nil {
			return message.ErrInvalid
		}
		name, ok := key.(string)
		if !ok || seen[name] {
			return message.ErrInvalid
		}
		seen[name] = true
		value, err := decoder.Token()
		if err != nil {
			return message.ErrInvalid
		}
		switch name {
		case "subject":
			input.Subject, ok = value.(string)
		case "body":
			input.Body, ok = value.(string)
		case "confirmed":
			if !send {
				return message.ErrInvalid
			}
			input.Confirmed, ok = value.(bool)
		default:
			return message.ErrInvalid
		}
		if !ok {
			return message.ErrInvalid
		}
	}
	if !seen["subject"] || !seen["body"] || (send && !seen["confirmed"]) {
		return message.ErrInvalid
	}
	if token, err := decoder.Token(); err != nil || token != json.Delim('}') {
		return message.ErrInvalid
	}
	if _, err := decoder.Token(); err != io.EOF {
		return message.ErrInvalid
	}
	input.Subject = strings.TrimSpace(input.Subject)
	input.Body = strings.TrimSpace(input.Body)
	if input.Body == "" || utf8.RuneCountInString(input.Body) > 8000 || utf8.RuneCountInString(input.Subject) > 200 {
		return message.ErrInvalid
	}
	return nil
}
