package calendarlink

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"
)

var ErrDevice = errors.New("notification device unavailable")
var ErrPushUnknown = errors.New("notification outcome unknown")

type ExpoPush struct {
	AccessToken string
	Client      *http.Client
	Endpoint    string
}

func (p ExpoPush) Send(ctx context.Context, token, event, group, date string) error {
	body, _ := json.Marshal(map[string]any{"to": token, "title": "Common Ground", "body": "You have an upcoming event. Open the app to review it.", "sound": "default", "channelId": "calendar", "data": map[string]string{"eventId": event, "groupId": group, "date": date, "route": "calendar"}, "ttl": 900})
	endpoint := p.Endpoint
	if endpoint == "" {
		endpoint = "https://exp.host/--/api/v2/push/send"
	}
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, "POST", endpoint, bytes.NewReader(body))
	if err != nil {
		return ErrUnavailable
	}
	req.Header.Set("Content-Type", "application/json")
	if p.AccessToken != "" {
		req.Header.Set("Authorization", "Bearer "+p.AccessToken)
	}
	client := p.Client
	if client == nil {
		client = &http.Client{Timeout: 8 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	}
	res, err := client.Do(req)
	if err != nil {
		return ErrPushUnknown
	}
	defer res.Body.Close()
	if res.StatusCode == 429 {
		return ErrUnavailable
	}
	if res.StatusCode != 200 {
		return ErrPushUnknown
	}
	var out struct {
		Data struct {
			Status  string `json:"status"`
			ID      string `json:"id"`
			Details struct {
				Error string `json:"error"`
			} `json:"details"`
		} `json:"data"`
	}
	if json.NewDecoder(io.LimitReader(res.Body, 65537)).Decode(&out) != nil {
		return ErrPushUnknown
	}
	if out.Data.Status == "ok" && out.Data.ID != "" {
		return nil
	}
	if out.Data.Details.Error == "DeviceNotRegistered" {
		return ErrDevice
	}
	return ErrPushUnknown
}
