# Development sign-in address

The dedicated sign-in hostname is `auth.co-parenting-dev.tesserix.app`.
Swagger remains at `https://co-parenting-dev.tesserix.app/`; browser OAuth returns
to `/callback`, and native OAuth returns to `commonground://auth`.

Cognito custom-domain resources and the us-east-1 TLS certificate belong to
`tesserix/aws-foundation`, products/co-parenting/development/auth-domain.tf.
The user pool and runtime stay in ap-south-1. The Google web client allows
`https://auth.co-parenting-dev.tesserix.app/oauth2/idpresponse`; no new secret
or credential rotation is required. The previous callback is retained during
cutover. Google callback configuration was saved on 11 December 2026.

Use the Terraform mobile output for `EXPO_PUBLIC_COGNITO_DOMAIN`. Changing the
hostname requires new builds for installed native clients; existing clients can
continue using the retained prefix domain. OAuth parameters are still required
for PKCE and CSRF protections, so complete authorization URLs remain long.

The API contract, Google-only identity verification, separate documentation
allowlist, workspace memberships and user identity are unchanged by the hostname.
Verify DNS/TLS plus an actual Google login, callback and authorized API call
before claiming cutover acceptance. See the foundation operations reference for
the staged provisioning and switch.

## Review duties and child-profile authority

The [reviewed child-access specification](../specs/reviewed-child-access-v1.md)
adds a separate default-empty reviewer binding boundary. Parent membership,
workspace ownership and Google sign-in never appoint reviewers. Two parents must
independently consent, then two distinct appointed humans decide a scoped profile
grant before the immutable 48-hour request deadline. Neither staff member can be
a parent in that case; independent appeals preserve existing access. Only a
preferred name is collected after approval: no child login, birth year or care
permission. Canonical endpoints and implementation are development source;
0013 live migration, appointments and native runtime acceptance remain pending.

## Parent navigation aliases — E01-05

[Family-first navigation](../specs/family-first-navigation-v1.md) retires generic
workspace creation from the parent UI. `identity.groups`, stable IDs, membership
and legacy API compatibility remain unchanged. Only the server-owned family kind
appears in Families; older record areas cannot become parents or private areas
through a name/member-count heuristic. Explicit legacy revocation remains separate
from family membership protections. My records waits for a verified records context
before querying files from a family-selected session.
