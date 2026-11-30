---
name: "CampBuddy — Transit & Field Guide"
description: "Architectural daylight wayfinding design system for CampBuddy's WordCamp companion web app, PWA, and synchronized cross-platform token spine."
colors:
  signal-vermilion: "#e13b1e"
  vermilion-text: "#c22d13"
  vermilion-text-dark: "#99210c"
  burnt-ember: "#d94e1f"
  deep-ember: "#b42810"
  vermilion-tint: "#fde8df"
  transit-cobalt: "#1d4ed8"
  signal-ochre: "#d97706"
  midnight-hall: "#182235"
  stone-paper: "#f6f5f0"
  stone-wash: "#edeae0"
  surface-chalk: "#ffffff"
  warm-hairline: "#ddd8ca"
  carbon-ink: "#111827"
  graphite-muted: "#444a54"
  slate-meta: "#5c6370"
  emerald-ready: "#059669"
  emerald-text: "#047857"
  crimson-alert: "#dc2626"
  crimson-text: "#b91c1c"
typography:
  display:
    fontFamily: "'Baloo 2', 'Poppins', system-ui, sans-serif"
    fontSize: "3.4rem"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.03em"
  page-title:
    fontFamily: "'Baloo 2', 'Poppins', system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "'Baloo 2', 'Poppins', system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.03em"
  title:
    fontFamily: "'Baloo 2', 'Poppins', system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Poppins', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "'Poppins', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.06em"
  mono:
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
rounded:
  chip: "4px"
  input: "8px"
  row: "12px"
  card: "16px"
  sheet: "24px"
  stage: "28px"
  pill: "999px"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  5: "20px"
  6: "24px"
  8: "32px"
  10: "40px"
  12: "48px"
  16: "64px"
components:
  button-primary:
    backgroundColor: "{colors.vermilion-text}"
    textColor: "{colors.surface-chalk}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "9px 18px"
  button-primary-hover:
    backgroundColor: "{colors.vermilion-text-dark}"
    textColor: "{colors.surface-chalk}"
  button-secondary:
    backgroundColor: "{colors.vermilion-tint}"
    textColor: "{colors.vermilion-text-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "9px 18px"
  button-outline:
    backgroundColor: "{colors.surface-chalk}"
    textColor: "{colors.carbon-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "9px 18px"
  card-surface:
    backgroundColor: "{colors.surface-chalk}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.card}"
    padding: "20px"
  input-field:
    backgroundColor: "{colors.surface-chalk}"
    textColor: "{colors.carbon-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.input}"
    padding: "10px 12px"
  chip-selected:
    backgroundColor: "{colors.signal-ochre}"
    textColor: "{colors.carbon-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
  departure-stage:
    backgroundColor: "{colors.midnight-hall}"
    textColor: "{colors.surface-chalk}"
    rounded: "{rounded.card}"
    padding: "18px"
  page-head:
    textColor: "{colors.carbon-ink}"
    typography: "{typography.page-title}"
    padding: "12px 0 24px"
---

# Design System: CampBuddy — Transit & Field Guide

## Overview

**Creative North Star: "The Transit & Field Guide"**

CampBuddy is built for crowded WordCamp hallways, registration queues, and sunlit campus courtyards where attendees have two seconds to decide where to walk next. Drawing from physical transit departure boards and Swiss exhibition pocket guides, this system trades decorative glassmorphism and neon SaaS glows for crisp uncoated stone paper, pure chalk cards, hairline rules, and unmistakable signal colors.

Every screen operates under a clear functional hierarchy: light daylight surfaces carry schedules, directories, and forms at maximum legibility, while a high-contrast Midnight Hall departure stage anchors live event timing and featured spotlights. Color is rationed strictly so Signal Vermilion calls out primary actions and urgent schedule shifts, Transit Cobalt marks active sessions, and Signal Ochre highlights selected states without visual noise.

**Key Characteristics:**
- Matte uncoated Stone Paper (`#f6f5f0`) paired with Pure Chalk (`#ffffff`) cards and crisp 1px Warm Hairlines (`#ddd8ca`).
- Zero blur-heavy glassmorphism, zero zero-offset neon halos, and zero one-sided accent bars on rounded containers.
- Tabular numerals (`font-variant-numeric: tabular-nums`) on live clocks, session timestamps, and counts for vertical scan alignment.
- Stepped architectural corner radii that scale strictly with container hierarchy from `4px` badges up to `28px` hero stages.
- Synchronized cross-platform token spine verified by `npm run brand` across SCSS, Tailwind 4, JS canvas, PHP defaults, and Kotlin Compose.

## Colors

A daylight-first architectural palette where neutral stone and chalk carry 76% of the interface, leaving Signal Vermilion, Transit Cobalt, and Signal Ochre to carry clear operational meaning.

### Primary
- **Signal Vermilion** (`#e13b1e`): Reserved for primary brand icons, focus outlines, active beacons, and section index rules.
- **Vermilion Text** (`#c22d13`): Accessible small-text, link, and primary button fill start (achieves 5.27:1 on Stone Paper and 5.71:1 with white labels).
- **Vermilion Text Dark** (`#99210c`): Hover and pressed states for vermilion text and active navigation labels on Vermilion Tint (`#fde8df`).
- **Burnt Ember** (`#d94e1f`) / **Deep Ember** (`#b42810`): Gradient partners for primary brand surfaces and primary buttons (`135deg`, white label contrast ≥ 6.0:1).

### Secondary
- **Transit Cobalt** (`#1d4ed8`): Reserved for session schedules, active "Happening now" borders, and track time indicators (6.2:1 on Stone Paper).
- **Signal Ochre** (`#d97706`): Selected choice chips paired with Carbon Ink (`#111827`, 5.3:1), and high-visibility highlights inside dark departure-board stages.

### Tertiary
- **Midnight Hall** (`#182235`): Deep slate-navy stage used exclusively for the live event departure-board hero, featured spotlight cards, and desktop QR notice artwork.
- **Emerald Ready** (`#059669`) / **Emerald Text** (`#047857`): Offline-cached readiness indicators, completed quests, and DPDP compliance badges.
- **Crimson Alert** (`#dc2626`) / **Crimson Text** (`#b91c1c`): Destructive actions, form validation errors, and emergency helpdesk anchors.

### Neutral
- **Stone Paper** (`#f6f5f0`): Uncoated warm stone primary page ground across web and PWA views.
- **Stone Wash** (`#edeae0`): Recessed filter wells, alternating schedule rows, and inactive icon plates.
- **Surface Chalk** (`#ffffff`): Elevated cards, sticky top/bottom navigation chrome, dialogs, and form controls.
- **Warm Hairline** (`#ddd8ca`): Structural 1px borders and list dividers.
- **Carbon Ink** (`#111827`), **Graphite Muted** (`#444a54`), **Slate Meta** (`#5c6370`): Three-step readable typography hierarchy on light grounds (16.5:1, 8.3:1, and 5.69:1 on Stone Paper).

### Named Rules
**The One-Signal Rule.** Signal Vermilion (`#e13b1e` / `#c22d13`) marks primary actions and live alerts only; destructive actions always use Crimson (`#dc2626` / `#b91c1c`) so "Delete" never reads like "Save".
**The Event-Agnostic Chrome Rule.** Individual WordCamp colors live only inside event logos and social exports, never in CampBuddy's navigation, buttons, or card surfaces.
**The AA Text Deepening Rule.** Bright primary (`#e13b1e`) is reserved for icons, borders, and large marks; small text and white-labeled pills always step down to Vermilion Text (`#c22d13`) or Deep Ember (`#b42810`).

## Typography

**Display Font:** `'Baloo 2', 'Poppins', system-ui, sans-serif` (self-hosted WOFF2 subsets including Latin, Latin Extended, and Devanagari — matching native `Theme.kt` 1:1).
**Body Font:** `'Poppins', system-ui, -apple-system, 'Segoe UI', sans-serif` (self-hosted WOFF2 subsets for Latin, Latin Extended, and Devanagari).
**Label/Mono Font:** `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` for tabular schedules, handles, and Camp Card codes.

**Character:** Geometric, warm, and upright—Baloo 2 provides friendly, unmistakable signage weight across both Latin and Devanagari while Poppins keeps dense schedules and multi-script Hindi/English text calm and scannable.

### Hierarchy
One step per level, never two levels at one size (`resources/scss/layout/_page.scss`):
- **Display** (`800`, `clamp(2.15rem, 1.4rem + 3vw, 3.4rem)`, `1.04`): the hub title, only on the two home pages (`/` and an event's home), via `.page-head--hub`.
- **Page title** (`800`, `clamp(1.875rem, 1.45rem + 1.6vw, 2.5rem)`, `1.08`, `-0.025em`): the `h1` of every other page (`.page-head__title`). No index rule: the page head's own ink rule frames it.
- **Headline** (`800`, `clamp(1.375rem, 1.12rem + 1vw, 1.75rem)`, `1.12`): section titles (`.section-head__title`, `.guide-section__title`, `.legal-card h2`), anchored by a 36px × 3px Signal Vermilion index rule.
- **Title** (`700`, `1.125rem`, `1.25`): Card headings, schedule talk titles, and dialog titles.
- **Body** (`400`, `1rem`, `1.55`): Primary reading copy, form inputs (16px minimum to prevent iOS focus zoom), and descriptions (`65–75ch` max measure).
- **Label** (`700`, `0.75rem`, `1.2`, `+0.06em` uppercase): Badges, table column headers, and filter metadata.

### Named Rules
**The Tabular Time Rule.** Clocks, session times, countdowns, and metric counts always apply `font-variant-numeric: tabular-nums` so columns stay rock-steady as numbers tick.
**The Zero-Eyebrow Rule.** Section headings carry their own weight without decorative kicker pills floating above them. The page head's trail is not an eyebrow: it is a real breadcrumb (links back to where you came from), and facts like "Free · No sign-up" go in the fact chips under the buttons, not above the title.

## Layout

CampBuddy operates phone-first at full viewport width (`16px` horizontal gutters on mobile), transitioning smoothly at `640px` (`tablet`) to an `84px` left navigation rail and `24px` gutters, and at `1024px` (`desktop`) to a `220px` persistent sidebar within a `1280px` unified shell (`topbar__inner`, `#main-content`, and `site-footer__inner`).

Spacing follows a strict `4px` architectural scale (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64px`) with tighter internal grouping (`8–12px`) inside cards and generous separation (`24–48px`) between sections, maintaining more space above headings than below them.

### Page anatomy (the page standard)
Every attendee-facing page, public or inside a WordCamp, is built the same way. Only two shells exist: the **site shell** (public pages: topbar, content, footer) and the **event shell** (`x-attendee-layout`: the same topbar plus the event nav as phone bottom bar, `84px` tablet rail or desktop sidebar).

1. **Page head** (`<x-attendee.page-head>`): a `2px` Carbon Ink rule, then a breadcrumb trail (`parent / this page`, JetBrains Mono caps) with an optional status on the right, the `h1`, the lead (max `62ch`), the action buttons and optional fact chips. A hairline closes it. Trails: public pages `Home / …`, event pages `#short-name / …` (back to the event's home), an event's home `All WordCamps / #short-name`.
2. **Status board** (home pages only): the Midnight Hall board right under the page head: the picker's featured WordCamp, an event's venue clock, next session and saved count. Both have the same full `1px` hairline and no one-sided accent bar.
3. **Sections**: each opens with a `.section-head` (headline, optional description, optional "see all →" link), then its content. Sections are not cards; cards live inside sections.
4. **Footer**: `resources/views/attendee/partials/footer.blade.php` everywhere: logo, social links, copyright, Privacy / Terms, *Analytics choice*, APK link. Event pages add the quiet "Event staff" sign-in line, and the footer sits in the content column beside the rail.

**Rhythm:** `--page-head-gap` under the page head (`24px` phone / `32px` tablet+), `--section-gap` between top-level sections (`40px` / `48px`). Long documents (About, Guide, Privacy, Terms) keep their "On this page" rail in the same left column as the event sidebar on desktops; below desktop it docks as a sticky chip rail right under the page head.

## Elevation & Depth

Surfaces sit cleanly on Stone Paper (`#f6f5f0`) and achieve separation through **surface contrast + 1px Warm Hairlines (`#ddd8ca`) + restrained ink-tinted shadows**. Backdrop blur and zero-offset colored neon glows are retired.

### Shadow Vocabulary
- **sm** (`box-shadow: 0 1px 2px rgba(17, 24, 39, 0.05), 0 1px 3px rgba(17, 24, 39, 0.04)`): Resting chalk cards, topbar hairline lift, and input fields.
- **md** (`box-shadow: 0 2px 4px -1px rgba(17, 24, 39, 0.05), 0 8px 20px -6px rgba(17, 24, 39, 0.10)`): Interactive card hover states, landing hero stage, and departure board card.
- **lg** (`box-shadow: 0 4px 10px -2px rgba(17, 24, 39, 0.06), 0 16px 32px -12px rgba(17, 24, 39, 0.16)`): Open modals, bottom sheets, and desktop featured stage.
- **xl** (`box-shadow: 0 8px 16px -4px rgba(17, 24, 39, 0.08), 0 24px 48px -16px rgba(17, 24, 39, 0.22)`): Top-layer consent bars and floating confirmation dialogs.

### Named Rules
**The Hairline-First Rule.** Every elevated card and navigation bar carries a real `1px` border (`#ddd8ca`) so structure holds up even in bright outdoor glare where subtle shadows disappear.
**The No-One-Sided-Bar Rule.** Rounded boxes never use thick `border-left` accent strips; active or urgent states communicate through full `1.5px` colored borders, soft semantic tints, and leading icons.

## Shapes

Four corner tiers, nothing else on an attendee page (`resources/scss/layout/_surfaces.scss`; native `Radii`):
- **Panel** (`24px`): a full-width box of its own — the stage on the two home pages, banners, the onboarding and data-request boxes, the legal reading card, bottom sheets and dialogs.
- **Card** (`16px`): a box in a grid or list — event cards, quick-action tickets, bento and quest cards, the boards inside a stage.
- **Row** (`12px`): a box inside a card, accordion rows, the station-marker tiles.
- **Chip** (`4px`): labels, facts and tags. Inputs keep `8px`; buttons, filter chips and avatars stay round (`999px`).

### Named Rules
**The Four-Tier Rule.** A new corner value is a bug, not a style. Pick the tier the box belongs to; `tests/js/page-standard.test.mjs` fails on any new off-tier radius and holds the old list to shrinking.
**The Ticket Rule.** A card that leads somewhere tears off at its action line: a `1.5px` dashed perforation with a half-circle notch bitten out of each side (event card footers, About's bento chips, quick-action stubs; native `ticketPerforation`).

## Components

Every interactive component enforces a minimum `44 × 44px` tap target on web (`48dp` native), paired `:hover` and `:focus-visible` states via `@include m.hover`, and scale-down press feedback (`scale(0.98)` / `0.95`) gated behind `prefers-reduced-motion`.

### Buttons
- **Shape:** Full pill (`999px`), minimum `44px` height (`40px` for `--compact` with expanded touch hit-area), `max-width: 420px`.
- **Primary:** Linear gradient from Vermilion Text (`#c22d13`) to Deep Ember (`#b42810`), white label, subtle vermilion drop shadow (`0 2px 6px -1px rgba(194, 45, 19, 0.28)`).
- **Hover / Focus:** Shifts `-1.5px` up to Deep Vermilion (`#99210c`), accompanied by a `2px` Signal Vermilion focus outline and `3px` halo (`--shadow-focus`).
- **Secondary / Outline:** Secondary uses Vermilion Tint (`#fde8df`) with Vermilion Text Dark (`#99210c`); Outline uses Pure Chalk (`#ffffff`) with a `1.5px` Warm Hairline (`#ddd8ca`) border that shifts to Signal Vermilion on hover/focus.

### Chips
- **Style:** Pill (`999px`), Pure Chalk (`#ffffff`) ground, `1px` Warm Hairline (`#ddd8ca`), Carbon Ink (`#111827`) text at `14px / 600`.
- **State:** Selected chips switch to Signal Ochre (`#d97706`) with Carbon Ink text and a leading checkmark (`✓`) so selection is never conveyed by color alone.

### Cards / Containers
- **Corner Style:** `16px` (`--radius-card`).
- **Background:** Pure Chalk (`#ffffff`).
- **Shadow Strategy:** `sm` at rest, lifting `-1.5px` to `md` with Signal Vermilion border on hover/focus; `.card--now` shifts to `#eff6ff` with a `1.5px` Transit Cobalt (`#1d4ed8`) border.
- **Border:** `1px solid #ddd8ca`.
- **Internal Padding:** `20px` (`$space-5`) standard, `10px 12px` for quick-action grid tiles.

### Inputs / Fields
- **Style:** Pure Chalk (`#ffffff`) background, `1px solid #ddd8ca`, `8px` radius, `44px` minimum height, `16px` text size (`1rem`).
- **Focus:** Border shifts to Signal Vermilion (`#e13b1e`) with a `3px` soft halo (`rgba(225, 59, 30, 0.16)`), `caret-color: #e13b1e`.
- **Error / Disabled:** `aria-invalid="true"` or `:user-invalid` shifts border to Crimson Alert (`#dc2626`) with matching error message below.

### Navigation
- **Style:** Crisp matte Chalk (`#ffffff`) sticky topbar (`56px` mobile / `64px` tablet+) and fixed bottom navigation (`64px` + `env(safe-area-inset-bottom)`), separated from scrolling content by `1px solid #ddd8ca` hairlines. Active bottom-nav icon sits inside a Vermilion Tint (`#fde8df`) pill with Vermilion Text Dark (`#99210c`) label; tablet (`640–1023px`) switches to an `84px` left rail; desktop (`≥ 1024px`) promotes to a `220px` sidebar.

### Section Head (Platform Sign)
- **Anatomy:** a station marker (`44px` row-tier tile, Vermilion Tint ground, the section's line icon in Vermilion Text), the headline and its description beside it, an optional "see all →" link on the right, closed by the platform edge: a hairline with a `44px × 2px` Signal Vermilion segment under the marker.
- **Markup:** `<div class="section-head">` starting with `<span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="…" /></span>`; native `SignHead(title, icon, desc, link)`. Every attendee section head carries one; the icon names what the section is for (map, users, zap, calendar, help-circle…).

### Stage (the two home pages)
- **Anatomy:** `<div class="page-stage">` — a panel-tier box (`24px`, Pure Chalk, hairline, `shadow sm`) padded `20/16px` phone, `32px` tablet, `40px` desktop, holding the hub page head and the dark status board (card tier) docked under it. The Daylight aurora and a dot grid fading from the top-right corner live on the stage, so nothing runs edge to edge. Native: the event home `EventStage` and the picker stage.

### Page Head
- **Markup:** `<x-attendee.page-head>` (`resources/views/components/attendee/page-head.blade.php`), never hand-built. Props: `trail`, `title-id`, `hub`, `logo` + `logo-on-dark` (an event's own logo; a white logo gets the Midnight Hall plate via `App\Support\LogoTone`). Slots: the title (one `.page-head__mark` phrase in Vermilion Text allowed), `lead`, `actions`, `meta` (`<li class="page-head__chip">`), `status`.
- **Hub variant:** the two home pages only: Display-size title, and on desktops the lead and buttons in a right column divided by a hairline, inside the stage. Every other page head stacks and stays plain (an open header between an ink rule and a hairline).
- **Script hooks it keeps:** the class `section-head` (My Day puts its event-time note after it) and, on `/`, `landing-hero` with `landing-hero__actions` on the actions (the sticky bottom bar).

### Status Board (Departure Board)
- **Style:** Midnight Hall (`#182235` → `#0f172a`) board (`16px` radius, full `1px` `#2b384e` hairline) right under a home page's page head: on an event, tabular live clock, the next talk with a high-contrast amber (`#b45309`) `VIEW` button, and the saved count; on `/`, the featured WordCamp's spotlight. Three columns on desktops.

### Printed Camp Card Exception
- The digital Camp Card (`_camp-card.scss`) preserves its distinct printed-badge artifact identity (`Playfair Display`, `JetBrains Mono`, charcoal/dark-wine/ochre badge palette, and `4px`/`5px` badge corners) so shared QR badges read as physical conference credentials.

## Do's and Don'ts

### Do:
- **Do** define all new tokens in `resources/scss/abstracts/_variables.scss` first and verify cross-platform parity with `npm run brand`.
- **Do** use Vermilion Text (`#c22d13`) or Vermilion Text Dark (`#99210c`) for small colored links and badges on light paper grounds.
- **Do** apply `font-variant-numeric: tabular-nums` on every live clock, session time, countdown, and metric counter.
- **Do** pair every `:hover` interaction with `@include m.hover` (`:focus-visible` twin) and gate infinite animations with `@media (prefers-reduced-motion: no-preference)`.
- **Do** preserve `44 × 44px` minimum touch targets (`48dp` native) and `16px` minimum input font size.

### Don't:
- **Don't** add `backdrop-filter: blur(...)` glassmorphism or zero-offset colored neon halos to cards, headers, or nav bars.
- **Don't** place thick `border-left` accent bars on rounded containers—use full borders, semantic tints, and leading icons instead.
- **Don't** place decorative `.hero-kicker` or `.u-eyebrow` pills above headings, or use gradient text (`background-clip: text`).
- **Don't** use Signal Vermilion (`#e13b1e`) for destructive Delete buttons—always use Crimson (`#dc2626` / `#b91c1c`).
- **Don't** add Google Fonts links for self-hosted brand fonts (`Poppins`, `Baloo 2`, `JetBrains Mono`) or reintroduce V1 retired hex literals.
