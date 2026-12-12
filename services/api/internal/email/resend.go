package email

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"time"
)

type Resend struct {
	Client   *http.Client
	Key      string
	endpoint string
}

func (s Resend) Send(ctx context.Context, m Message) Receipt {
	body, err := json.Marshal(struct {
		From    string   `json:"from"`
		To      []string `json:"to"`
		Subject string   `json:"subject"`
		Text    string   `json:"text"`
		HTML    string   `json:"html"`
	}{m.From, []string{m.To}, m.Subject, m.Text, m.HTML})
	if err != nil || s.Key == "" || m.Key == "" {
		return Receipt{State: Failed, Code: "invalid_configuration"}
	}
	endpoint := s.endpoint
	if endpoint == "" {
		endpoint = "https://api.resend.com/emails"
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return Receipt{State: Failed, Code: "invalid_configuration"}
	}
	req.Header.Set("Authorization", "Bearer "+s.Key)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Idempotency-Key", m.Key)
	client := s.Client
	if client == nil {
		client = &http.Client{Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	}
	res, err := client.Do(req)
	if err != nil {
		return Receipt{State: Unknown, Code: "provider_unknown"}
	}
	defer res.Body.Close()
	if res.StatusCode >= 200 && res.StatusCode < 300 {
		var receipt struct {
			ID string `json:"id"`
		}
		if json.NewDecoder(io.LimitReader(res.Body, 4096)).Decode(&receipt) != nil || receipt.ID == "" || len(receipt.ID) > 256 {
			return Receipt{State: Unknown, Code: "invalid_receipt"}
		}
		return Receipt{State: Accepted, ID: receipt.ID}
	}
	if res.StatusCode >= 400 && res.StatusCode < 500 && res.StatusCode != 408 && res.StatusCode != 409 {
		return Receipt{State: Failed, Code: "provider_rejected"}
	}
	return Receipt{State: Unknown, Code: "provider_unknown"}
}
