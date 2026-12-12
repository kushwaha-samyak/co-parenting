# Parent discovery and invitation email

12 December 2026. The authenticated PostgreSQL directory is independent of email
providers and workspace membership. Every registered parent's verified Google
name is persisted at the authentication boundary when they use the API. Existing
accounts become name-searchable on their next authenticated app request; accounts
without a provider name remain discoverable by exact email. Searches require at
least three characters, return at most ten results and disclose a name, opaque ID
and masked email hint. Name matching is a case-insensitive literal prefix; email
matching is exact. No photos, workspaces or family records enter the directory.

A selected result is resolved server-side. Recipient ID and email are frozen on
the invitation; acceptance requires the authenticated account and verified email.
Email-only invitations also support parents who have not signed up. Joining is
always an explicit recipient action. The global notification bell lists pending
invitations independently of the selected workspace's activity feed.

`identity` owns invitations. The optional email intent, command key and invitation
commit atomically; a database trigger creates one durable
`reliability.invitation_emails` job. Existing invitations default to no email.
Changing the recipient or email intent under the same command conflicts.
Email requests are limited to twenty new invitations per inviter per hour across
workspaces; command replays do not consume another slot.
`delivery` owns sending and receipts through the global `email.Sender` interface.
`EMAIL_PROVIDER` selects Resend or SES without changing invitation policy.
Credentials are server-only; Resend lives in AWS Secrets Manager and SES uses IAM.
The fixed sender is `Common Ground <noreply@tesserix.app>`.

A separate one-minute scheduled worker invocation processes at most three jobs.
Before disclosure it rechecks invitation expiry, acceptance, revocation, inviter
ownership/membership and a selected recipient's current email binding. A send
already started cannot be recalled by later revocation. Each job pins its provider
before calling the network, outside its transaction. Sender, instructions URL and
template version are immutable. The version-one template contains no child,
workspace or document details. The public `/join` page explains Google sign-in,
private-preview installation and explicit acceptance; it does not promise public
store availability or offer unsupported browser sign-in.

States are queued, sending, accepted, failed, unknown and cancelled. Accepted
means a provider receipt, never inbox delivery or reading. Resend requests use a
stable invitation/version idempotency key; the provider retains keys for 24 hours.
SES SDK retries are disabled. Neither adapter automatically retries ambiguous
sends or switches providers. An interrupted `sending` job becomes `unknown` after
two minutes. Unknown and rejected jobs stay available for operator reconciliation;
there is no automatic redrive or second email. Reconcile with the pinned provider
before any separately authorised retry. The app's pending invitation remains
usable even if its email failed. Provider errors are stored as safe codes only.

Migration `0009_parent_directory_email.sql` is additive, preserves history and
never emails old invitations. Deployment requires applying and verifying this
migration before the API/worker. The worker can read only the identity columns
needed to validate recipients and authority; it cannot edit recipients, templates,
file grants, invitation authority or family records. Roll forward on a schema
problem; do not drop delivery history or replay unknown sends.

SES ap-south-1 is sandboxed at the dated discovery. Resend is the development
selection until the sending domain and arbitrary-recipient delivery are approved
in SES. Switching config affects only new queued jobs; existing started jobs
retain their provider. Provider interoperability, device acceptance and deployment
are recorded separately in the verification evidence.

Upload-ready activity is private to the file owner: uploads are private at that
transition, so another workspace member cannot learn the private file identifier
from the activity feed. Other workspace activity retains current-member access.
