package httpapi

import (
	"context"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/care"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/places"
)

type Backend interface {
	ReadMessages(context.Context, string) ([]message.Message, error)
	ReadDocuments(context.Context, string) (contract.DocumentLibrary, error)
	Preview(context.Context, string, string, string) (message.CheckResult, error)
	ReadCareMonth(context.Context, string, string) (contract.CareMonth, error)
	Send(context.Context, string, string, string, message.Draft) (message.Message, error)
	SaveDocument(context.Context, string, string, string, contract.DocumentInput) (contract.DocumentResult, error)
	ApplyDocument(context.Context, string, string, string, string, contract.ApplyDocumentInput) (contract.DocumentResult, error)
	ReadEvents(context.Context, string, string) ([]contract.CalendarEvent, error)
	ReadEventInvitations(context.Context, string, string) ([]contract.CalendarEvent, error)
	DecideEventInvitation(context.Context, string, string, string, string, contract.EventInvitationDecisionInput) (contract.CalendarEvent, error)
	ReviewEvent(context.Context, string, contract.EventInput) (contract.EventReview, error)
	SaveEvent(context.Context, string, string, string, contract.EventInput) (contract.CalendarEvent, error)
	ReadSwaps(context.Context, string, string) ([]contract.CareSwap, error)
	ReviewSwap(context.Context, string, string, contract.SwapInput) (contract.SwapPreview, error)
	RequestSwap(context.Context, string, string, string, contract.SwapInput) (contract.CareSwap, error)
	DecideSwap(context.Context, string, string, string, string, contract.SwapDecisionInput) (contract.CareSwap, error)
}

// Places suggests region and city names for a country code.
type Places interface {
	Regions(ctx context.Context, country string) ([]string, error)
	Cities(ctx context.Context, country, region string) ([]string, error)
}

type routerConfig struct {
	local  bool
	places Places
}

type RouterOption func(*routerConfig)

// WithLocalActors lets an unauthenticated loopback server pick a synthetic parent; hosted routers must not use it.
func WithLocalActors() RouterOption { return func(c *routerConfig) { c.local = true } }

// WithPlaces replaces the public place lists.
func WithPlaces(source Places) RouterOption {
	return func(c *routerConfig) { c.places = source }
}

type server struct {
	endpoint
	store Backend
}

// NewRouter requires a verified principal unless WithLocalActors is set; local actor headers are not authentication.
func NewRouter(store Backend, options ...RouterOption) (*gin.Engine, error) {
	config := routerConfig{places: places.New()}
	for _, option := range options {
		option(&config)
	}
	schemas, err := requestSchemas()
	if err != nil {
		return nil, fmt.Errorf("load API contract: %w", err)
	}
	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(requestLog(), recoverRequest(), restrictedFamilyRequests())
	s := &server{endpoint{schemas, respondErr}, store}
	actor, workspace := requesters(config.local, true), requesters(config.local, false)

	router.GET("/healthz", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "ok"}) })
	router.GET("/api/v1/session", actor, s.session)
	router.POST("/api/v1/message-checks", workspace, replyToBody(s.endpoint, "CheckInput", 40000, http.StatusOK, func(c *gin.Context, in contract.CheckInput) (message.CheckResult, error) {
		return store.Preview(c.Request.Context(), requesterOf(c).Family, in.Subject, in.Body)
	}))
	router.GET("/api/v1/care-calendar", actor, reply(s.endpoint, http.StatusOK, func(c *gin.Context) (contract.CareMonth, error) {
		months := c.QueryArray("month")
		if len(months) != 1 {
			return contract.CareMonth{}, care.ErrInvalid
		}
		return store.ReadCareMonth(c.Request.Context(), requesterOf(c).Family, months[0])
	}))
	s.registerMessages(router.Group("/api/v1/messages", actor))
	s.registerDocuments(router.Group("/api/v1/documents", actor))
	s.registerEvents(router, actor)
	router.GET("/api/v1/travel-regions", actor, reply(s.endpoint, http.StatusOK, func(c *gin.Context) (contract.TravelRegions, error) {
		names, err := config.places.Regions(c.Request.Context(), c.Query("country"))
		return contract.TravelRegions{Regions: names}, err
	}))
	router.GET("/api/v1/travel-cities", actor, reply(s.endpoint, http.StatusOK, func(c *gin.Context) (contract.TravelCities, error) {
		names, err := config.places.Cities(c.Request.Context(), c.Query("country"), c.Query("region"))
		return contract.TravelCities{Cities: names}, err
	}))
	s.registerSwaps(router, actor)
	return router, nil
}

func (s *server) session(c *gin.Context) {
	if p, ok := identityFrom(c); ok {
		c.JSON(http.StatusOK, contract.Session{Parent: contract.Alex, User: &p.User, Group: &p.Group})
		return
	}
	c.JSON(http.StatusOK, contract.Session{Parent: contract.Parent(requesterOf(c).Actor)})
}

func (s *server) registerMessages(group *gin.RouterGroup) {
	group.GET("", reply(s.endpoint, http.StatusOK, func(c *gin.Context) ([]message.Message, error) {
		return s.store.ReadMessages(c.Request.Context(), requesterOf(c).Family)
	}))
	group.POST("", replyToBody(s.endpoint, "Draft", 40000, http.StatusCreated, func(c *gin.Context, in message.Draft) (message.Message, error) {
		who := requesterOf(c)
		return s.store.Send(c.Request.Context(), who.Family, who.Actor, c.GetHeader("Idempotency-Key"), in)
	}))
}

func (s *server) registerDocuments(group *gin.RouterGroup) {
	group.GET("", reply(s.endpoint, http.StatusOK, func(c *gin.Context) (contract.DocumentLibrary, error) {
		return s.store.ReadDocuments(c.Request.Context(), requesterOf(c).Family)
	}))
	group.POST("", replyToBody(s.endpoint, "DocumentInput", 200000, http.StatusCreated, func(c *gin.Context, in contract.DocumentInput) (contract.DocumentResult, error) {
		who := requesterOf(c)
		return s.store.SaveDocument(c.Request.Context(), who.Family, who.Actor, c.GetHeader("Idempotency-Key"), in)
	}))
	group.POST("/:id/apply", replyToBody(s.endpoint, "ApplyDocumentInput", 40000, http.StatusOK, func(c *gin.Context, in contract.ApplyDocumentInput) (contract.DocumentResult, error) {
		who := requesterOf(c)
		return s.store.ApplyDocument(c.Request.Context(), who.Family, who.Actor, c.GetHeader("Idempotency-Key"), c.Param("id"), in)
	}))
}
