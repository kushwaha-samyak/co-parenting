package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
)

type checkRequest struct {
	Subject string `json:"subject" binding:"max=200"`
	Body    string `json:"body" binding:"required,max=8000"`
}

// NewRouter serves the versioned local API without logging private payloads.
func NewRouter() *gin.Engine {
	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(gin.Recovery())
	router.GET("/healthz", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "ok"}) })
	router.POST("/api/v1/message-checks", func(c *gin.Context) {
		var input checkRequest
		if err := decodeCheck(c, &input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"code": "invalid_input", "message": "Enter a message up to 8,000 characters and a subject up to 200 characters."})
			return
		}
		c.JSON(http.StatusOK, message.Check(input.Subject, input.Body, nil))
	})
	return router
}

func decodeCheck(c *gin.Context, input *checkRequest) error {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 40000)
	decoder := json.NewDecoder(c.Request.Body)
	token, err := decoder.Token()
	if err != nil || token != json.Delim('{') {
		return errors.New("expected object")
	}
	seen := map[string]bool{}
	for decoder.More() {
		key, err := decoder.Token()
		if err != nil {
			return err
		}
		name, ok := key.(string)
		if !ok || seen[name] {
			return errors.New("duplicate field")
		}
		seen[name] = true
		switch name {
		case "subject":
			err = decoder.Decode(&input.Subject)
		case "body":
			err = decoder.Decode(&input.Body)
		default:
			return errors.New("unknown field")
		}
		if err != nil {
			return err
		}
	}
	if _, err := decoder.Token(); err != nil {
		return err
	}
	if _, err := decoder.Token(); err != io.EOF {
		return errors.New("trailing input")
	}
	input.Subject = strings.TrimSpace(input.Subject)
	input.Body = strings.TrimSpace(input.Body)
	if input.Body == "" || utf8.RuneCountInString(input.Body) > 8000 || utf8.RuneCountInString(input.Subject) > 200 {
		return errors.New("invalid length")
	}
	return nil
}
