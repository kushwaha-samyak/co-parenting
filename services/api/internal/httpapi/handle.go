package httpapi

import (
	"sync"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
)

var requestSchemas = sync.OnceValues(func() (openapi3.Schemas, error) {
	specification, err := openapi3.NewLoader().LoadFromData([]byte(contract.Specification))
	if err != nil {
		return nil, err
	}
	return specification.Components.Schemas, nil
})

// endpoint binds the request schemas and error contract shared by one surface's routes.
type endpoint struct {
	schemas openapi3.Schemas
	fail    failFunc
}

func reply[Out any](e endpoint, status int, call func(*gin.Context) (Out, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		result, err := call(c)
		if err != nil {
			e.fail(c, err)
			return
		}
		c.JSON(status, result)
	}
}

func replyToBody[In, Out any](e endpoint, schema string, limit int64, status int, call func(*gin.Context, In) (Out, error)) gin.HandlerFunc {
	return reply(e, status, func(c *gin.Context) (Out, error) {
		var input In
		if err := decodeJSON(c, &input, e.schemas[schema].Value, limit); err != nil {
			var none Out
			return none, err
		}
		return call(c, input)
	})
}
