# Agent development harness

Start with [root instructions](../AGENTS.md) and [product context](product-context.md).
This harness is tracked with the repo. It is guidance for authorised development,
not a background bot or a grant to publish, deploy or alter GitHub state.

## Entrypoints and skills

`AGENTS.md` is the canonical instruction filename. Root instructions apply to
the repo; nested instructions add constraints for mobile, API, contracts, docs
and skills. Tools that do not automatically discover it must read it explicitly.
[Copilot instructions](../.github/copilot-instructions.md) point to the same
sources so there is one policy owner.

Skills live in `.agents/skills/<name>/SKILL.md`. Codex can discover repository
skills there; other agents can follow the root skill table and read the files.
Load only the skills relevant to the current task. No home-directory symlinks,
global installation, paid plugin, local optimisation proxy or MCP server is
required to read these instructions. GitHub access, native SDKs and actual
provider/target credentials remain prerequisites for their respective checks.

Nine foundation skills were copied from the owner's personal skill library on
12 December 2026: engineering standards, maintainable design, risk-based testing,
UX, system design, security, PostgreSQL, distributed systems and cloud engineering.
The decision/review references used by those skills are included. Repo-specific
Expo and Go skills adapt that guidance to the installed stack and privacy model;
product and issue skills route to maintained product sources. These are local
copies, not auto-updating dependencies. Review upstream changes deliberately;
never overwrite product-specific constraints during a sync.

The catalog now also includes `architecture-design` for domain/module ownership,
dependency direction, modular API evolution and decision records, plus
`integration-engineering` for provider contracts, OAuth/webhooks, durable effects
and recovery. Engineering standards and system design route to these only when
the task needs them; a small mobile change does not load the entire catalog.

| Engineering responsibility | Primary skill |
| --- | --- |
| TDD, focused review, evidence and change discipline | `engineering-standards` |
| Cohesion, DRY/KISS/SOLID and useful abstractions | `maintainable-design` |
| Domain ownership, dependency direction and evolution | `architecture-design` |
| Capacity, latency, consistency, resilience and tradeoffs | `system-design` |
| Provider APIs, OAuth, callbacks and recovery contracts | `integration-engineering` |
| Runtime delivery/replay/ordering mechanics | `distributed-systems` |
| Adverse cases and real integration/native evidence | `risk-based-testing` |

## Working from a GitHub issue

Useful requests include:

```text
Implement issue #<number>. Follow AGENTS.md and the github-issue-delivery skill.
Complete the mobile/API journey and report separate iOS and Android acceptance.

Pick the next dependency-ready MVP 1 story using the live project and evidence.
Implement it locally; leave Git and GitHub publication unchanged.
```

The issue skill resolves the origin, reads live criteria/discussion/dependencies,
checks existing code, then implements one complete story. Prefer connected GitHub
tools; authenticated `gh` is a fallback. If neither is available, state the gap
and work from supplied criteria without claiming the live backlog was checked.
The [story template](../.github/ISSUE_TEMPLATE/story.yml) captures outcome,
rules/design sources, dependencies and verifiable acceptance; existing issues
need not be rewritten to use it.

No scheduled pickup or unattended issue runner is installed. A future runner
needs its own trigger, scoped permissions, concurrency/claim mechanism, stopping
conditions and publication policy; this setup does not silently enable one.

## Development privacy guardrails

The [security-guardrails skill](../.agents/skills/security-guardrails/SKILL.md) is
required for every API, worker, mobile data-flow and delivery change. It turns
[privacy boundaries](architecture/privacy-security.md) into development checks:
no personal diagnostics, default-deny authority, bounded inputs, protected
storage and scoped async completion. Use local/free checks; add no paid services,
app-owned cloud backups or scheduled snapshots for development. Existing shared
backups belong to their infrastructure owner and are not disabled here.

## Commands and evidence boundaries

Run from the repo root unless stated. Check current script contents before use;
the commands below describe existing tools, not results from this setup task.

| Purpose | Command / requirement |
| --- | --- |
| Full shared verification | `./scripts/check.sh` |
| Regenerate canonical contracts | `./scripts/generate-contracts.sh` |
| Detect generated contract drift | `./scripts/check-contracts.sh` |
| API checks | Select `GOTOOLCHAIN` from `services/api/go.mod`, then in `services/api`: `go test -race ./...`, `go vet ./...`, `go build ./...`, `gofmt -l .` |
| SQL integration | In `services/api`: `go test -race -tags=integration ./...`, with `TEST_DATABASE_URL` pointing only at an owned disposable PostgreSQL instance |
| Mobile checks | In `apps/mobile`: `npm ci`, then `npm run typecheck`, `npm run lint`, `npm test` (iOS modules), `npm run test:android` (Android modules), `npx expo-doctor` as applicable |
| Synthetic local API | `./scripts/dev-api.sh` — loopback only |
| Local mobile auth-off | `./scripts/dev-mobile.sh` — explicit local target; full reload after mode changes |
| Isolated existing iOS journeys | `./scripts/test-native-isolated.sh`, optionally `documents` or `calendar`; requires installed app, Metro and the selected simulator |
| Android native image-log privacy | `./scripts/test-android-image-privacy.sh`; local SDK/JDK and Expo-generated Android project; real Kotlin/Robolectric test, no device or hosted build |
| Message-recovery journey | Inspect `scripts/test-mobile-message-recovery.py` and its current documented fixtures before selecting iOS/Android targets |

Use fast focused tests before broad checks. The shared gate includes dependency,
contract, Go, mobile and delivery-script checks. It is not a substitute for the
explicit SQL integration job or real native/provider acceptance. Existing
`test-native-isolated.sh` is iOS-oriented; do not label it an Android runner.
Coordinate native devices/ports and use owned synthetic state. Do not terminate
someone else's process or clear a device to obtain a passing test.

For behavior changes use TDD. Documentation-only work needs local link/path,
frontmatter/template and diff checks plus realistic instruction scenario review;
starting mobile/cloud services does not add evidence for changed prose.

## Manual native builds

Native iOS Simulator and Android APK workflows run only through
`workflow_dispatch`. Feature pushes, PRs and merges do not start native builds,
and native builds are not PR gates. The required `verify` check retains the
shared source, unit, type, lint and delivery checks. Native/provider acceptance
is separate evidence when the feature needs it.

From this repository, select the feature branch for an iOS simulator build:

```sh
gh workflow run ios-build.yml --ref feature/my-change
```

For a signed Android APK, dispatch the workflow from main and choose the feature
source with its input:

```sh
gh workflow run android-build.yml --ref main -f source_ref=feature/my-change
```

Android signing remains in the existing main-only `google-play` environment.
No environment or branch-protection setting changes are needed. Its artifact
name and receipt identify the actual checked-out source commit; the receipt also
records the workflow commit. Both workflows retain their build checks and
artifact verification. Neither publishes to a store.

The GitHub Actions **Run workflow** controls provide the same options. The
separate optional iOS picker-acceptance input is a manual native test, not a
required PR check.

## Handoff format

Report the concrete outcome and issue, commands actually run and results,
evidence files, separate native platform acceptance, and unresolved criteria.
Use `docs/verification/YYYY-MM-DD-<topic>.md` for new dated evidence (existing
files use both topic-first and date-first names). Never claim a deployment,
provider interaction or store release from unit tests or a build alone.

Before removing old docs/assets, inspect references and provenance. Preserve
original screenshots and prototype sources; label stale summaries and link
current evidence. For backend layout work use the staged
[modular API decision](architecture/repository-layout.md).
