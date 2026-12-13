# Reviewed child-profile access v1

Implementation dated 13 December 2026; synthetic development only. Deployment and
native acceptance are tracked in the [verification record](../verification/2026-12-13-reviewed-child-access.md).
Canonical payloads are in [OpenAPI](../../api/openapi.yaml); operation ownership is
[authority-review.v1.json](../../api/scopes/authority-review.v1.json).

## Outcome and boundary

Two current declared parents independently request a human review before either
can read or save a child's preferred name. No child login, birth year, date of
birth, legal documents, allegations or precise address is accepted. Review does
not establish parentage, court jurisdiction, lawful contact or care authority.
Restricted families still cannot use care, plan, messages or file APIs. Generic
workspace membership does not grant this capability. Product/domain owner:
sam123ben; actual qualified reviewers must be separately appointed.

`internal/authority` owns policy, consent, reviewer duties and access grants, and
orchestrates the scoped child-profile transaction. `family.child_profiles` owns
the current minimal name record. This is one modular-monolith transaction, not a
new service. The versioned embedded policy is returned with its exact SHA256;
consents and staff claims bind that version/hash. A policy change needs a new
version and a fresh compatible review, never retrospective interpretation.

## State, consent and timeout

A request captures exactly two current parent subjects and membership generations,
and only its requester's explicit consent. It starts `waiting_for_parent` with no
child details. Only the other authenticated parent can submit their own consent
for the expected revision and same policy, moving it to `queued`. Missing,
foreign, stale or fabricated consent grants no access and never enters the staff
queue. Either parent can cancel a pending review without changing existing access.

Every request, renewal and appeal has an immutable deadline exactly 48 hours after
creation. Both parent consent and staff approval must finish strictly before the
deadline. It is not 48 hours per phase; retries never reset it. At the boundary the
API denies pending actions even if the worker is delayed. Pending requests become
`expired` through the existing durable worker or atomically when a new request
reuses the same child slot. Expiry never revokes an existing child grant.

After expiry/cancellation/completion, a parent can explicitly request a fresh
review for the existing opaque child slot with a new command key. Both consents
start afresh. An old command still addresses the original case; it cannot reopen
or extend it. Twenty child slots per development family bound intake. The parent list returns the latest case for each child slot (at most twenty);
individual scoped historic cases remain readable.

## Reviewer identity and separation of duties

Bindings start empty. A Google/Cognito session, GitHub name, email, workspace
ownership or parent count is not a reviewer appointment. The runtime cannot
appoint, amend or revoke bindings or read qualification/operator references.
`cmd/reviewer-access` validates an exact existing verified identity subject,
qualification reference, named approval reference and expected binding revision.
It defaults to dry run, targets only `co_parenting` as `co_parenting_migrator`,
and audits an explicitly applied change. Credentials are supplied through the
existing approved operator connection, never CLI arguments, source or output.
No real appointment is included in this release.

Before a named appointment, the accountable operator must verify the actual
person, role mandate/training, strong account authentication and secure external
evidence channel. Real appointments/revocations need account-specific approval.
The CLI does not itself certify qualification or MFA, and ordinary Google sign-in
is not represented as proof of MFA or recent step-up authentication. The operating
policy/strong-auth gate must be approved before appointing staff for real data.

The role-filtered queue discloses only public case reference, state and permitted
claim duty. Claim the case before receiving participant directory names/emails,
family label and structured verification reference. Neither parent can claim or
inspect the staff projection, even if separately bound as staff. One active
reviewer claims and proposes; a different active approver must separately claim
and explicitly confirm. Appointments are rechecked on every action, disclosure
and replay. Role locks coordinate operational revocation with decisions. An
inactive assignee cannot finish; another eligible reviewer can recover the case,
invalidating an old proposal and approver assignment. Stale versions fail closed.

Approval needs explicit identity, authority, contact, jurisdiction and minimisation
checks, a structured outcome/reason and an opaque external verification reference.
No raw evidence upload or free-text allegation route exists. External evidence
must remain in the qualified team's separately approved access-controlled channel;
an opaque reference does not approve a new provider or residency arrangement.
A distinct approver reviews that evidence externally and confirms the current
proposal/case/access revisions. No AI or automatic consequential decision exists.

## Scoped access and appeal

Decisions, proposals and consent metadata are immutable to the runtime. SQL
constraints and validation triggers reinforce independent decisions, case-bound
grants, immutable deadlines and revision progression. Decision, grant and command
receipt commit together. A grant covers only this child's minimal profile and
both captured current membership generations, for an explicit expiry within 90
days. Each read/write rechecks live membership and current enabled grant. Updating
a name requires expected profile/access revisions and explicit shared-save consent.
A denial changes only the scoped profile grant, never parent membership or care.

Either parent can appeal an initial completed decision with a structured reason.
The other parent must freshly consent before it queues. The prior reviewer and
approver are excluded from both appeal duties. Filing an appeal preserves current
access. `uphold` cannot extend/reactivate or replace an existing grant; a changed
outcome needs a new explicit decision. One appeal per initial case is supported;
repeated appeals of appeals are unavailable, while fresh ordinary review requests
remain possible. Emergency protective restriction/removal remains unsupported and
must not be improvised through workspace administration.

## Replay, queues, notifications and recovery

Commands hash the key and canonical typed body, scoped to actor/operation/resource.
An advisory transaction lock serialises concurrent same-command submissions.
Same key/body recovers the original metadata receipt; changed body conflicts.
Current membership, role and disclosure rights are checked before replay. No child
name is copied into receipts; child save returns IDs/revision, then GET readback.
A timed-out write is unknown: keep the exact command/input in memory and retry it.
No plaintext draft or blanket offline queue is added. Leaving a screen can lose
in-memory recovery; reopen current state before starting another request.

A case transaction atomically enqueues one reference-only status event per revision
and one delayed deadline event. Existing bounded outbox leases/retries, SNS/SQS,
workflow execution and idempotent activity projection are reused; no paid service,
schedule or backup is added. Deadline processing uses a narrowly executable
security-definer function; the worker cannot read profiles or staff evidence.
API enforcement is immediate at the deadline; physical state/notification delivery
is eventual, not an emergency SLA. Duplicate worker deliveries cannot duplicate
activity. Exhausted deliveries use existing operator diagnosis/redrive; never
reset attempts or delete history.

Parents receive in-app notifications in the selected family's bell; open the
access screen for current state. No evidence or name is sent in event payloads. The event routing actor is the
request initiator; actual reviewer/approver audit remains in the private
proposal/decision records.
Current captured membership is rechecked before displaying review events. Delayed
deadline events for completed cases are hidden from the feed. The staff queue is
a bounded, paginated worklist refreshed in-app. This release adds no email, SMS,
push provider, automated contact or real-person test messages.

## Retention, operations and acceptance

A retention review is due after 90 days, not an automatic purge or statutory
retention promise. Account/operator/consent/decision/reference metadata and command
hashes are necessary for access and appeals; the profile keeps only its current
name/revision. Outbox/activity follow existing retention until qualified review.
Pending appeals, active grants, rights requests and lawful holds must be assessed
before any specifically approved disposal. No automatic deletion, cloud backup or
scheduled cleanup is introduced. Operational/legal/privacy/residency approval and
safe support/rights handling remain mandatory for real-family use.

Migration `0013_reviewed_child_access.sql` is additive and forward-only. It creates
no existing grants or reviewer appointments. Old clients remain denied child/care
access. Approval must name 0013 before merge because main automatically migrates
development before deploying API/worker artifacts. Verify all migration checksums,
constraints, grants, trigger identities and deployed ZIP hashes. Failure stops the
release; diagnose and roll forward. Do not drop tables, disable protections or
roll back independently without named approval.

Acceptance covers both independent consents, parent/self/foreign denial, strict
HTTP schemas, separated pair, role revocation/reassignment, scoped readback,
expiration, metadata-only replay, concurrency, independent appeal, membership
replacement, delayed delivery and duplicate notifications in disposable SQL.
Mobile tests cover consent, unknown-command recovery and denied staff entry.
Separate iOS/Android runtime acceptance is still required; a build is not proof.
