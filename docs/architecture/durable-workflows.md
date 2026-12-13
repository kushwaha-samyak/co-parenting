# Durable development event delivery

A committed API write remains authoritative in PostgreSQL. Migration 0005 adds
restricted, security-definer triggers that append an event reference in the same
transaction as messages, document review/application, calendar events/decisions,
membership changes, invitations and completed uploads. Failed writes roll back
both records. Existing historical records are not backfilled by this migration.

The delivery path is PostgreSQL outbox → scheduled relay Lambda → encrypted SNS
FIFO topic → encrypted SQS FIFO work queue → starter Lambda → Step Functions
**Standard** workflow → idempotent activity projection → completion checkpoint.
The workflow has separate durable-effect and confirmation steps with bounded,
jittered retries and catch handling. Only event ID and attempt number leave the
database: no message bodies, document text, email addresses or tokens enter AWS
queue payloads or execution histories. FIFO transport is not treated as an
exactly-once guarantee or a cross-transaction ordering guarantee.

A ten-minute database lease recovers relay crashes and uncertain publish/start
outcomes. Standard execution names derive from event ID plus monotonic attempt.
An activity primary key commits duplicate-effect protection in PostgreSQL.
Confirmation requires the activity row. Exhausted events remain stored as failed;
SQS dead-letter queues retain transport failures for fourteen days. Explicit
operator redrive adds a new retry budget without resetting event/attempt identity.
No business record is deleted or compensated by delivery retries.

New Lambdas use the same dedicated product subnets/security group in the shared
development VPC. A separate `co_parenting_worker` database role and secret isolate
workers from message/document content and from API connection capacity. The
worker role is limited to outbox delivery fields and activity inserts; API roles
cannot fabricate or mutate outbox records or activity history. The shared RDS
connection allocation is eight: app four, migrator two, worker two. No new RDS,
NAT, VPC or production resource is created.

`GET /api/v1/activity` exposes only delivered metadata in the caller's currently
authorized workspace, with bounded pagination and revocation checks. Delivery is
eventual; a successful write is not evidence that its activity projection has
already arrived. SNS has no email/SMS subscriptions in this installation.

Infrastructure is owned by aws-foundation; application handlers, SQL, contracts
and release artifacts live in co-parenting. Initial installation creates disabled
triggers, provisions the new worker credential without rotating existing ones,
runs the migration and publishes tested worker/API artifacts, then activates the
relay and queue mapping. Subsequent application releases serialize the migration,
worker, starter and API updates. Do not cancel or interleave an active release.

Acceptance must prove rollback, competing claims, duplicate/unknown outcomes,
retry exhaustion and redrive, current-membership feed access, private resources
and actual AWS execution/queue/database completion. Mocked provider or broker
checks do not establish live end-to-end delivery.

## Operator recovery

CloudWatch includes DLQ depth/queue age, worker errors and content-free outbox
pending/failed/oldest-age metrics. Alarm states are available in CloudWatch; no
outbound notification destination is configured. Worker and state-machine logs
retain one day; the SQL outbox/activity have no automatic purge.

Diagnose a failed event before invoking the IAM-only delivery Lambda with
`{"action":"redrive","eventId":"<id>"}`. Then invoke `{"action":"dispatch"}`
or let the minute schedule recover it. A redrive extends the retry budget and
preserves monotonic attempts. Never reset attempt counters or delete activity to
retry. Processing DLQs support a bounded SQS redrive to the original queue after
fixing poison payload/IAM/schema failures. The publication DLQ may contain SNS
envelopes: validate and publish only the reference body. Pause via Terraform
`enable_workflows=false`; API writes still commit pending events. Fix forward.

Migration 0006 also captures document application in the combined review/apply command, with the same replay identity as explicit application. Neither migration backfills historical records.

## Lambda database connection lifetime

Development acceptance on 11 December 2026 found PostgreSQL SQLSTATE 53300 while two mobile clients and live verification competed for the application role's four connection slots. Lambda freezes the process between invocations, so pool background idle timers cannot reliably release connections. The API and delivery handlers now synchronously close their idle connections before returning, including error, cancellation and panic paths, while retaining pooling throughout each invocation. Cleanup uses an independent bounded context; handler responses and errors are preserved. The role limits, SQL schemas, contracts and credentials are unchanged. This prevents frozen runtimes retaining idle slots; it does not increase the database's active concurrency capacity.

A real PostgreSQL regression test runs two independent pools against a login role limited to one connection. Each runtime must complete successive successful, failed, cancelled and panicking invocations without retaining a connection. See the [dated verification record](../verification/lambda-connections-2026-12-11.md).

## Child-review request deadlines and in-app updates

The [child-profile review slice](../specs/reviewed-child-access-v1.md) reuses the
outbox for one reference-only status event per revision and one deadline event
available 48 hours after request creation. API deadline checks deny late actions
regardless of relay delay. The worker invokes only a narrowly scoped expiration
function; it has no child-profile/evidence read privilege. Expiration does not
alter existing grants. Activity replay remains idempotent and disclosure checks
both captured membership generations. Completed-case deadline notices are hidden.
No email/SMS/push channel or new schedule is added. Source is implemented; live
0013 migration/deployment verification is pending.
