package httpapi

import (
	"errors"
	"fmt"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/care"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/governance"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/message"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/places"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/storage"
)

type failFunc func(*gin.Context, error)

type apiError struct {
	status        int
	code, message string
	matches       []error
}

type errorTable struct {
	fallback apiError
	rules    []apiError
}

func rule(status int, code, message string, matches ...error) apiError {
	return apiError{status: status, code: code, message: message, matches: matches}
}

func (t errorTable) lookup(err error) apiError {
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		return rule(http.StatusRequestEntityTooLarge, "body_too_large", "The request is too large.")
	}
	for _, candidate := range t.rules {
		for _, match := range candidate.matches {
			if errors.Is(err, match) {
				return candidate
			}
		}
	}
	return t.fallback
}

func logUnmapped(c *gin.Context, err error) {
	root := err
	for next := errors.Unwrap(root); next != nil; next = errors.Unwrap(root) {
		root = next
	}
	attributes := []any{"route", c.FullPath(), "request_id", c.GetString(requestIDKey), "error_type", fmt.Sprintf("%T", root)}
	var database *pgconn.PgError
	if errors.As(err, &database) {
		attributes = append(attributes, "sqlstate", database.Code)
	}
	slog.ErrorContext(c.Request.Context(), "unmapped request error", attributes...)
}

func (t errorTable) fail(c *gin.Context, err error) {
	result := t.lookup(err)
	if result.code == t.fallback.code {
		logUnmapped(c, err)
	}
	c.JSON(result.status, contract.Error{Code: result.code, Message: result.message})
}

var localErrors = errorTable{
	fallback: rule(http.StatusServiceUnavailable, "store_unavailable", "This change could not be saved. Retry with the same command identity."),
	rules: []apiError{
		rule(403, "family_authority_review_required", "Family authority needs review. Use personal setup or return to your private workspace.", identity.ErrFamilyReview),
		rule(403, "swap_decision_forbidden", "Only the recipient can agree or decline this request.", family.ErrSwapRecipient),
		rule(409, "calendar_participants_required", "Care requests need exactly two current workspace members. Review workspace sharing before continuing.", family.ErrCalendarParticipants),
		rule(409, "swap_changed", "This request has already changed. Refresh its current decision.", family.ErrSwapChanged),
		rule(409, "swap_overlap", "This care period already has a pending request or agreement. Review it first.", family.ErrSwapOverlap),
		rule(409, "swap_expired", "This care period has already started. Choose a future period.", family.ErrSwapExpired),
		rule(409, "care_plan_required", "Review and apply your parenting rules before requesting a care swap.", family.ErrCarePlanRequired),
		rule(404, "swap_unavailable", "This care request is unavailable. Refresh the list.", family.ErrSwapNotFound),
		rule(404, "event_invitation_unavailable", "This event invitation is unavailable. Refresh your calendar.", family.ErrEventInvitationUnavailable),
		rule(409, "event_invitation_expired", "This event invitation has expired. Refresh your calendar.", family.ErrEventInvitationExpired),
		rule(409, "event_invitation_changed", "This event invitation changed. Refresh before responding again.", family.ErrEventInvitationChanged),
		rule(409, "event_invitation_review_required", "Review the current invitation recipient and sharing choice before saving this event.", family.ErrEventInvitation),
		rule(409, "event_review_required", "Review the event concerns and confirm before saving.", family.ErrEventReview),
		rule(400, "invalid_input", "Check the required fields, dates and limits before trying again.", errBadRequest, family.ErrCalendarInput, message.ErrInvalid, family.ErrInvalidDocument, care.ErrInvalid, places.ErrInvalid),
		rule(503, "places_unavailable", "This list could not be loaded. Type the place instead.", places.ErrUnavailable),
		rule(409, "document_review_required", "Check the terms against your document and confirm the review.", family.ErrReviewRequired),
		rule(409, "library_changed", "The document library changed. Refresh and review the current version before applying.", family.ErrRevision),
		rule(409, "stale_plan", "The applied document changed. Refresh and review the current rules before continuing.", family.ErrStalePlan),
		rule(404, "group_unavailable", "This group is unavailable. Return to your own workspace or ask its owner for an invitation.", identity.ErrNotFound),
		rule(404, "document_unavailable", "This document is unavailable. Refresh the library.", family.ErrNotFound),
		rule(422, "message_blocked", "Reword abusive language or threats before sending.", message.ErrBlocked),
		rule(409, "confirmation_required", "Review the concerns and confirm before sending this wording.", message.ErrConfirmation),
		rule(409, "command_conflict", "This command identity was already used for different content. Refresh before trying again.", message.ErrConflict),
	},
}

var cloudErrors = errorTable{
	fallback: rule(http.StatusServiceUnavailable, "cloud_unavailable", "This operation could not be confirmed. Retry with the same command identity."),
	rules: []apiError{
		rule(400, "invalid_input", "Check the required fields and limits.", errBadRequest, identity.ErrInvalid, governance.ErrInvalid),
		rule(404, "resource_unavailable", "This group, invitation or file is unavailable. Refresh your workspace.", identity.ErrNotFound),
		rule(409, "command_conflict", "This command conflicts with an existing action. Refresh before trying again.", identity.ErrConflict, governance.ErrConflict),
		rule(409, "stale_revision", "Setup changed. Refresh the current details before submitting a new command.", governance.ErrStale),
		rule(409, "development_limit", "The development account or workspace limit has been reached.", identity.ErrLimit),
		rule(409, "attachment_limit", "An event can have up to 10 attachments.", storage.ErrAttachmentLimit),
		rule(409, "upload_incomplete", "The file upload is not complete. Resume the upload or check again.", storage.ErrPending),
		rule(409, "upload_mismatch", "The uploaded file does not match its declared size, type or checksum. Resume with the original file.", storage.ErrMismatch),
	},
}

func respondErr(c *gin.Context, err error) { localErrors.fail(c, err) }
func cloudError(c *gin.Context, err error) { cloudErrors.fail(c, err) }
