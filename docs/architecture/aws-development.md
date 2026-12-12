# AWS development API

The development target is account `737498657979`, region `ap-south-1`, at
https://co-parenting-dev.tesserix.app/. Infrastructure is owned by
`tesserix/aws-foundation/products/co-parenting/development`. API, migration and
Google signup Lambdas use the existing shared VPC with two dedicated private
product subnets. Runtime secrets stay in AWS Secrets Manager.

## Google identity and documentation

The native application permits any verified Google user. The API derives the
user from verified Cognito credentials, creates their private workspace and checks
current group membership. Documentation is separately restricted to the verified
subjects and emails of `samyak.rout@gmail.com` and
`ranjeetSinghKushwaha07@gmail.com`. Native password login is disabled.

Browser login uses Google through Cognito with state, nonce and PKCE. Its signed
session is stored in a Secure, HttpOnly, SameSite cookie. Swagger checks
`GET /api/v1/session` before enabling testing and automatically sends that cookie
on same-origin requests. The page never reads or copies a token into JavaScript,
local storage or an authorization input. Native clients use the separate app
client's access token. Cookie-authenticated writes require the expected Origin.
Expired sessions show a Google sign-in link; failed requests are never replayed
automatically. A dependency failure shows a retry state and readable documentation with testing
disabled rather than authenticated success. Session duration follows Cognito token expiry; this release does not
silently refresh browser credentials.

The canonical `api/openapi.yaml` owns feature tags and operation IDs. Swagger
organizes operations into Session, Messages, Documents, Calendar, Groups, Files
and Health, with searchable operations. JSON request bodies render as labelled form fields
from the resolved canonical schema, including nested objects/arrays, dropdowns,
booleans and numbers. The form serializes typed values into Swagger's request-body
action; Execute and server validation remain unchanged. Generated placeholder
examples are not submitted as user input. Unsupported non-JSON schemas retain the
standard Swagger renderer. Static asset URLs contain content hashes so updated
editors load after a normal refresh. The derived `api/openapi.dev.json` removes
synthetic actor headers and documents browser-session/bearer authentication.
The browser UI omits manual authorization controls because testing uses its
existing session. External API tooling may still use the documented bearer scheme.
Calendar event/swap operations use the hosted PostgreSQL adapter and its verified workspace/subject boundary. The explicit unavailable response remains for other adapters without that capability.

## Persistence and sharing

The dedicated `co_parenting` database resides on the existing shared development
RDS. Migration Lambda applies embedded forward-only SQL with an advisory lock,
checksums and an atomic ledger before API deployment. Migration 0001 owns core
records; 0002 adds users, groups, explicit email-bound invitations, membership
audit records and file metadata. Migration 0003 grants the narrow privileges needed for row locks. Migration 0004 owns calendar event/swap/command tables and verified-subject references. See [database ownership](../database.md). Migration 0003 grants column-scoped UPDATE
permission needed for membership/group row locks; membership keys, group ownership
and audit records remain protected from updates. The API role cannot perform DDL or alter the
migration ledger. Existing applied SQL must never be edited.

Each user initially has a private workspace. Group owners may invite another
Google email; access begins only on acceptance. Every group read/write checks
current membership, including stale-request revocation. S3 files are private,
scoped by group, size/type/checksum validated and released with short-lived signed
URLs only to authorized members. An invitation does not itself disclose files.

## Delivery and verification

CI regenerates contracts, runs Go race/build/vet and vulnerability checks,
PostgreSQL integration tests, mobile checks, Swagger session tests and deployment
ordering tests. Development delivery uses repository/environment-scoped AWS OIDC,
updates signup and migration code, invokes migrations successfully, then updates
the API. It stops before API release on migration failure. Function artifact
hashes and the anonymous 401 boundary are verified.

The API has four execution slots to accommodate parallel Swagger assets. The
app database role caps aggregate connections at four; the migrator has two.
Private subnet, identity, secret and file configuration stays in Terraform.
Logs omit credentials and application payloads. See the dated verification record
for actual acceptance evidence and remaining Google audience/native acceptance.

## Public liveness — 12 December 2026

Only exact `GET /healthz` bypasses sign-in and returns the API process liveness JSON `{"status":"ok"}`. It discloses no identity or dependency details and does not establish database/provider readiness. Private API and documentation routes retain their existing authorization. The canonical health operation explicitly has empty security requirements; derived hosted documentation adds no workspace selector or inherited auth to that operation. Deployment verification rejects redirects, non-JSON content and any other result, so a Google sign-in page cannot satisfy liveness.

## Optional file CDN

File downloads can be served through CloudFront. The API signs ten-minute CloudFront URLs only when `FILES_CDN_DOMAIN`, `FILES_CDN_KEY_ID` and `FILES_CDN_KEY_SECRET_ARN` are all set; with none set it keeps signing S3 URLs, and a partial set fails startup. Uploads and byte verification always use the private bucket.

The infrastructure repository owns the distribution and must provide:
- an origin access control to the private bucket, and a trusted key group with the public half of the signing key;
- a cache policy that forwards the `response-content-disposition` query string and keys on it;
- the PEM private key in Secrets Manager, readable by the API role (`secretsmanager:GetSecretValue`).

Objects are immutable per file id, and signed URLs expire after ten minutes, so removal and membership changes keep the existing ten-minute disclosure window. Not yet verified against a real distribution.
