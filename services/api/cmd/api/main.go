package main

import (
	"context"
	"errors"
	"flag"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/httpapi"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	slog.SetDefault(logger)
	listenAddress := flag.String("listen", "127.0.0.1:8080", "loopback API address")
	dataPath := flag.String("data", ".local/messages.json", "local synthetic message store")
	flag.Parse()
	host, _, err := net.SplitHostPort(*listenAddress)
	if err != nil || host != "127.0.0.1" {
		logger.Error("local API must bind to 127.0.0.1")
		os.Exit(1)
	}
	store, err := family.Open(*dataPath)
	if err != nil {
		logger.Error("open local store", "error", err)
		os.Exit(1)
	}
	router, err := httpapi.NewRouter(store, httpapi.WithLocalActors())
	if err != nil {
		logger.Error("prepare local API", "error", err)
		os.Exit(1)
	}
	server := &http.Server{Addr: *listenAddress, Handler: router, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	listener, err := net.Listen("tcp", server.Addr)
	if err != nil {
		logger.Error("listen for local API", "error", err)
		os.Exit(1)
	}
	done := make(chan error, 1)
	go func() { done <- server.Serve(listener) }()
	logger.Info("local API listening", "address", listener.Addr().String())
	select {
	case err := <-done:
		if !errors.Is(err, http.ErrServerClosed) {
			logger.Error("serve API", "error", err)
			os.Exit(1)
		}
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdown); err != nil {
			logger.Error("shutdown API", "error", err)
			os.Exit(1)
		}
		if err := <-done; !errors.Is(err, http.ErrServerClosed) {
			logger.Error("stop API", "error", err)
			os.Exit(1)
		}
	}
}
