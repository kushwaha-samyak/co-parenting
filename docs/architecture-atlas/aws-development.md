# Development API and Google documentation session

This supplement updates atlas pages 02 (runtime), 03 (identity), 12 (contracts)
and 13 (delivery). The editable historical atlas and supplied screenshots remain
dated design references. It does not claim the live tldraw board was republished.

Browser → Google/Cognito PKCE → HttpOnly session cookie → hosted docs boundary →
Swagger session check → same-origin API request → verified user/group scope → RDS
and private S3. Native Google clients use a distinct Cognito app client and bearer
access token. Only the two developer identities may read Swagger; any verified
Google user may use the app with their own workspace and accepted memberships.

The API contract provides named feature groups rather than an undifferentiated
`default` section. Browser testing reuses the signed-in session automatically;
manual token entry is omitted. JSON request bodies use labelled fields generated
from the canonical schema, and Swagger assembles typed JSON before Execute.
The form remains disabled until Try it out is selected. Expiry requires signing in again and an explicit
retry, including after an uncertain write result. Runtime dependency failures
must not be shown as a successful session or an empty workspace.

See [the AWS architecture](../architecture/aws-development.md) for source ownership,
SQL migration ordering, authorization and operational limits, and
[the verification record](../verification/swagger-google-session-2026-12-11.md)
for checks actually run. Hosted calendar mutation persistence and native integration acceptance remain separate work.
