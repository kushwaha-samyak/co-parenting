package e2e

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestMessageSurvivesAPIProcessRestartAndReplay(t *testing.T) {
	binary := filepath.Join(t.TempDir(), "api")
	build := exec.CommandContext(t.Context(), "go", "build", "-o", binary, "../cmd/api")
	if output, err := build.CombinedOutput(); err != nil {
		t.Fatalf("build: %v\n%s", err, output)
	}
	blocked := exec.CommandContext(t.Context(), binary, "-listen", "0.0.0.0:0", "-data", filepath.Join(t.TempDir(), "unexposed.json"))
	if output, err := blocked.CombinedOutput(); err == nil || !strings.Contains(string(output), "local API must bind to 127.0.0.1") {
		t.Fatalf("non-loopback listener accepted: %v: %s", err, output)
	}
	state := filepath.Join(t.TempDir(), "messages.json")
	url, stop := launch(t, binary, state)
	body := `{"subject":"School hat","body":"Could you pack the school hat?","confirmed":false}`
	first := post(t, url, body, "stable-command", 201)
	stop()
	url, stop = launch(t, binary, state)
	defer stop()
	replay := post(t, url, body, "stable-command", 201)
	if !bytes.Equal(first, replay) {
		t.Fatalf("replay differs: %s vs %s", first, replay)
	}
	post(t, url, `{"subject":"School hat","body":"Different request","confirmed":false}`, "stable-command", 409)
	post(t, url, `{"subject":"Reply","body":"Fuck you","confirmed":true}`, "blocked", 422)
	req, err := http.NewRequestWithContext(t.Context(), "GET", url+"/api/v1/messages", nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("X-Local-Parent", "jordan")
	response, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	var messages []struct {
		Body   string `json:"body"`
		Sender string `json:"sender"`
	}
	if err := json.NewDecoder(response.Body).Decode(&messages); err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != 200 || len(messages) != 1 || messages[0].Body != "Could you pack the school hat?" || messages[0].Sender != "alex" {
		t.Fatalf("persisted result: %+v", messages)
	}
}

func post(t *testing.T, url, body, key string, status int) []byte {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, "POST", url+"/api/v1/messages", strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Local-Parent", "alex")
	req.Header.Set("Idempotency-Key", key)
	response, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	content, err := io.ReadAll(response.Body)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != status {
		t.Fatalf("status %d, want %d: %s", response.StatusCode, status, content)
	}
	return content
}

func launch(t *testing.T, binary, state string) (string, func()) {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 30*time.Second)
	cmd := exec.CommandContext(ctx, binary, "-listen", "127.0.0.1:0", "-data", state)
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		cancel()
		t.Fatal(err)
	}
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Start(); err != nil {
		cancel()
		t.Fatal(err)
	}
	var once sync.Once
	stop := func() {
		once.Do(func() {
			if err := cmd.Process.Signal(os.Interrupt); err != nil {
				t.Logf("interrupt API: %v", err)
			}
			if err := cmd.Wait(); err != nil {
				t.Errorf("API stopped: %v: %s", err, stderr.String())
			}
			cancel()
		})
	}
	t.Cleanup(stop)
	ready := make(chan string, 1)
	go func() {
		scanner := bufio.NewScanner(stdout)
		for scanner.Scan() {
			var event struct {
				Address string `json:"address"`
			}
			if json.Unmarshal(scanner.Bytes(), &event) == nil && event.Address != "" {
				ready <- event.Address
				return
			}
		}
		ready <- ""
	}()
	select {
	case address := <-ready:
		if address == "" {
			stop()
			t.Fatal("API exited before readiness")
		}
		return "http://" + address, stop
	case <-ctx.Done():
		stop()
		t.Fatal("API readiness timed out")
	}
	return "", stop
}
