# API guard and persistence review — 11 December 2026

Scope: deployed development API release `4c3df8f`, account `737498657979`,
region `ap-south-1`. Local concurrent changes, including migration 0004 and
calendar PostgreSQL implementation, are excluded from deployed acceptance.
This is a targeted review and acceptance record, not an exhaustive security audit.

## Live observations

- Anonymous GET requests to session, messages, groups and files returned 401.
- Submitted `X-Local-Parent`, `X-Local-Family` and `X-Group-ID` headers without
  credentials did not grant access: 401.
- A malformed bearer token was rejected with 401.
- Anonymous specification and Swagger asset requests redirected to sign-in.
  `/about` and `/privacy` are deliberately public and returned 200.
- The deployed documentation allowlist contains exactly
  `samyak.rout@gmail.com` and `ranjeetsinghkushwaha07@gmail.com`.
- Cognito's app client has Google as its sole provider and no password/SRP flow;
  only its refresh-token authentication flow is enabled.
- RDS is not publicly accessible, is encrypted at rest and shares VPC
  `vpc-0bdd0f13b1cb22fdd` with the API. The API uses dedicated product subnets
  `subnet-0d39358d86d5c179e` and `subnet-0198c91fed10d09a5`.
- The alternative API Gateway execute-api endpoint is disabled.
- The file bucket blocks all public ACLs/policies and uses AES256 encryption.
- The latest development deployment workflow completed successfully for the
  deployed release. Runtime code loads scoped Secrets Manager credentials.

[The database acceptance](swagger-database-2026-12-11.md) records actual Swagger
201/save, 200/read-back and direct PostgreSQL checks under the restricted app
role with verified TLS. One row existed after replay; preview-only requests saved
zero rows. The record's subject, body, sender and hash matched the API response.

## Source and automated checks

Reviewed the released Lambda wiring, hosted identity boundary, canonical contract,
group owner and file authorization boundaries, SQL scope and unavailable-route
fallback. Hosted authentication verifies signed Cognito credentials, issuer,
expiry, token use and the permitted clients. Documentation checks both the exact
subject and verified email. Cookie writes require the expected origin; OAuth
uses state, nonce and PKCE. Identity headers cannot select the hosted actor.

The API resolves current group membership from the authenticated user. Data
operations scope SQL to that workspace and recheck membership under transaction
locks. Invitations bind to the verified recipient email and explicit acceptance;
removed users do not regain membership by replaying an accepted invite. File
metadata and signed URL issuance require membership; completion checks size,
type, checksum and encryption. Shared runtime DB credentials are not RLS-based
per-user credentials: application authorization and scoped SQL enforce tenancy.

Command actually run in the isolated released worktree:

`TEST_DATABASE_URL=<isolated local PostgreSQL> go test -race -tags=integration ./internal/hosted ./internal/identity ./internal/storage ./internal/httpapi ./internal/family ./internal/database ./internal/googleidentity`

All seven packages passed. The identity/storage/HTTP integration fixtures use the
restricted application role. Covered adverse cases include token expiry and
wrong issuer/client, forbidden docs users, cookie origin rejection, private
users, wrong invite recipient, revocation/stale principals, foreign workspace
access, stored actor identity, file scope and immutable-record/DDL restrictions.
Object storage calls in those tests use a fake boundary, not a live AWS upload.

## Acceptance limits

- The deployed PostgreSQL backend has no calendar event/swap capability yet;
  those routes return the explicit calendar-unavailable response. Care-calendar
  reads and the deployed core message/document/group/file owners are separate.
- Live S3 upload/download acceptance and the second user's interactive Google
  sign-in have not been completed in this browser.
- Broad Google audience publishing and full native/mobile acceptance are not
  established by this API review. Production recovery/load/security acceptance
  is also outside this development verification.
