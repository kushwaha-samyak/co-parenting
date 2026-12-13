package httpapi

import (
	"errors"
	"net/http"
	"net/url"
	"regexp"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/calendarlink"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

// AddCalendarRoutes binds external connections only to a verified personal membership.
func AddCalendarRoutes(router *gin.Engine, service *calendarlink.Service) error {
	schemas, err := requestSchemas()
	if err != nil {
		return err
	}
	e := endpoint{schemas, calendarError}
	group := router.Group("/api/v1", requireSession, func(c *gin.Context) {
		c.Header("Cache-Control", "private, no-store")
		if service == nil {
			c.AbortWithStatusJSON(503, contract.Error{Code: "calendar_connection_unavailable", Message: "Calendar connections are unavailable. Your shared calendar remains in the app."})
		}
	})
	group.GET("/calendar-connection", reply(e, 200, func(c *gin.Context) (contract.CalendarConnection, error) {
		return service.Status(c.Request.Context(), calendarPrincipal(c))
	}))
	group.PUT("/calendar-connection", replyToBody(e, "CalendarPreferences", 4096, 200, func(c *gin.Context, in contract.CalendarPreferences) (contract.CalendarConnection, error) {
		return service.Preferences(c.Request.Context(), calendarPrincipal(c), in)
	}))
	group.DELETE("/calendar-connection", reply(e, 200, func(c *gin.Context) (contract.CalendarConnection, error) {
		return service.Disconnect(c.Request.Context(), calendarPrincipal(c))
	}))
	group.POST("/calendar-connection/authorizations", replyToBody(e, "CalendarAuthorizationInput", 4096, 201, func(c *gin.Context, in contract.CalendarAuthorizationInput) (contract.CalendarAuthorization, error) {
		if !in.Confirmed {
			return contract.CalendarAuthorization{}, calendarlink.ErrInvalid
		}
		return service.Start(c.Request.Context(), calendarPrincipal(c))
	}))
	group.POST("/calendar-connection/authorizations/complete", replyToBody(e, "CalendarAuthorizationComplete", 8192, 200, func(c *gin.Context, in contract.CalendarAuthorizationComplete) (contract.CalendarConnection, error) {
		return service.Complete(c.Request.Context(), calendarPrincipal(c), in)
	}))
	group.GET("/calendar-exports", reply(e, 200, func(c *gin.Context) (contract.CalendarExports, error) {
		return service.Exports(c.Request.Context(), calendarPrincipal(c))
	}))
	group.PUT("/notification-devices/:installationId", replyToBody(e, "NotificationDeviceInput", 4096, 204, func(c *gin.Context, in contract.NotificationDeviceInput) (any, error) {
		return nil, service.Device(c.Request.Context(), calendarPrincipal(c), c.Param("installationId"), in.Token)
	}))
	group.DELETE("/notification-devices/:installationId", func(c *gin.Context) {
		if err := service.RemoveDevice(c.Request.Context(), calendarPrincipal(c), c.Param("installationId")); err != nil {
			e.fail(c, err)
			return
		}
		c.Status(204)
	})
	router.GET("/calendar/callback", func(c *gin.Context) { CalendarCallback(c.Writer, c.Request) })
	return nil
}
func calendarError(c *gin.Context, err error) {
	status, code, message := 503, "calendar_connection_unavailable", "Calendar sync could not be confirmed. Check the connection and retry."
	switch {
	case errors.Is(err, calendarlink.ErrInvalid):
		status, code, message = 400, "invalid_calendar_preferences", "Check the calendar choices, time and reminder settings."
	case errors.Is(err, calendarlink.ErrConflict):
		status, code, message = 409, "calendar_connection_changed", "The calendar connection changed. Reopen connections and try again."
	case errors.Is(err, calendarlink.ErrReconnect):
		status, code, message = 409, "calendar_reconnect_required", "Connect Google Calendar again to restore permission."
	case errors.Is(err, calendarlink.ErrUnavailable):
	default:
		cloudError(c, err)
		return
	}
	c.JSON(status, contract.Error{Code: code, Message: message})
}

var callbackState = regexp.MustCompile(`^[A-Za-z0-9_-]{32,128}$`)

// CalendarCallback only returns an OAuth code; the authenticated completion verifies its account-bound state and PKCE.
func CalendarCallback(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Referrer-Policy", "no-referrer")
	q := r.URL.Query()
	state := q.Get("state")
	if len(r.URL.RawQuery) > 8192 || len(q["state"]) != 1 || !callbackState.MatchString(state) || len(q["code"]) > 1 || len(q["error"]) > 1 {
		http.Error(w, "Calendar connection could not be confirmed.", 400)
		return
	}
	out := url.Values{"state": {state}}
	if q.Get("error") != "" {
		out.Set("error", "cancelled")
	} else {
		code := q.Get("code")
		if len(code) == 0 || len(code) > 4096 {
			http.Error(w, "Calendar connection could not be confirmed.", 400)
			return
		}
		out.Set("code", code)
	}
	http.Redirect(w, r, "commonground://calendar-connect?"+out.Encode(), 302)
}

func calendarPrincipal(c *gin.Context) identity.Principal {
	p, _ := identity.FromContext(c.Request.Context())
	return p
}
