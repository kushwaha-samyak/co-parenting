//go:build nativeacceptance

// Command sharingfixture runs synthetic native acceptance against an owned local database.
package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/sts"
	"io"
	"log"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/contract"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/database"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/family"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/httpapi"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/storage"
)

var fixtureBytes = []byte("Synthetic parenting paperwork for native acceptance only.\n")

func main() {
	ctx := context.Background()
	// The fixed loopback test server and owned database prefix exclude live targets.
	name := "co_parenting_native_sharing_" + time.Now().Format("150405")
	admin, err := pgx.Connect(ctx, "postgres://postgres@127.0.0.1:55489/postgres?sslmode=disable")
	must(err)
	if resume := os.Getenv("CG_SHARING_DATABASE"); resume != "" {
		if !regexp.MustCompile(`^co_parenting_native_sharing_[0-9]{6}$`).MatchString(resume) {
			log.Fatal("invalid owned fixture database")
		}
		name = resume
	} else {
		_, err = admin.Exec(ctx, "CREATE DATABASE "+pgx.Identifier{name}.Sanitize())
		must(err)
	}
	defer admin.Close(ctx)
	pool, err := pgxpool.New(ctx, "postgres://postgres@127.0.0.1:55489/"+name+"?sslmode=disable")
	must(err)
	defer pool.Close()
	conn, err := pool.Acquire(ctx)
	must(err)
	err = database.Migrate(ctx, conn.Conn())
	conn.Release()
	must(err)
	cfg := pool.Config()
	cfg.AfterConnect = func(ctx context.Context, c *pgx.Conn) error {
		_, e := c.Exec(ctx, "SET ROLE co_parenting_app")
		return e
	}
	runtime, err := pgxpool.NewWithConfig(ctx, cfg)
	must(err)
	defer runtime.Close()
	users := identity.New(runtime)
	awsConfig, err := config.LoadDefaultConfig(ctx, config.WithRegion("ap-south-1"))
	must(err)
	caller, err := sts.NewFromConfig(awsConfig).GetCallerIdentity(ctx, &sts.GetCallerIdentityInput{})
	must(err)
	if caller.Account == nil || *caller.Account != "737498657979" {
		log.Fatal("refusing S3 fixture outside development account")
	}
	objects := storage.NewS3(awsConfig, "co-parenting-development-files-737498657979")
	files := storage.New(runtime, objects)
	digest := sha256.Sum256(fixtureBytes)
	for _, platform := range []string{"ios"} {
		for _, parent := range []string{"a", "b", "c"} {
			user := platform + "-" + parent
			p, err := users.Resolve(ctx, user, user+"@example.test", "")
			must(err)
			if parent != "c" {
				ticket, err := files.Prepare(ctx, p, contract.FileInput{Name: strings.ToUpper(parent) + " private.txt", ContentType: "text/plain", Size: int64(len(fixtureBytes)), Checksum: base64.StdEncoding.EncodeToString(digest[:])}, "seed")
				must(err)

				objectKey := "groups/" + ticket.File.GroupID + "/files/" + ticket.File.ID
				if _, e := objects.Head(ctx, objectKey); e != nil {
					upload, e := objects.Upload(ctx, objectKey, "text/plain", int64(len(fixtureBytes)), base64.StdEncoding.EncodeToString(digest[:]))
					must(e)
					req, e := http.NewRequestWithContext(ctx, "PUT", upload.URL, bytes.NewReader(fixtureBytes))
					if e != nil {
						log.Fatal("synthetic upload request unavailable")
					}
					for key, value := range upload.Headers {
						req.Header.Set(key, value)
					}
					response, e := (&http.Client{Timeout: 30 * time.Second}).Do(req)
					if e != nil {
						log.Fatal("synthetic S3 upload unavailable")
					}
					io.Copy(io.Discard, response.Body)
					response.Body.Close()
					if response.StatusCode != 200 {
						log.Fatal("synthetic S3 upload rejected")
					}
				}
				_, err = files.Complete(ctx, p, ticket.File.ID)
				must(err)
			}
		}
	}
	a, err := users.Resolve(ctx, "ios-a", "ios-a@example.test", "")
	must(err)
	b, err := users.Resolve(ctx, "ios-b", "ios-b@example.test", "")
	must(err)
	familyGroup, err := users.CreateFamilySetup(ctx, a.User.Id, "Synthetic family", "native-family")
	must(err)
	invite, err := users.Invite(ctx, a.User.Id, familyGroup.ID, b.User.Email, "native-invite")
	must(err)
	_, err = users.Accept(ctx, b.User.Id, invite.ID)
	must(err)
	router, err := httpapi.NewRouter(family.NewPostgres(runtime))
	must(err)
	must(httpapi.AddCloudRoutes(router, users, files))
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer fixture-")
		if token != "ios-a" && token != "ios-b" && token != "ios-c" && token != "android-a" && token != "android-b" && token != "android-c" {
			http.Error(w, `{"code":"unauthorized","message":"Synthetic fixture identity required"}`, 401)
			return
		}
		p, err := users.Resolve(r.Context(), token, token+"@example.test", r.Header.Get("X-Group-ID"))
		if err != nil {
			http.Error(w, `{"code":"not_found","message":"Workspace unavailable"}`, 404)
			return
		}
		r = r.WithContext(identity.WithPrincipal(r.Context(), p))
		router.ServeHTTP(w, r)
	})
	fmt.Println("Synthetic native sharing fixture:", name, "127.0.0.1:8092")
	server := &http.Server{Addr: "127.0.0.1:8092", Handler: handler, ReadHeaderTimeout: 5 * time.Second}
	must(server.ListenAndServe())
}
func must(err error) {
	if err != nil {
		log.Print("synthetic fixture failure: ", err)
		os.Exit(1)
	}
}
