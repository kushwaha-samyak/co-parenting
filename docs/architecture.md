# Local architecture

Reading note, 12 December 2026: this page retains local-first design history.
The AWS development pilot section below and its linked current code/evidence
supersede the earlier Azure/database proposals for development. The new
[repository layout decision](architecture/repository-layout.md) records the
modular single-image API target; that source move and container runtime are not
implemented by the agent setup. Use [product context](product-context.md) for
orientation and dated verification for acceptance.

Expo Router/TypeScript native application in `apps/mobile`; Go/Gin API in `services/api`. Organize mobile features by business journey, reusable UI by actual repeated patterns, and API domains under `internal/`. Canonical API schemas generate mobile wire types; never duplicate business decisions in screen code.

Start with one API process and one local durable store. No microservices, queues or cloud dependencies are needed for local iteration. A serialized transaction owns message append and idempotency records. Store credentials in iOS Keychain through SecureStore; never plaintext query caches. Sensitive drafts/caches need an explicit encryption and retention decision before persistence.

Future blueprint mapping retains Azure Australia East, External ID, managed SQL/immutable Blob, Content Safety/OpenAI/Document Intelligence/Speech, inbound email and push. These are planned adapters, not implemented local integrations. Local Go requirement supersedes the blueprint's unspecified server language. Database choice must be revisited against Azure SQL versus the house pgx/Postgres preference before hosted delivery.

Trust boundary: family messages, child schedules and health records are sensitive assets. Other local processes, a foreign family member and a compromised dependency are threats. Bind the API to loopback, require scoped sessions, bound bodies/timeouts, redact payloads and use synthetic data. A local simulator session is not production identity. Cross-family object lookups return 404. Unknown authority fails closed.

Mobile failures preserve safe inputs, show actionable errors, and never display fabricated zero/empty success. Reads may refresh after foregrounding. Writes are not silently retried under new identities. [Approved message commands](architecture/message-send-recovery.md) now use scoped protected recovery and explicit identical retry; other persistent offline commands remain deferred.

Verification target is iPhone 17 Pro Max with the installed iOS runtime (the device name is distinct from the OS version). Native build/runtime must be observed, not inferred from a web export. Android coverage is also required by the mobile skill before claiming cross-platform acceptance.

## Local testing override

The user explicitly requested no authentication on 11 December 2026. The current API serves one synthetic family with an Alex/Jordan local actor header. It must bind to 127.0.0.1; the executable rejects other hosts. This replaces session authentication for the local prototype only. `scripts/dev-mobile.sh` explicitly selects auth off and the loopback API, even when a hosted `.env.local` exists. The shared connection resolver controls both the sign-in gate and request credentials. Off is restricted to exact local emulator addresses; hosted APIs retain server authentication independently. `on` and `auto` remain available. Switching modes requires a full app reload; it does not migrate local records to hosted workspaces. The production trust-boundary design above remains future work, not an implemented guarantee. Messages are currently stored by one process using atomic local JSON replacement; concurrency/idempotency/integrity tests cover that actual adapter.

## Reviewed-rule ownership (11 December 2026)

`internal/family` owns one atomic version-2 JSON aggregate: messages, document versions, applied reference, revision and command replay. It reads legacy message arrays without rewriting history. `internal/care` projects the reviewed rules into a month; `internal/message` evaluates text against those rules. HTTP handlers validate bodies against embedded canonical OpenAPI before dispatching. A checked document ID binds each new send to the current applied version; an already committed command replays its original result.

Document routes expose list, reviewed-text creation and explicit apply. Care calendar is a read projection. These APIs are implemented; uploads, extraction, native document/calendar editing, ordinary events and swaps now have local implementation; native acceptance is recorded separately. The neutral privacy cover unmounts family content and clears query state; Return remounts the app.

## Native reviewed-rule journey

The `/documents` route owns the source/rule editor, version library and explicit apply review. Shared `FormField` and `Checkbox` controls support labelled input and review; the editor exposes a keyboard Done control and confirms draft discard. Care display lives under `features/calendar`; Today consumes the same care projection and uses the family timezone. The family page and calendar link to the document library.

A checked review is tied to the loaded library revision. New revisions clear that confirmation. Unknown writes retain their original payload/key until resolved; reload errors preserve the review. In-progress state is currently held in memory: device termination can lose an unsaved draft or pending command identity, so durable encrypted draft/command recovery remains an acceptance gap. Quick exit deliberately unmounts private content. No production document-conflict authority is inferred.

## AWS development pilot (11 December 2026)

The owner selected the existing AWS development account/shared VPC and RDS for
the synthetic hosted pilot. The [AWS integration reference](architecture/aws-development.md)
now owns its Lambda, Cognito, dedicated private subnets, SQL migrations, private
OpenAPI, mobile sign-in and delivery boundaries. This supersedes the older Azure
hosting proposal for development. Local loopback iteration remains supported;
real-family and production acceptance are separate from this two-tester pilot.

## Shared events and agreed care changes

`features/calendar` owns reusable event/request editors, list cards and month/day projections; `/event` and `/swaps` are Expo Router journeys. `internal/family` owns event/swap persistence and durable replay in the existing version-2 aggregate. `internal/care` overlays explicit agreed intervals on reviewed rules. Shared message-record construction preserves the existing hash chain for ordinary sends and written swap decisions. Each local write is one atomic replacement; a failed persist changes neither live nor reopened state.

The API Backend contract requires calendar persistence in every registered adapter, so missing calendar support is a compile-time error rather than a runtime capability switch. Storage failures still return explicit retryable errors. PostgreSQL calendar storage is implemented through migration 0004 and the shared family transaction. Calendar handlers derive the workspace from verified request context; they never use the local family constant when hosted. See database.md for schema ownership and recorded deployment acceptance. OpenAPI 0.3.0 is canonical for event list/review/save and swap list/review/request/decision, including unavailable responses. Native requests preserve the same body/key after an unknown outcome; conflicting actions remain disabled until resolved. Unsaved drafts and unresolved command identities are still memory-only.

## Hosted request paths and mobile identity

Hosted routes derive the actor and workspace once from verified request context and deny missing sessions. Explicit local adapters retain synthetic actor headers only for loopback fixtures. Shared transport validation maps known errors consistently and logs request IDs, route/status/duration and safe error types without payloads or credentials.

Registered-user resolution uses a read-only lookup. Cognito userInfo is cached briefly by a token digest, bounded by token expiry, while current workspace membership is checked on each request. PostgreSQL reads load only the required domain state from a read-only repeatable snapshot and do not wait for household writers; commands retain membership/household locks and atomic durable replay. Original command keys are owned by their message, document or calendar ledger. No SQL migration or persisted data format changes accompany these request-path changes.

The shared mobile header has a "…" account menu showing the current account's saved name and private photo. Local auth-off fixtures have no authenticated profile and show a "Local preview" menu; the normal Android/iOS test target uses hosted Google identity. See [the API/mobile release checks](verification/api-mobile-release-2026-12-11.md) for the isolated snapshot and rollout evidence.
