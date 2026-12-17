package storage

import (
	"context"
	"errors"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
	"github.com/aws/smithy-go"
	"io"
	"net/http"
	"strings"
	"time"
)

// S3 uses only the product bucket; callers cannot choose a bucket or object prefix.
type S3 struct {
	client *s3.Client
	signer *s3.PresignClient
	bucket string
}

// NewS3 binds the runtime's short-lived role credentials to its private bucket.
func NewS3(cfg aws.Config, bucket string) *S3 {
	cfg.RequestChecksumCalculation = aws.RequestChecksumCalculationWhenRequired
	c := s3.NewFromConfig(cfg)
	return &S3{client: c, signer: s3.NewPresignClient(c), bucket: bucket}
}
func (s *S3) Upload(ctx context.Context, key, contentType string, size int64, checksum string) (Ticket, error) {
	result, err := s.signer.PresignPutObject(ctx, &s3.PutObjectInput{Bucket: aws.String(s.bucket), Key: aws.String(key), ContentType: aws.String(contentType), ContentLength: aws.Int64(size), ChecksumSHA256: aws.String(checksum), ServerSideEncryption: types.ServerSideEncryptionAes256}, func(o *s3.PresignOptions) { o.Expires = 5 * time.Minute })
	if err != nil {
		return Ticket{}, errors.New("file upload signing unavailable")
	}
	headers := map[string]string{}
	for name, values := range result.SignedHeader {
		if !strings.EqualFold(name, "host") && !strings.EqualFold(name, "content-length") {
			headers[name] = strings.Join(values, ",")
		}
	}
	headers["Content-Type"] = contentType
	return Ticket{URL: result.URL, Headers: headers}, nil
}
func (s *S3) Head(ctx context.Context, key string) (Object, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	value, err := s.client.HeadObject(ctx, &s3.HeadObjectInput{Bucket: aws.String(s.bucket), Key: aws.String(key), ChecksumMode: types.ChecksumModeEnabled})
	if err != nil {
		var api smithy.APIError
		if errors.As(err, &api) && (api.ErrorCode() == "NotFound" || api.ErrorCode() == "NoSuchKey") {
			return Object{}, ErrPending
		}
		return Object{}, errors.New("file verification unavailable")
	}
	sample, err := s.client.GetObject(ctx, &s3.GetObjectInput{Bucket: aws.String(s.bucket), Key: aws.String(key), Range: aws.String("bytes=0-511")})
	if err != nil {
		return Object{}, errors.New("file content verification unavailable")
	}
	defer sample.Body.Close()
	prefix, err := io.ReadAll(io.LimitReader(sample.Body, 512))
	if err != nil {
		return Object{}, errors.New("file content verification unavailable")
	}
	detected := strings.Split(http.DetectContentType(prefix), ";")[0]
	if declared := aws.ToString(value.ContentType); isOffice(declared) && aws.ToInt64(value.ContentLength) <= maxFileSize {
		data, err := s.read(ctx, key)
		if err != nil {
			return Object{}, err
		}
		if officeMatches(declared, data) {
			detected = declared
		}
	}
	return Object{Size: aws.ToInt64(value.ContentLength), ContentType: aws.ToString(value.ContentType), Checksum: aws.ToString(value.ChecksumSHA256), Encrypted: value.ServerSideEncryption == types.ServerSideEncryptionAes256, DetectedType: detected}, nil
}

// read fetches one whole object, bounded by the upload limit.
func (s *S3) read(ctx context.Context, key string) ([]byte, error) {
	object, err := s.client.GetObject(ctx, &s3.GetObjectInput{Bucket: aws.String(s.bucket), Key: aws.String(key)})
	if err != nil {
		return nil, errors.New("file content verification unavailable")
	}
	defer object.Body.Close()
	data, err := io.ReadAll(io.LimitReader(object.Body, maxFileSize))
	if err != nil {
		return nil, errors.New("file content verification unavailable")
	}
	return data, nil
}

func (s *S3) Download(ctx context.Context, key, disposition string) (string, error) {
	result, err := s.signer.PresignGetObject(ctx, &s3.GetObjectInput{Bucket: aws.String(s.bucket), Key: aws.String(key), ResponseContentDisposition: aws.String(disposition)}, func(o *s3.PresignOptions) { o.Expires = downloadLease })
	if err != nil {
		return "", errors.New("file download signing unavailable")
	}
	return result.URL, nil
}
