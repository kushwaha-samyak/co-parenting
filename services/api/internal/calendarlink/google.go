package calendarlink

import (
	"bytes"
	"context"
	"encoding/json"
	"golang.org/x/oauth2"
	"io"
	"net/http"
	"net/url"
	"reflect"
	"strings"
	"time"
)

const CalendarScope = "https://www.googleapis.com/auth/calendar.events.owned"

type Google struct {
	OAuth  oauth2.Config
	API    string
	Client *http.Client
}

func (g Google) client() *http.Client {
	if g.Client != nil {
		return g.Client
	}
	return &http.Client{Timeout: 8 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}
func (g Google) api() string {
	if g.API != "" {
		return g.API
	}
	return "https://www.googleapis.com/calendar/v3"
}
func (g Google) authContext(ctx context.Context) context.Context {
	return context.WithValue(ctx, oauth2.HTTPClient, g.client())
}
func (g Google) Exchange(ctx context.Context, code, verifier string) (*oauth2.Token, error) {
	token, err := g.OAuth.Exchange(g.authContext(ctx), code, oauth2.VerifierOption(verifier))
	if err != nil {
		return nil, ErrReconnect
	}
	scope, _ := token.Extra("scope").(string)
	granted := false
	for _, item := range strings.Fields(scope) {
		if item == CalendarScope {
			granted = true
		}
	}
	if token.RefreshToken == "" || !granted {
		return nil, ErrReconnect
	}
	return token, nil
}
func (g Google) Refresh(ctx context.Context, token *oauth2.Token) (*oauth2.Token, error) {
	next, err := g.OAuth.TokenSource(g.authContext(ctx), token).Token()
	if err != nil {
		if e, ok := err.(*oauth2.RetrieveError); ok && (e.ErrorCode == "invalid_grant" || e.Response.StatusCode == 401) {
			return nil, ErrReconnect
		}
		return nil, ErrUnavailable
	}
	return next, nil
}
func (g Google) call(ctx context.Context, method, path, token string, in, out any) (int, error) {
	var body io.Reader
	if in != nil {
		b, err := json.Marshal(in)
		if err != nil {
			return 0, ErrInvalid
		}
		body = bytes.NewReader(b)
	}
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, method, g.api()+path, body)
	if err != nil {
		return 0, ErrUnavailable
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	res, err := g.client().Do(req)
	if err != nil {
		return 0, ErrUnavailable
	}
	defer res.Body.Close()
	if res.StatusCode == 401 {
		return res.StatusCode, ErrReconnect
	}
	if res.StatusCode >= 200 && res.StatusCode < 300 && out != nil {
		if json.NewDecoder(io.LimitReader(res.Body, 65537)).Decode(out) != nil {
			return res.StatusCode, ErrUnavailable
		}
	}
	return res.StatusCode, nil
}

// Ensure reconciles uncertain creation without replacing provider-side edits.
func (g Google) Ensure(ctx context.Context, token string, event ProviderEvent) error {
	path := "/calendars/primary/events/" + url.PathEscape(event.ID)
	var found ProviderEvent
	status, err := g.call(ctx, "GET", path, token, nil, &found)
	if err != nil {
		return err
	}
	if status == 200 {
		if found.ID != event.ID || found.Summary != event.Summary || !reflect.DeepEqual(found.Start, event.Start) || !reflect.DeepEqual(found.End, event.End) || !reflect.DeepEqual(found.Attendees, event.Attendees) {
			return ErrConflict
		}
		return nil
	}
	if status != 404 {
		return ErrUnavailable
	}
	sendUpdates := "none"
	if len(event.Attendees) > 0 {
		sendUpdates = "all"
	}
	status, err = g.call(ctx, "POST", "/calendars/primary/events?sendUpdates="+sendUpdates, token, event, &found)
	if err != nil {
		return err
	}
	if status == 409 {
		status, err = g.call(ctx, "GET", path, token, nil, &found)
		if err != nil {
			return err
		}
		if status == 200 && found.ID == event.ID && found.Summary == event.Summary && reflect.DeepEqual(found.Start, event.Start) && reflect.DeepEqual(found.End, event.End) && reflect.DeepEqual(found.Attendees, event.Attendees) {
			return nil
		}
		return ErrConflict
	}
	if status != 200 && status != 201 {
		return ErrUnavailable
	}
	if found.ID != event.ID {
		return ErrUnavailable
	}
	return nil
}
