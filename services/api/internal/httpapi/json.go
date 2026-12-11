package httpapi

import (
	"bytes"
	"encoding/json"
	"io"
	"mime"
	"net/http"
	"unicode/utf8"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
)

func decodeJSON[T any](c *gin.Context, target *T, schema *openapi3.Schema, limit int64) error {
	contentType, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil || contentType != "application/json" {
		return message.ErrInvalid
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, limit)
	content, err := io.ReadAll(c.Request.Body)
	if err != nil {
		return err
	}
	if !utf8.Valid(content) {
		return message.ErrInvalid
	}
	decoder := json.NewDecoder(bytes.NewReader(content))
	if err := consumeJSON(decoder, 0); err != nil {
		return message.ErrInvalid
	}
	if _, err := decoder.Token(); err != io.EOF {
		return message.ErrInvalid
	}
	var value any
	if err := json.Unmarshal(content, &value); err != nil {
		return message.ErrInvalid
	}
	if err := schema.VisitJSON(value); err != nil {
		return message.ErrInvalid
	}
	if err := json.Unmarshal(content, target); err != nil {
		return message.ErrInvalid
	}
	return nil
}

func consumeJSON(decoder *json.Decoder, depth int) error {
	if depth > 16 {
		return message.ErrInvalid
	}
	token, err := decoder.Token()
	if err != nil {
		return err
	}
	delimiter, ok := token.(json.Delim)
	if !ok {
		return nil
	}
	switch delimiter {
	case '{':
		seen := map[string]bool{}
		for decoder.More() {
			key, err := decoder.Token()
			if err != nil {
				return err
			}
			name, ok := key.(string)
			if !ok || seen[name] {
				return message.ErrInvalid
			}
			seen[name] = true
			if err := consumeJSON(decoder, depth+1); err != nil {
				return err
			}
		}
		end, err := decoder.Token()
		if err != nil || end != json.Delim('}') {
			return message.ErrInvalid
		}
	case '[':
		for decoder.More() {
			if err := consumeJSON(decoder, depth+1); err != nil {
				return err
			}
		}
		end, err := decoder.Token()
		if err != nil || end != json.Delim(']') {
			return message.ErrInvalid
		}
	default:
		return message.ErrInvalid
	}
	return nil
}
