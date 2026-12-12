# MVP 1 story delivery — 12 December 2026

Source: GitHub label `mvp:1` in `kushwaha-samyak/co-parenting`. The label contains 20 open stories and 5 open epics. Work proceeds one story at a time; existing code alone does not establish story acceptance.

Selected first: **E03-03 (#34), recover immutable sends after network loss or app restart**. The server already retained replay identity; the missing device-persistent approved command was implemented in this delivery. See [architecture](architecture/message-send-recovery.md) and [verification](verification/message-recovery-2026-12-11.md).

| Issue | Story | GitHub | Acceptance in this delivery |
| --- | --- | --- | --- |
| [#3](https://github.com/kushwaha-samyak/co-parenting/issues/3) | [EPIC E01] Identity, family onboarding and equal-parent authority | open | Individual acceptance remains to be established |
| [#4](https://github.com/kushwaha-samyak/co-parenting/issues/4) | [EPIC E02] Protected contact, privacy and urgent help | open | Individual acceptance remains to be established |
| [#5](https://github.com/kushwaha-samyak/co-parenting/issues/5) | [EPIC E03] Calm messaging and trustworthy conversation records | open | Individual acceptance remains to be established |
| [#6](https://github.com/kushwaha-samyak/co-parenting/issues/6) | [EPIC E04] Reviewed parenting rules and shared care coordination | open | Individual acceptance remains to be established |
| [#7](https://github.com/kushwaha-samyak/co-parenting/issues/7) | [EPIC E05] Reliable Today, notifications and core publication | open | Individual acceptance remains to be established |
| [#24](https://github.com/kushwaha-samyak/co-parenting/issues/24) | [E01-01] Sign in, refresh and recover a personal session | open | Development acceptance passed: real Google sign-out/relogin and expiry on both platforms, SQL isolation, deployed signup hardening and hosted auth checks; [evidence and limits](verification/session-recovery-2026-12-12.md) |
| [#25](https://github.com/kushwaha-samyak/co-parenting/issues/25) | [E01-02] Create a family and accept a scoped invitation | open | Individual acceptance remains to be established |
| [#26](https://github.com/kushwaha-samyak/co-parenting/issues/26) | [E01-03] Manage family context, child details and membership | open | Individual acceptance remains to be established |
| [#27](https://github.com/kushwaha-samyak/co-parenting/issues/27) | [E01-04] Define and verify relationship authority policies | open | Individual acceptance remains to be established |
| [#28](https://github.com/kushwaha-samyak/co-parenting/issues/28) | [E02-01] Define and enforce protected-contact restrictions | open | Individual acceptance remains to be established |
| [#29](https://github.com/kushwaha-samyak/co-parenting/issues/29) | [E02-02] Keep Quick exit and urgent help accessible | open | Individual acceptance remains to be established |
| [#30](https://github.com/kushwaha-samyak/co-parenting/issues/30) | [E02-03] Publish data consent, retention, export and deletion rules | open | Individual acceptance remains to be established |
| [#31](https://github.com/kushwaha-samyak/co-parenting/issues/31) | [E02-04] Complete privacy and family-violence release review | open | Individual acceptance remains to be established |
| [#32](https://github.com/kushwaha-samyak/co-parenting/issues/32) | [E03-01] Deliver subject threads, replies and private inbox filters | open | Individual acceptance remains to be established |
| [#33](https://github.com/kushwaha-samyak/co-parenting/issues/33) | [E03-02] Check both subject and body and review a calm rewrite | open | Individual acceptance remains to be established |
| [#34](https://github.com/kushwaha-samyak/co-parenting/issues/34) | [E03-03] Recover immutable sends after network loss or app restart | open | Implemented; synthetic native iOS and Android acceptance passed, with retained reports and screenshots |
| [#35](https://github.com/kushwaha-samyak/co-parenting/issues/35) | [E03-04] Send private attachments and voice notes with review | open | Individual acceptance remains to be established |
| [#36](https://github.com/kushwaha-samyak/co-parenting/issues/36) | [E04-01] Review document versions and atomically apply one plan | open | Individual acceptance remains to be established |
| [#37](https://github.com/kushwaha-samyak/co-parenting/issues/37) | [E04-02] Support recurring care, holidays, calls and year totals | open | Individual acceptance remains to be established |
| [#38](https://github.com/kushwaha-samyak/co-parenting/issues/38) | [E04-03] Create and update events with reviewed travel evidence | open | Individual acceptance remains to be established |
| [#39](https://github.com/kushwaha-samyak/co-parenting/issues/39) | [E04-04] Request a swap and record only the other parent's decision | open | Individual acceptance remains to be established |
| [#40](https://github.com/kushwaha-samyak/co-parenting/issues/40) | [E05-01] Build Today from authoritative care, events and attention | open | Individual acceptance remains to be established |
| [#41](https://github.com/kushwaha-samyak/co-parenting/issues/41) | [E05-02] Deliver discreet notifications and user preferences | open | Individual acceptance remains to be established |
| [#42](https://github.com/kushwaha-samyak/co-parenting/issues/42) | [E05-03] Prove durable operations, database recovery and contracts | open | Individual acceptance remains to be established |
| [#43](https://github.com/kushwaha-samyak/co-parenting/issues/43) | [E05-04] Gate and publish MVP 1 on iOS and Android | open | Individual acceptance remains to be established |

No GitHub issues were closed, and this ledger does not mark the MVP complete. Existing membership, onboarding, safety, document and calendar work is preserved; it requires its own requirement-by-requirement acceptance before delivery claims.
