package httpapi

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

const (
	localFamily   = "local-synthetic-family"
	requesterKey  = "requester"
	requestIDKey  = "requestID"
	requestHeader = "X-Request-Id"
)

// requester is the actor and workspace a request acts for, resolved once by middleware.
type requester struct{ Actor, Family string }

func requesterOf(c *gin.Context) requester { return c.MustGet(requesterKey).(requester) }

func principalOf(c *gin.Context) identity.Principal {
	p, _ := identityFrom(c)
	return p
}

func abortSessionRequired(c *gin.Context) {
	c.AbortWithStatusJSON(http.StatusUnauthorized, contract.Error{Code: "session_required", Message: "Sign in with Google to continue."})
}

// requesters resolves the verified principal; only the local server may fall back to the synthetic actor header.
func requesters(local bool, requireActor bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		if p, ok := identity.FromContext(c.Request.Context()); ok {
			c.Set(requesterKey, requester{Actor: p.User.Id, Family: p.Group.ID})
			c.Next()
			return
		}
		if !local {
			abortSessionRequired(c)
			return
		}
		actor := c.GetHeader("X-Local-Parent")
		if requireActor && actor != "alex" && actor != "jordan" {
			c.AbortWithStatusJSON(http.StatusBadRequest, contract.Error{Code: "invalid_local_actor", Message: "Choose Alex or Jordan for local synthetic testing."})
			return
		}
		c.Set(requesterKey, requester{Actor: actor, Family: localFamily})
		c.Next()
	}
}

func requireSession(c *gin.Context) {
	if _, ok := identity.FromContext(c.Request.Context()); !ok {
		abortSessionRequired(c)
	}
}

func requestLog() gin.HandlerFunc {
	return func(c *gin.Context) {
		started := time.Now()
		id := uuid.NewString()
		c.Set(requestIDKey, id)
		c.Header(requestHeader, id)
		c.Next()
		method := c.Request.Method
		switch method {
		case http.MethodGet, http.MethodHead, http.MethodPost, http.MethodPut, http.MethodPatch, http.MethodDelete, http.MethodOptions, http.MethodConnect, http.MethodTrace:
		default:
			method = "OTHER"
		}
		slog.InfoContext(c.Request.Context(), "request", "method", method, "route", c.FullPath(), "status", c.Writer.Status(), "duration_ms", time.Since(started).Milliseconds(), "request_id", id)
	}
}

func recoverRequest() gin.HandlerFunc {
	return func(c *gin.Context) {
		defer func() {
			if recover() != nil {
				slog.ErrorContext(c.Request.Context(), "request panic", "route", c.FullPath(), "request_id", c.GetString(requestIDKey))
				c.AbortWithStatusJSON(http.StatusInternalServerError, contract.Error{Code: "internal_error", Message: "This operation could not be confirmed. Retry with the same command identity."})
			}
		}()
		c.Next()
	}
}

func identityFrom(c *gin.Context) (identity.Principal, bool) {
	return identity.FromContext(c.Request.Context())
}
