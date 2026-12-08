# CampBuddy Brand Guidelines

Read this before you design, write copy, build UI, or make a social post,
people card, reel, QR kit or store graphic for CampBuddy. Follow it to the
letter. If a request conflicts with it, follow these rules and tell the user
which rule you applied.

It is modelled on the WPSimplified guidelines ([`WPSIMPLIFIED-BRAND-GUIDELINES.md`](WPSIMPLIFIED-BRAND-GUIDELINES.md),
"Daylight"): the same rules — paper ground, ink text, **one** brand voice,
waves and dots, calm copy — in CampBuddy's own colours and logo. CampBuddy is
made by WPSimplified, but it is not dressed as WPSimplified: no WPSimplified
palette, logo or name except the small credit line.

The people-facing version, drawn with the live tokens, is the **Brand guidelines** page: `/brand-guidelines` (`resources/views/brand/guidelines.blade.php`, data in `app/Support/BrandTokens.php`).

It applies everywhere: admin panel, event-manager panel, attendee site/PWA,
Android app, iPhone app, social posts, people cards, reels, QR kit, store
listing and email.

---

## 0. Sources of truth — never duplicate, never guess

| What | Single source | Mirrors (must equal the source) |
| --- | --- | --- |
| Colours, type, space, radii, shadows, motion | `resources/scss/abstracts/_variables.scss` (→ CSS custom properties in `base/_root.scss`) | `resources/css/app.css` `@theme` (admin/manager, Tailwind 4), `native-app/.../shared/ui/Theme.kt` + server theme defaults, `resources/js/brand.js` (social posts, reels, canvas) |
| Logos | `public/media/logo-wordmark.png` (+ `-sm`), `public/media/logo.png`, `public/media/favicon.png` / `icons/*` (app icon) | Native app resources are copies of these |
| Fonts | `resources/fonts/baloo2-*.woff2`, `resources/fonts/poppins-*.woff2` + `resources/css/fonts.css` (web, bundled by Vite into `/build/`, so offline too); `composeResources/font/baloo2_*.ttf`, `poppins_*.ttf` (native) | Self-hosted. No Google Fonts, no other families (Camp Card keeps its own badge fonts, §4). |
| Icons | Line-icon sprite (`App\Support\LineIcons`, `attendee/partials/line-icons.blade.php`); admin `x-icon` | Same stroke rules in Kotlin `Icons` |

A new value goes into `_variables.scss` first, with a comment, then into every
mirror. `npm run brand` (`tools/brand-check.mjs`) fails when a mirror drifts.

## 1. Brand essence

- **Name:** CampBuddy (one word, capital C and B). Never "Camp Buddy", "Campbuddy" or "CB".
- **Line:** *Your WordCamp companion.* (The wordmark reads "WordCamp companion".)
- **What:** a free app for WordCamp attendees — schedule, My Day, people, Camp Card, quests, deals, memories — that works offline.
- **Who:** WordCamp attendees, volunteers, speakers and organisers; mostly in India, mostly on phones, many at their first ("pehla") WordCamp. Hindi, Hinglish and English.
- **Promise:** calm and useful on a busy day. Every screen answers "what do I do next?" in one glance.
- **Who it promotes:** every graphic and reel promotes three things at once — the **event**, **CampBuddy** and **WPSimplified** (who made it). The event leads; CampBuddy × WPSimplified sign every card and frame.
- **The lockup:** "CampBuddy × WPSimplified" — CampBuddy's wordmark, a thin divider, WPSimplified's mark a little smaller (`brandLockup()` in `studio/images.js`). WPSimplified is never larger than CampBuddy.

## 2. Logo

| Ground | Use | Notes |
| --- | --- | --- |
| Paper / white / light photo | `logo-wordmark.png` (header, brand bar), `logo.png` (large) | Default. |
| Ink, gradient, dark photo | Wordmark on a **paper plate** (pill, `--color-paper`) | There is no white wordmark — the wine/ochre logo never sits directly on dark. |
| App icon, favicon, avatar | `favicon.png` / `icons/*` (wine tile, cream circle) | Only square uses. |

- **Clear space:** ≈ 28% of the logo height on every side.
- **Minimum size:** wordmark 120px wide; site/app header 32px tall.
- **Plates:** centre the logo on both axes, padding = 0.35 × plate height.
- **Never:** stretch, squash, rotate, recolour, outline, add shadows/glows, retype the wordmark, put it on a busy image without a plate.
- The event's own logo may sit **next to** CampBuddy's (event pages, posts), never inside or over it.

## 3. Colour — "Daylight 2.0" (owner, 27 Oct 2026)

Warm paper ground, slate ink text, **one** coral brand voice; amber is its gradient partner and
gold its highlight. Approximate share of a screen:
paper 56% · ink 20% · coral 12% · amber 5% · gold 4% · role colours 3%.
The source of every value is `resources/scss/abstracts/_variables.scss`; `npm run brand` fails when
this table, the admin theme, the canvas tokens, the app or the server defaults say otherwise.

| Token | Hex | Use (contrast measured on paper unless noted) |
| --- | --- | --- |
| `--paper` / `paper` | `#F6F5F0` | Uncoated warm stone page ground |
| `--paper-soft` / `paper-soft` | `#EDEAE0` | Stone wash bands, selected rows, recessed wells |
| `--color-surface-card` | `#FFFFFF` | Pure chalk cards, sheets, inputs |
| `--line` / `line` | `#DDD8CA` | Warm hairline borders, dividers |
| `--ink` / `ink` | `#111827` | Carbon ink text (16.5:1) |
| `--muted` / `muted` | `#444A54` | Graphite secondary copy (8.3:1) |
| `--subtle` / `subtle` | `#5C6370` | Slate meta, captions (5.69:1) |
| `--brand-primary` / `maroon` | `#E13B1E` | Signal Vermilion: primary fills, icons, live beacon |
| `maroon-dark` | `#C22D13` | Hover / pressed vermilion |
| `--wine` / `wine` | `#D94E1F` | Burnt Ember gradient partner: `--gradient-brand` = vermilion → ember, 135° |
| `--gold` / `gold` | `#D97706` | Signal Ochre — selected chips (ink on gold 5.3:1), highlights on ink |
| `--teal` / `teal` | `#1D4ED8` | Transit Cobalt — role: sessions / schedule / "now" (6.2:1) |
| `--navy` / `navy` | `#182235` | Midnight Hall — live departure-board stage |
| `--success` / `success` | `#059669` | Emerald — done, saved, checked in |
| `--danger` / `danger` | `#DC2626` | Crimson — errors, destructive actions, urgent alerts |
| `--brand-text` | `#C22D13` | Vermilion for **small text** and chips (5.27:1 on stone, white on it 5.71:1) |
| `--brand-text-dark` | `#99210C` | Hover / pressed state of vermilion text (8.0:1 on peach) |
| `--wine-deep` / `--gradient-button` | `#B42810` | Primary buttons with white label: `#C22D13` → `#B42810` (white 5.7–6.5:1) |
| `--danger-text` | `#B91C1C` | Danger as text (required-field stars, Delete labels) |
| `--success-text` | `#047857` | Success as text ("DPDP Act 2023 Compliant", Free tags) |

**Contrast rule (30 Oct 2026 audit, 6 widths):** Daylight 2.0's coral, success and danger are bright. They stay
for borders, icons, glows and large type; **small text uses the `-text` shade and white labels sit on the deep fill** (`--gradient-button`) (same hue, deep enough
for WCAG AA 4.5:1). The app does the same by itself: `Brand.primaryText` deepens whatever primary the
server sends until it reaches 4.6:1.
The Camp Card keeps its own badge palette (`components/_camp-card.scss`, `CampCardFaces.kt`).

- Every text colour reaches **4.5:1** on its ground (3:1 for text ≥ 24px and icons). Check hover, focus, active and disabled too.
- Badges: a soft tint of the role colour (≈10%) + the role colour as text.
- Dark bands (`.u-theme-dark`, ink or the gradient): text white, `--color-primary` becomes ochre, highlights ochre.
- **Delete is never maroon.** Destructive actions use `--color-danger`, so "Delete" never looks like "Save".
- **Event colours:** an event's own colours appear only in its *content* (event logo, social posts for that event, §8) — never in CampBuddy's UI chrome. The app has one fixed palette for every event.

## 4. Typography

| Role | Family | Weight | Notes |
| --- | --- | --- | --- |
| Display, headings, numbers, stat values | **Baloo 2** | 600–800 | Never for paragraphs or form fields. Letter-spacing −2% from 32px up. |
| Body, UI, labels, buttons, tables | **Poppins** | 400–700 | Buttons 600. |
| Code, tokens, handles | system mono | — | `ui-monospace, Consolas, Menlo, monospace` |

Scale (px; fluid on the web, fixed `sp` in the app):
Display 56 (landing only) · H1 32 · H2 24 · H3 20 · H4 18 · Lead 18 · Body 16 · Small 14 · Kicker 12 (uppercase, +14% tracking) · Badge 12 (minimum size anywhere).

- Sentence case for headings. Uppercase only for kickers and badges.
- Highlight **one** phrase per headline: maroon on paper, ochre on ink.
- Lines ≤ 66 characters. Hindi uses the same families (Devanagari subsets ship).
- **Camp Card exception:** the Camp Card is a printed badge object and keeps its own serif + mono accents (`$font-serif`, `$font-mono`) inside `components/_camp-card.scss` only.

## 5. Space, shape, elevation, motion

- **Space:** 4px scale — 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96. (12 is allowed for dense app rows; no other half steps.)
- **Radius grows with the surface:** chips 6 · inputs 10 · rows/list items 14 · cards 20 · sheets/modals/players 28 · hero stages 40 · buttons, pills, avatars round.
- **Shadows:** ink-tinted (`rgba(15,23,42,…)`), two layers, `--shadow-sm … xl`. Never black, never coloured except the ochre glow on a primary orb.
- **Motif:** smooth sine waves, a dot grid (2px dots every 26px, ≈12%), a soft ochre/maroon glow. A kicker always starts with a short wave. No zig-zags or squiggles.
- **Motion:** slow and ambient (drift 9–18s), UI transitions 150–250ms. Infinite animations only behind `prefers-reduced-motion: no-preference`; reduced motion freezes everything (native: respect the system "remove animations").
- **Effects (after WPSimplified's site, `components/_effects.scss`, admin `app.css`):**
  - *Heroes:* ochre glow top right + maroon glow bottom left. On the web this aurora sits only on the two home pages' page heads (`.page-head--hub`); other page heads are plain. The dark event board keeps the WordCamp's own art.
  - *Section rail:* between Home's sections, a short wave (maroon → ochre → maroon, fading out both ways) drifting sideways, with a pulsing node in the middle.
  - *Titles:* a short wave under every section title; a kicker starts with a wave.
  - *Buttons:* primary = maroon → wine gradient pill with a warm lift shadow; on hover it lifts 2px, gains an ochre glow and a white sheen sweeps across once (0.8s); pressing settles it back. Outline buttons turn maroon on hover.
  - *Cards that open something:* lift 4px, `--shadow-lg`, maroon-tinted border on hover.
  - *Top bar:* frosted (translucent paper + 12px blur).
  - *Scroll reveal:* sections that start below the fold fade up as they scroll in (`reveal.js`); content in view on load is never hidden.
  - *Native:* gradient primary button with a wine lift, ink-tinted card shadows, the hero glow, and the short wave under section titles.

## 6. Voice & tone

Write like a friend who has been to WordCamp before.

| Principle | Say | Avoid |
| --- | --- | --- |
| Plain | "Tap a session to add it to My Day." | "Leverage our scheduling capabilities." |
| Friendly — one person, "you" | "Your first WordCamp? Start here." | "Users can access onboarding." |
| Calm | "A free app for WordCamp attendees." | "A revolutionary, game-changing experience!!!" |
| Correct | WordPress · WordCamp · CampBuddy · WooCommerce | Wordpress · Wordcamp · Campbuddy |

- Banned words: revolutionary, game-changer, seamless, unlock, elevate, supercharge.
- No emoji as headings, no exclamation-mark spam.
- Hindi/Hinglish: WordCamp is masculine ("pehla WordCamp", "WordCamp ka"). Event promos follow the event site's own tone.
- **Visual changes and copy changes are separate passes.** A copy pass never touches visuals, and vice versa.

## 7. Icons & UI

- Line icons on a 24 grid, stroke 1.75 (2.25 below 16px, 1.5 above 32px), round caps and joins, `currentColor`. No icon fonts, no emoji as icons.
- Brand marks (WhatsApp, LinkedIn, X…) only for links to that platform.
- Everything tappable is at least **44 × 44px** (48dp in the native app).
- Focus ring: a 2px solid maroon outline (offset 2px, 3:1 on paper) with a 3px maroon halo at 32% (`--shadow-focus`). Never removed. Hover always has a `:focus-visible` twin.
- **Attendee app:** top bar (logo left, pill shortcuts right), bottom tab bar with a soft pill behind the active tab, cards on paper.
- **Page standard (30 Nov 2026, owner-approved, `DESIGN.md` → Layout → Page anatomy):** every attendee web page = page head (`<x-attendee.page-head>`: breadcrumb trail, `h1`, lead, buttons, fact chips) → status board (the two home pages only) → sections (`.section-head` + content) → the one footer. Type steps: hub title (Display, `/` and an event's home only) › page title (40px desktop) › section title (28px) › card title. Rhythm: `--page-head-gap` 24/32px, `--section-gap` 40/48px (`layout/_page.scss`). Never hand-build a page header or a second footer.
- **Platform Signs (30 Nov 2026, owner-picked direction; web + native app 0.0.30):**
  - Every section head is a platform sign: a station-marker icon tile, the title and its description, closed by a hairline with a short vermilion segment. Web `.section-head__marker`; native `SignHead`.
  - The two home pages put their page head and dark board on one padded stage panel.
  - Cards that lead somewhere tear off at a dashed ticket perforation.
  - Corners use only four tiers: panel 24 · card 16 · row 12 · chip 4.
  - `AGENTS.md` lists the guardrail tests that enforce all this.
- **Admin / manager panel:** same tokens; paper ground, white cards (radius 20), pill buttons, maroon primary, danger red for deletes, Baloo 2 page titles and stat numbers, Poppins tables.

## 8. Social posts & people cards

Made in Social media → Studio (admin and event managers). The numbers: [spec/25](../spec/25-social-design-guideline.md).

- **Default:** the **Blueprint** template at 1080 × 1350. Posts: Blueprint, Daylight, Classic, Poster, Frame, Ticket, Magazine, Split, Minimal. People: Blueprint, Daylight, Classic, Polaroid, Badge, Split, Minimal, Spotlight, Arch.
- **The event leads.** Its colours, its heading font, its artwork, its logo at the top of every card.
- **The foot of every card:** what scanning gets you, the QR, and the CampBuddy × WPSimplified lockup (on a white plate where the ground is dark). Never covered, never left out.
- **Names are always whole.** Every card, reel and caption says the full name; a long one takes another line or a smaller size. No ellipsis anywhere.
- **Faces never overlap text.** No photo: initials on a brand colour.
- **Never an empty card:** a post with little to say lists its points.
- **Never write:** "Free · no sign-up · works offline" on a graphic or reel (captions may), @handles (use #hashtags), the banned words of §6, or anything that makes CampBuddy look like an official WordCamp or WordPress product.
- **Export:** PNG. HD is 2× at 300 DPI, Print 6× at 600 DPI. The ZIP holds every card, `captions.txt` and `posting-plan.txt`.

## 9. Reels & stories

- **1080 × 1920, 30 fps,** 25 to 115 s: every speaker and organizer keeps their own scene (owner, 7 Dec 2026).
- **Flow:** hook (complete on frame 0, three seconds at most) → the reel's own topic, one idea a cut → one date-and-venue slide with "Send this to your WordCamp buddy" → the QR end card with one call.
- **On screen:** the event's logo at the top centre, the CampBuddy × WPSimplified lockup at the foot, the words between them, the progress border round the frame. Everything stays off Instagram's own buttons and caption. The end card has CampBuddy at the top, WPSimplified at the foot and no event logo.
- **Templates:** Blueprint, Pulse, Daylight, Stage, Poster, Photo, Minimal. *Its own* gives neighbouring reels different ones. Animations: Rise, Slide in, Pop, Type on.
- **Calm, never still:** words enter and hold; something new happens at least every three seconds; hard cuts on the beat. No white flashes, shakes or glitches.
- **Sound:** every cut on a beat of the music, every reel with its own music, all at −14 LUFS with peaks under −2 dBTP. A reel must work with the sound off.
- **Export:** MP4, H.264 10 Mbps, AAC 48 kHz.

## 10. Promotion cadence

One post a day, in this order (`App\Support\SocialPlan`; days counted from the event's first day). Each has its reel.

| Day | Post | Day | Post |
| --- | --- | --- | --- |
| −42 | Event announcement | −17 | Sponsors |
| −35 | Venue | −14 | Volunteers |
| −31 | Organizers | −10 | Schedule |
| −28 | Tickets | −7 | Contributor Day |
| −24 | Speakers | −1 | Get CampBuddy |
| −21 | News | +1 (after the last day) | Thank you |

An event added late keeps the order; its posts are spread over the days left. On the day itself the Schedule post can show *Today's schedule* or a *Spotlight talk*. People cards go out between the posts, one person at a time.

## 11. Native apps (Android & iPhone)

- Same tokens as the web (Theme.kt defaults equal `_variables.scss`); the server theme can only send values that pass the contrast rules.
- Baloo 2 + Poppins bundled (TTF); the phone's system font is never used for UI.
- Tap targets 48dp; radius as §5 (cards 20, sheets 28, buttons pill).
- Status bar on paper: dark icons. Splash: paper ground, centred `logo.png`.
- App icon: `favicon.png` artwork (wine tile, cream circle) — maskable safe zone kept.

## 12. Before you finish — checklist

- [ ] Only CampBuddy logo files, on the right ground or a paper plate, centred.
- [ ] Every colour is a token (or equals one). Contrast passes in every state.
- [ ] Baloo 2 headings, Poppins text, sizes from the scale, one highlighted phrase.
- [ ] Spacing on the 4px scale; radius matches the surface; tap targets ≥ 44px / 48dp.
- [ ] Deletes are danger red, not maroon.
- [ ] Copy is plain, friendly, calm and spelled correctly (WordPress, WordCamp, CampBuddy).
- [ ] Posts and people cards: event logo, QR and both brands there, every name whole, text ≥ 24 px, facts checked against the event's site.
- [ ] Reels: frame 0 works as a cover, nothing under Instagram's buttons, the QR scans from a phone, watched once with sound and once without.
- [ ] `npm run brand` and the test suite pass.
