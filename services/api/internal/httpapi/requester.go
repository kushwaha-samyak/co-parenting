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
		slog.InfoContext(c.Request.Context(), "request", "method", c.Request.Method, "route", c.FullPath(), "status", c.Writer.Status(), "duration_ms", time.Since(started).Milliseconds(), "request_id", id)
	}
}

func identityFrom(c *gin.Context) (identity.Principal, bool) {
	return identity.FromContext(c.Request.Context())
}
