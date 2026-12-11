package httpapi

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"unicode/utf8"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/gin-gonic/gin"
)

const maxJSONDepth = 16

var errBadRequest = errors.New("invalid request body")

func decodeJSON[T any](c *gin.Context, target *T, schema *openapi3.Schema, limit int64) error {
	contentType, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil || contentType != "application/json" {
		return errBadRequest
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, limit)
	content, err := io.ReadAll(c.Request.Body)
	if err != nil {
		return err
	}
	if !utf8.Valid(content) {
		return errBadRequest
	}
	decoder := json.NewDecoder(bytes.NewReader(content))
	value, err := parseStrict(decoder, 0)
	if err != nil {
		return errBadRequest
	}
	if _, err := decoder.Token(); err != io.EOF {
		return errBadRequest
	}
	if err := schema.VisitJSON(value); err != nil {
		return errBadRequest
	}
	if err := json.Unmarshal(content, target); err != nil {
		return errBadRequest
	}
	return nil
}

// parseStrict builds the generic JSON value while rejecting duplicate keys and excessive nesting.
func parseStrict(decoder *json.Decoder, depth int) (any, error) {
	if depth > maxJSONDepth {
		return nil, errBadRequest
	}
	token, err := decoder.Token()
	if err != nil {
		return nil, err
	}
	delimiter, ok := token.(json.Delim)
	if !ok {
		return token, nil
	}
	switch delimiter {
	case '{':
		object := map[string]any{}
		for decoder.More() {
			key, err := decoder.Token()
			if err != nil {
				return nil, err
			}
			name, ok := key.(string)
			if _, duplicate := object[name]; !ok || duplicate {
				return nil, errBadRequest
			}
			if object[name], err = parseStrict(decoder, depth+1); err != nil {
				return nil, err
			}
		}
		return object, closeContainer(decoder, '}')
	case '[':
		array := []any{}
		for decoder.More() {
			item, err := parseStrict(decoder, depth+1)
			if err != nil {
				return nil, err
			}
			array = append(array, item)
		}
		return array, closeContainer(decoder, ']')
	}
	return nil, errBadRequest
}

func closeContainer(decoder *json.Decoder, want json.Delim) error {
	end, err := decoder.Token()
	if err != nil || end != want {
		return errBadRequest
	}
	return nil
}
