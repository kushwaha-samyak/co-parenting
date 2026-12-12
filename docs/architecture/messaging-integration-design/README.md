# App, messaging integrations and AI approval

Design snapshot: 11 December 2026. Published on [tldraw page 14](https://www.tldraw.com/f/w91WH_iNZfN8fC_qBXb5u?d=v0.0.1468.848.HM1CcnhDHUEFSr4GCpPPY).

The diagram follows Alex and Jordan on separate phones through the authorised app backend and family-scoped data. It proposes Email/Gmail, SMS and WhatsApp. Gmail uses explicit Google OAuth scopes and selected threads/labels, with selected email forwarding as another proposed intake path. Connecting Gmail does not approve whole-inbox AI analysis or sending email. Official business APIs do not grant access to arbitrary personal conversations; authorised imports remain a separate read-only path. Provider capabilities and permissions require confirmation before implementation.

Three separate approval boundaries are shown: connecting a source, analysing selected content with the required participant consent, and releasing an exact reviewed result to a named audience/channel. Ongoing shared analysis proposes two-parent opt-in. Connection permission, delivery receipts and AI output never replace consent or domain-specific agreement. Required participant consent, lawful authority, AI provider/residency and retention are unresolved launch policy decisions, not claims of settled legal requirements.

Current foundations were checked against `api/openapi.yaml`, `apps/mobile/src/api/client.ts`, `services/api/internal/httpapi/router.go`, atlas pages 02/04/10/12 and [durable delivery](../durable-workflows.md). No implementation, canonical API change or live integration was introduced by this documentation task. Existing atlas pages can contain older historical proposals; this snapshot distinguishes the AWS development foundation from proposed AI/channel functionality.

- [High-resolution PNG](diagram.png): the image published to the board.
- [Editable SVG](diagram.svg): vector source for visual editing.
- [Native operations](tldraw-ops.json): retained shape/path source; not yet applied to the canvas.
- [Renderer](render.py): regenerates both diagram formats and operations.

Run `python3 docs/architecture/messaging-integration-design/render.py`. The renderer checks that every card's text fits. The SVG was parsed as XML and the PNG was visually inspected. Application tests are not applicable to this diagram-only change.

Publication: the image upload route added the updated shape `shape:mcp-8dXfLuasXJHJ2zdZeerKj-common-ground-email-sms-whatsapp-png` to `page:HM1CcnhDHUEFSr4GCpPPY` at (0, 0), size 2400 × 2924. The previous diagram image was removed using its exact shape ID; omitting the page argument avoided the connector's selected-page mismatch. Page inspection confirmed exactly one image remained, and a cluster screenshot verified Email/Gmail, SMS and WhatsApp with the original consent flow preserved. Existing other pages were preserved. The board image is one shape; editable component shapes remain in the retained source.

Checks: renderer completed with all card text fitting; SVG XML parsed; native operation IDs were unique; required channels were present and removed channels absent. The board cluster screenshot verified the published image. Application tests are not applicable. Native component-shape publication remains unverified.
