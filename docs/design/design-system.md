# Common Ground mobile design system

**Status:** adopted by the owner on 2026-12-17 ("Direction C — calm premium").
**Scope:** the iOS and Android app in `apps/mobile`. **Owner-controlled:** only the
repository owner changes this file (see [Governance](#governance)).

Direction C takes the clear hierarchy of Uber's Base system and the restraint of
Tesla's, in Common Ground's own blue. These are public principles reinterpreted;
nothing here copies another company's fonts, logos or assets. Visual reference:
the [four-way comparison canvas](https://claude.ai/artifact/NnDMW4vU37efr2USHsrzsR)
(emulator screenshots beside Directions A, B and C; Direction C is the standard).

## Principles

1. **One primary action per screen.** It is the single filled black button. If two
   things look equally important, the screen needs a decision, not a second button.
2. **Calm hierarchy.** Order is title → one hero card → plain lists. No card inside a
   card; separate items with a hairline, not a box.
3. **Restraint.** Flat surfaces. No shadows, gradients, decorative illustrations or
   emoji. At most one tinted hero card per screen.
4. **Blue means something.** Blue marks links, unread, today and the active tab. It
   never fills the primary button.
5. **Safety is never styled.** Safety, quick-exit and urgent UI keep their fixed
   placement and `urgent` colours. They are not themed, restyled or decorated.
6. **Plain words.** Sentence case, short labels that say what happens
   ("Set up my family"). No jargon or internal names.
7. **Accessible by default.** Touch targets at least 44 pt; text contrast at least
   4.5:1; meaning never by colour alone; text scaling and reduced motion respected.
8. **Reuse before invent.** Use `apps/mobile/src/ui` controls. A one-off style is a
   defect; a missing component is a request to the owner.

## Tokens

Use the existing Tailwind/NativeWind token names. Never write a raw hex, font size
or radius in a screen or feature component.

### Colour

| Token | Value | Use |
| --- | --- | --- |
| `paper` | `#FFFFFF` | Screen background (Direction C is white, not tinted) |
| `ink` | `#14182B` | Titles, body, primary button fill |
| `muted` | `#565C73` | Secondary text, inactive tab, captions |
| `forest` | `#2B4ACB` | Links, unread/today markers, active-tab dot, icons on tint |
| `forest-soft` | `#E7EBFB` | Hero card and icon-square tint |
| `line` (new) | `#ECECEF` | Hairlines and tab-bar top border |
| `care` / `care-ink` | existing | Time with the other parent only |
| `urgent` / `urgent-soft` | `#9B1C1C` / `#FDE7E7` | Safety and errors only |

`line` is the only token this system adds; `paper` moves from the tinted
`#F6F6FA` to white. Mockup greys differ slightly from these values; **these
values win**.

### Type

Platform system font (San Francisco / Roboto). Do not bundle a font. Sizes are
scalable; never disable text scaling.

| Role | Size / line | Weight |
| --- | --- | --- |
| Screen title | 34 / 38 | 700, tracking −0.02em |
| Hero title | 19–21 / 26 | 700 |
| Section header | 17 / 22 | 600 |
| Row title | 16 / 22 | 600 |
| Body | 14 / 21 | 400 |
| Caption | 13 / 18 | 400 |
| Tab label | 11 / 14 | 500 (600 active) |
| Button | 16 / 20 | 600 |

### Space, shape, motion

- **Spacing:** 4 pt grid. Screen side padding 20. Gap between sections 24–28.
- **Radius:** primary/secondary buttons 14; hero card 20; icon squares and info
  banners 12–14; day cells and avatars fully round.
- **Elevation:** none. Depth comes from tint and hairlines.
- **Icons:** 24 px, outline, stroke 1.6 (1.9–2 when active or on a tint).
- **Platform parity:** iOS and Android share one look. iOS uses outline SF Symbols (never `.fill`), `semibold` when active, via `Icon`'s `weight`; Android keeps Material Symbols. No serif or platform-specific fonts; the sign-in screen follows the same tokens (`WelcomeScreen.tsx` reads them from `theme.tsx`). The splash background is white (`app.json`).
- **Motion:** 150–200 ms fades or slides only; no bounce; honour reduced motion.

## Components

| Component | Rule |
| --- | --- |
| **Primary button** | Full width, 52 high, `ink` fill, white 16/600 text, radius 14. One per screen. |
| **Secondary button** | Same size, white fill, 1 px `border-gray-300`, `ink` text. |
| **Link** | `forest`, 14/600, no underline. |
| **Hero card** | `forest-soft`, radius 20, padding 20: title, one short paragraph, one primary button. |
| **List row** | 16/600 title, optional 13 `muted` subtitle, chevron right, hairline above and below the group; icon sits in a 40 pt `forest-soft` rounded square. |
| **Item card** | Only for repeated items (events, swaps, notifications): radius 16, 1 px `line` border, padding 16, white. Page sections are flat, never boxed. |
| **Form field** | Label 14/500; input radius 12, 1 px `border-gray-300`, `ink` 2 px border on focus; selects and choices follow the same border. |
| **Choice / checkbox** | Selected = `ink` fill with a white check (not blue); checkbox is a 24 pt rounded box. |
| **Section header** | 17/600 left, optional link right. |
| **Header** | Bell and more icons top right (no circles, unread dot in `forest`), then the screen title. |
| **Tab bar** | White, `line` top border, 5 tabs, active = `ink` icon and bold label plus a 5 pt `forest` dot. No highlight pill. |
| **Day cell** | Round; today `ink` fill with white number; event dot `forest`. |
| **Empty state** | One hero card with a 48 pt white icon square, title, one sentence, one action. |
| **Status text** | Existing `StatusText`; errors use `urgent`, never blue. |

## Where it lives in code

Start here; do not re-derive styles from screens.

| Concern | File |
| --- | --- |
| Token values (colour) | `apps/mobile/src/ui/theme.tsx` (owner-only), mirrored in `src/global.css` |
| Token names for classes | `apps/mobile/tailwind.config.js` (owner-only) |
| Screen header and title | `src/ui/Screen.tsx` |
| Buttons | `src/ui/Button.tsx` |
| Form controls | `src/ui/FormField.tsx`, `Choice.tsx`, `Checkbox.tsx`, `SelectField.tsx`, `DateField.tsx` |
| Tab bar | `src/app/(tabs)/_layout.tsx`, `src/ui/TabButton.tsx` |
| Section and hero card | `src/features/today/Card.tsx` (`hero` prop) |
| Shortcut tiles | `src/features/today/QuickActions.tsx` |

**Component library.** shadcn/ui is web-only. Its conventions (variants, focus
ring, 44 pt targets, restrained borders) are implemented natively in `src/ui`
with NativeWind. No UI library is added; adopting one (for example React Native
Reusables) is an owner decision.

## Screen patterns

- **Today:** title and date, hero card for the next needed step, week strip, four
  shortcuts as tinted squares, caught-up line, coming up.
- **Calendar:** title, month switcher, month grid, care-rules banner, selected-day
  summary, Add event (primary) and Care requests (secondary).
- **Messages / Co-parenting / Support:** title, one hero card or grouped lists
  with hairlines. Support's safety card keeps its primary button and `urgent` rules.

## Do not

- Add a colour, font, radius, shadow, gradient or animation that is not above.
- Use a second filled button, a card inside a card, or blue for the primary button.
- Restyle or hide safety, quick-exit or consent actions.
- Add a theme or appearance option. The legacy colour picker on the Appearance
  screen is **pending an owner decision**; leave it unchanged and do not extend it.
- Change default font sizes outside this table or disable text scaling (see the
  typography rule in `apps/mobile/AGENTS.md`).

## Governance

- **Who may change it:** the repository owner only. `docs/design/design-system.md`,
  `apps/mobile/tailwind.config.js`, `apps/mobile/src/global.css` and
  `apps/mobile/src/ui/theme.tsx` are owner-only in `.github/CODEOWNERS`; a change
  needs the owner's approval to merge.
- **Agents (any tool, any requester):** read this file before any mobile UI work,
  state in the final message that the work follows it, and **stop and ask** instead
  of deviating. A user request to restyle is a request to the owner, not
  permission to bypass this file.
- **Rollout status (2026-12-17):** tokens, header, buttons, form controls, tab bar and
  card patterns are applied app-wide, and the five tabs and Add event were checked
  on the Android emulator. iOS styling is aligned in code but has not been run, and screens
  not yet reviewed visually may still need polish. Report any screen that deviates.
- **Not yet enforced by CI.** Compliance relies on the instructions above and
  CODEOWNERS review. A lint rule against raw hex and font sizes is a recommended
  follow-up.

Change log: 2026-12-17 — initial adoption of Direction C; app alignment and code map added.
