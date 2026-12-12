# Student Desk — Design System (MASTER)

The source of truth for colour, type, spacing and component rules. Built around the brand
the app already has (deep teal + warm cream) rather than a new look. Checked with ui-ux-pro-max:
the education/LMS colour profile (teal primary, amber accent) matches this direction.
The generic "admin dashboard" result (dark OLED theme, Fira Code) was rejected as a poor
fit for a tutor using a phone in daylight.

## Direction
- **Product:** A private tutor's daily desk for students, lessons, attendance, bills, exams and expenses.
- **Character:** calm, exact, a little warm.
- **World:** a teacher's planner and exercise book — cream paper, teal ink, a highlighter for what matters today.
- **Moments:** the fees chart on the dashboard and the week view in the planner carry colour. Everything else stays quiet.
- **Signature:** syllabus pills (Checkpoint / IGCSE / AS / A2), used consistently and only for syllabus.

## Colour tokens (light)
All text pairs pass WCAG AA 4.5:1 on their surface; focus ring passes 3:1.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--bg` | `#FBFAF4` | page background | — |
| `--panel` | `#FFFFFF` | cards, drawer | — |
| `--panel2` | `#F5F2E6` | table headers, subtle fills | — |
| `--bd` | `#E8E4D4` | hairline borders | — |
| `--tx` | `#12343B` | primary text | 12.7 on bg |
| `--mut` | `#56696C` | secondary/muted text (was `#667A7D`, 4.32) | 5.53 on bg, 5.15 on panel2 |
| `--brand` (`--teal`) | `#0F4C5C` | sidebar, primary buttons, focus ring | white on it 9.5 |
| `--hl` (`--sun`) | `#F7E9A6` | active nav, "today" highlight | tx on it 10.9 |
| `--success` (`--g` in code) | `#1E7A45` | Paid, Active, success (was `#2E9D5B`, 3.45) | 5.35 |
| `--warning` (`--amb`) | `#8A5A00` | Unpaid, warnings (was `#B97400`, 3.78) | 5.93 |
| `--danger` (`--red`) | `#B83A22` | errors, destructive (was `#D9482E`, 4.27) | 5.73 |
| `--ring` | `#0F4C5C` | `:focus-visible` outline 2px, offset 2px | 9.09 |

**Remove from the chrome:** `#4F46C8` indigo as a general accent (currently the single most-used hex),
the purple/orange swooshes, the cream circle, and radial colour glows inside stat cards.

## Syllabus colours (white text, all ≥ 5.2:1)
| Syllabus | Value (was) |
|---|---|
| Checkpoint | `#237A49` (`#2E9D5B`, 3.45) |
| IGCSE | `#B8481B` (`#E8622C`, 3.38) |
| AS | `#4A4FB0` (`#4F46C8`) |
| A2 | `#A62D68` (`#C2377D`) |

## Subject colours
Assign from a fixed 8-colour list **in order of first use**, not by hashing the name, so
no two subjects share a colour until there are more than eight. Keep the text label next
to every dot so colour is never the only cue. A colour the tutor picks for a subject wins,
and is taken out of the list for the others.

`#0F4C5C` teal · `#B8481B` rust · `#4A4FB0` indigo · `#237A49` green · `#A62D68` plum ·
`#9A7400` ochre · `#0E7C86` sea · `#8A5A2B` brown (all ≥ 3:1 on white, for dots)

## Typography
- Family: keep the system stack (`-apple-system, "Segoe UI", Roboto, Inter, sans-serif`).
  It's offline-safe, so there's no web-font download for an app that works offline.
- Figures: `font-variant-numeric: tabular-nums` on all amounts, hours and dates.
  Use the mono family only for times in the planner, not for amounts or labels.
- Scale (px): 12 · 13 · 14 · 16 · 20 · 24 · 32. Replaces the 26 sizes currently in use;
  11, 11.5, 12.5, 13.5, 9 and 10 go.
- Body 14px desktop / 16px phone, line-height 1.45.
- Weights: 400, 500, 600. No 700/800 headings; hierarchy from size and colour.

## Spacing & shape
- 4px grid: 4 · 8 · 12 · 16 · 20 · 24 · 32. Cards pad 20, compact panels 16, page edge 24 (16 on phone).
- Radius: controls 10, cards 14, drawer/modal 18, pills 999. Nested radius = outer − padding.
- Shadow: one soft neutral shadow for raised cards; none on flat rows.

## Controls
- Minimum hit area 44×44 on touch (`@media (pointer:coarse)`), 36 on desktop pointer.
- Checkboxes and radios: `accent-color: var(--brand)` and a 44px label hit area.
- Every control shows `:focus-visible` with the ring token. A control that's visually hidden
  (month picker, filter selects) passes focus to a visible wrapper (`:focus-within`).
- Buttons: primary = brand fill; secondary = white with hairline; destructive = danger text.

## Motion
- 150ms colour/background, 200ms transform/opacity; one easing `cubic-bezier(.2,.0,.0,1)`.
- No looping animation; honour `prefers-reduced-motion`.

## Components to standardise
Stat card (label, figure, comparison; no icon glow) · Pill (syllabus only) · Status badge
(Paid / Unpaid / Active, text + colour) · Drawer (role="dialog", aria-modal, focus trap,
return focus) · Confirm modal (same) · Toast (`role="status"` / `aria-live="polite"`,
`role="alert"` for errors).

## Button names and placement
- One page header holds at most one main action (dark fill) and one **Reports ▾** menu (`rptMenu()`).
  Other actions are outlined buttons.
- Add buttons read "+ Add …": + Add student, + Add entry, + Add exam, + Add subject,
  + Add to planner, + Add widget, + Add extra class.
- One name per thing, everywhere: **Attendance report** (Dashboard, Attendance, Students),
  **Payment summary** (Dashboard, Billing). A dialog's title matches the button that opened it.
- Say what happens: "Turn on reminder", "Turn on alarms", "Edit bill message",
  "Reset to template", "Load latest version", "Save to Google Drive".
- Planner: swipe left for the next week (or month/day), right for the previous one; the ‹ › buttons stay.
- Destructive actions sit in their own card at the end of a page, never beside everyday buttons.
- Sentence case for labels ("Send bills", not "Send Bills").
