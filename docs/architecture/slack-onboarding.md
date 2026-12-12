# Slack onboarding alerts

Research dated 12 December 2026. **Proposed; not implemented or deployed.**
User-requested destination: `onboarding-app`. The owner supplied [the exact channel](https://ranjeet-samyak.slack.com/archives/C0CSFMMRHTJ) in the ranjeet-samyak workspace. The connected Slack account returned channel_not_found; public/private discovery also found no onboarding channel. Browser access was unavailable and the invitation endpoint could not be resolved. AWS development secret metadata contains no Slack credential. No test message has been sent. This follow-up does not replace the remaining MVP 1 stories.

## API choice

Use a Slack app's [Incoming Webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/)
installed specifically into the intended channel. Send an HTTPS POST with JSON
`text` and Block Kit `blocks`. Slack binds the webhook to its installed channel;
the webhook URL is a secret and must stay in AWS Secrets Manager, accessible only
to the sending workload. Never place it in Expo configuration, Git or logs.

[chat.postMessage](https://docs.slack.dev/reference/methods/chat.postMessage)
is the alternative when channel selection or message management is needed. It
requires a runtime bot token with `chat:write` and access to the destination.
The existing Slack connector is for interactive work and supplies no runtime
credential to the backend. A single fixed channel does not need the broader bot
integration initially. Neither option establishes exactly-once external delivery.

## Account and event ownership

Both iOS and Android already use the hosted identity boundary. Implement the
event on the backend, when a verified subject first creates its canonical
`identity.users` row and registration commits. Do not trigger from a mobile
screen, every login, a Cognito account alone, or a workspace membership event.
An existing provider account using this app for the first time qualifies;
returning accounts, token refresh, email changes and additional devices do not.

`identity.Store.register` currently upserts users, including email updates;
calling this function is therefore insufficient evidence of a new account.
Create a unique event per canonical user in the same PostgreSQL transaction as
first registration. A rolled-back registration must leave no event. Do not
backfill existing accounts into new-user alerts during installation.

Persist only the approved onboarding projection: verified display name when
available, verified email, user reference and first app-registration timestamp.
The released 0009 directory increment persists Google-refreshed display_name, while 0010 preserves a separate private preferred_name. Use only the approved onboarding projection from the trusted identity handoff; never accept client-supplied names as verified identity. Missing names display as
unavailable, without blocking registration.

Count committed canonical `identity.users` rows when preparing delivery and label
the value **Total registered app users at notification time**. This includes the
new account and existing accounts, counts each account once across workspaces and
devices, and may be higher than its signup ordinal after concurrent registrations
or delayed delivery. It does not claim completed family setup or active usage.
Use PostgreSQL's authoritative count, not Slack message history or membership count.

## Delivery and privacy boundary

Reuse the existing [durable delivery pattern](durable-workflows.md), preserving
its reference-only queue/workflow contract. Add an explicit account-onboarding
event and independent Slack delivery checkpoint; do not project account email or
global user counts into workspace activity feeds. The current outbox and worker
only implement workspace activity and need an additive, tested extension.

The sender loads the approved projection through a narrowly scoped database
permission/function. Existing worker permissions do not allow identity PII reads.
Keep emails, names and webhook credentials out of SNS/SQS, Step Functions inputs,
execution histories, logs and metrics. Exclude children, family relationships,
photos, locations, messages, legal and health data. Use Block Kit `plain_text`
for user fields and a static fallback `text` to avoid injected mentions/links.

Only the approved channel members should receive these personal details. Confirm
channel access and retention before activation; use its workspace retention policy
and document the operational owner rather than inventing a retention promise.

Use bounded HTTP timeouts, respect HTTP 429 `Retry-After`, retry transient failures
with a finite budget and retain failed events for operator recovery. Permanent
configuration failures must be visible without logging credentials or payloads.
Persist success only after Slack acknowledges delivery. A timeout after Slack
accepted a message can produce a duplicate on retry; unique account events prevent
repeat-login alerts but do not remove this external ambiguous-outcome window.
Include a stable event reference in the message for operator reconciliation.

The current workers use private subnets. Verify HTTPS egress to Slack before
choosing the sender's deployment location; do not assume a public route or add NAT
without examining the owning `aws-foundation` configuration.

## Completion gates

1. Resolve the intended `onboarding-app` channel and install the channel-bound
   webhook through the workspace's normal app permissions. Store the credential
   directly in managed secret storage, never in chat or source.
2. Implement and locally test the transaction, restricted projection and worker
   extension. Use a new forward migration; never edit applied SQL. The loader
   keys checksums by complete filename, and the repository already contains two
   `0006` files, so inspect current names before assigning the next migration.
3. Prove with scratch PostgreSQL: concurrent first requests create one event;
   rollback creates none; returning login/email updates create none; counts
   include committed unique users; runtime roles cannot read unrelated PII.
4. Verify payload escaping, timeout/429/5xx recovery, permanent failures, replay
   checkpoints and restart persistence with synthetic fixtures.
5. Verify active cloud identity, exact development target, egress, secret access,
   schema ledger and artifact identity. Follow the repository's named live
   migration/deployment approval requirement when activating the prepared change.
6. Complete first-use and returning-login acceptance on both native platforms,
   checking the real channel and persisted event/count. Use only authorized
   synthetic accounts. Record external ambiguous-outcome behavior honestly.

No mobile or public HTTP endpoint change is needed for this proposal. The current
`GET /api/v1/session` and private profile contract remain canonical in
`api/openapi.yaml`; promote any changed wire behavior only with implementation.
