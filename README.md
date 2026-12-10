# Common Ground

Mobile-first co-parenting application, implemented locally with Expo and a Go API.

See [docs](docs/README.md) for the source analysis, business contracts, architecture and full delivery plan. Implementation and native acceptance are in progress. Source prototype behavior is not proof of working AI or persistence.

Run the local API with `cd services/api && go run ./cmd/api` (loopback port 8080). Check it with `go test -race ./...`, `go vet ./...`, and `go build ./...`. The current endpoint is `POST /api/v1/message-checks` with JSON `subject` and `body`; health is `GET /healthz`.
