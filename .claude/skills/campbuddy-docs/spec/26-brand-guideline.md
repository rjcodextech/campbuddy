# 26 — Brand guideline: how it is wired

The rules themselves are in [`CAMPBUDDY-BRAND-GUIDELINES.md`](../brand/CAMPBUDDY-BRAND-GUIDELINES.md)
in this skill's `brand/` folder (written 22 Oct 2026, modelled on WPSimplified's "Daylight" guideline in
`../brand/WPSIMPLIFIED-BRAND-GUIDELINES.md`, but in CampBuddy's own maroon, logo and name). This page says where each
rule lives in the code, so a change lands everywhere at once.

Owner decisions (27 Oct 2026, Daylight 2.0 update): CampBuddy Electric Fire Coral `#FF4D2D` as the primary brand voice (Radiant Amber `#EA580C` as gradient partner, Sunny Gold `#F59E0B` for stars/highlights, Tech Indigo `#2563EB` for session tracks); Baloo 2 + Poppins
everywhere; the guideline's radius scale (cards 20, buttons pills); roll out to admin, manager,
attendee site/PWA, Android, and iOS. Camp Card keeps its own badge look.

## Single source and mirrors

| Layer | File | What it holds |
| --- | --- | --- |
| Source | `resources/scss/abstracts/_variables.scss` | Colours, `$font-sans` (Poppins), `$font-display` (Baloo 2), radius scale (`$radius-chip/input/row/card/sheet/stage`; old `sm/md/lg` are aliases = 10/14/20), `$shadow-focus`, Camp Card's own `$cc-radius-*` |
| Attendee CSS vars | `resources/scss/base/_root.scss` | `--wine`, `--subtle`, `--gradient-brand`, `--font-display`, `--shadow-focus` added |
| Fonts (web) | `resources/fonts/*.woff2` + `resources/css/fonts.css` | Self-hosted @font-face, Latin / Latin Ext / Devanagari subsets; its own Vite entry, added first to every `@vite([...])` (attendee, admin, manager, guest, legal, guide, memories, welcome). Only Camp Card's Playfair + JetBrains Mono still come from Google Fonts (attendee layout). |
| Headings (web) | `base/_global.scss` (h1–h3), `base/_typography.scss` (title/number classes) | Baloo 2; list-row names stay Poppins |
| Admin / manager | `resources/css/app.css` (Tailwind 4 `@theme`) | `font-sans` Poppins, `font-display` Baloo 2 (h1–h3, `.cb-display`, stat values), radius scale overrides (md 10, lg 14, xl 20, 2xl 28, 3xl 40), `.cb-btn` pill; app tab bar uses theme colours |
| Canvas | `resources/js/brand.js` | `BRAND` hexes, `FONT_TEXT`, `FONT_DISPLAY`, `loadBrandFonts()` — used by `resources/js/studio/`, `usage-post.js` |
| Native | `native-app/.../ui/Theme.kt` | `poppinsFamily()`, `balooFamily()` (headlineSmall/titleLarge in Baloo), `Radii` (chip 6, input 10, row 14, sheet 28, pill); buttons are pills; small fixed corners use `Radii.input` |
| Native fonts | `composeResources/font/poppins_*.ttf`, `baloo2_*.ttf` | Built from the web woff2 subsets with fontTools (merged Latin + Latin Ext + Devanagari; Baloo instanced at 600/700/800). Inter removed. Licence: `native-app/FONTS-OFL.txt` |
| App theme defaults | `app/Support/MobileAppDefaults.php`, `ConfigModels.kt` → `DefaultConfigJson.kt` (`php artisan campbuddy:app-config-defaults`) | Same colours; `radius` 20 (was 5). A saved config in Admin → Mobile app keeps its own radius until changed there. |

## Effects (22 Oct 2026, owner confirmed)

After the WPSimplified site's motion and backgrounds, in CampBuddy's colours:
`resources/scss/components/_effects.scss` (attendee: hero glow + dots + wave foot, section rail with node,
wave under section titles, kicker wave, gradient buttons with lift + sheen, card hover lift, frosted top bar,
`.reveal`), `resources/js/attendee/reveal.js` (marks only sections below the fold; shows anything in view or
already passed), admin `resources/css/app.css` (`.cb-btn` sheen + lift, gradient `.cb-btn-primary`,
`.cb-event-card` lift, `.cb-hero` dots + wave), native `Components.kt` (`PrimaryButton` gradient + wine shadow,
`Card` ink shadow, `SectionTitle` + `WaveLine`, `Modifier.brandGlow` on the Home hero) and the reel progress bar
(`border()` in `studio/reels.js`). New tokens in `_variables.scss`: `$shadow-sm…xl`, `$shadow-glow-*`,
`$color-glow*`, durations/eases, `$art-wave-line`, `$art-wave-soft`, `$art-dots`, `$space-10/12/16`.

## Brand guidelines page

``/brand-guidelines` (route `brand-guidelines`, public, stateless group; `resources/views/brand/guidelines.blade.php`,
styles `components/_brand-page.scss`, data `app/Support/BrandTokens.php`): brand, logo (grounds, clear space,
don'ts), colour (share bar, swatches, live contrast ratios), typography (specimens, scale), space and shape,
motif and motion, voice, icons and buttons (hover them), social posts, reels (safe zone, beats), apps, checklist.
`npm run brand` also checks the page's hexes; `EveryPageAndAccessTest` checks it returns 200.

## Checks

- `npm run brand` (`tools/brand-check.mjs`, also the first row of `npm run check:sync`): every
  mirror equals `_variables.scss`; Theme.kt has no Inter; the native font files exist; no view loads
  Inter/Poppins/Baloo from Google Fonts; gold is never used as text in admin CSS.

## Not changed on purpose

- Camp Card (web `_camp-card*.scss`, native `CampCardFaces.kt`): keeps its sharp 4–5px corners,
  serif and mono. Only its sans text follows Poppins (it already used `$font-sans`).
- Copy: no wording was touched (visual and copy passes stay separate).
- Social posts and reels wear the **event's** colours, heading font and artwork, not CampBuddy's. Only the lockup is ours.
- The native app's own Studio keeps its older drawing (owner, 7 Dec 2026).
- The usage post (Analytics, `usage-post.js`) keeps its three templates; it only borrows the studio's helpers. What stands on white there (the talk rows, the QR) takes `pal.white`, never the template's own text colour.
- The drawn phone, map, ticket and boarding pass are pictures: their small print is not held to the smallest text size.
- The WPSimplified reel guideline's rules on the end card's QR, length, colours and typing are not followed
  ([25](25-social-design-guideline.md) §5).

## The Social media Studio (rebuilt 7–8 Dec 2026, owner confirmed)

Design rules and numbers: [25](25-social-design-guideline.md). Page and publishing: [9](09-admin-panel.md). The modules in `resources/js/studio/`:

| Module | Holds |
| --- | --- |
| `color`, `fonts`, `text`, `shapes`, `effects` | Contrast-safe colours, the site's fonts, setting and painting words, icons and QR, glow / dots / waves |
| `images`, `art` | Loading through the proxy, logo grounds, face crops, the lockup, the site's artwork |
| `blocks`, `layout` | Sizes; rows, people, logos, map, phone; the words' column and the foot |
| `posts`, `people` | The 9 + 9 templates; `planPost` splits a post into cards |
| `scenes`, `props`, `reels`, `audio`, `video` | What a reel tells, its props, its 7 templates and motion, its sound, the MP4 |
| `content`, `store` | What a post says (the schedule and news picks), what the browser remembers |
| `page`, `posts-panel`, `people-panel`, `reels-panel`, `brand-panel` | The controls. `social-kit.js` starts them |

**Adding one:** a template goes into `POST_DESIGNS`, `PEOPLE_DESIGNS` or `REEL_TEMPLATES` **and** into the buttons of
`partials/social-media.blade.php` and `BrandTokens`; a size into `SIZES` / `FORMATS`, the Blade select and `BrandTokens`.
Then draw it for an event with many people and one with few.

**Readability guardrails:** smallest text 24 px (cards), 40 / 32 px (reels); 4.5:1 measured over the real background;
names whole; nothing under Instagram's buttons. `tests/js/studio.test.mjs` fails when a constant, the contrast over four
palettes, a name or the reel's pacing breaks one.

**Wide sizes** (1600 × 900, 1200 × 627) are laid out wide: words left, body right, QR and brands at the foot. Short of room
the headline shrinks (to half), then the post takes another card; a card of words alone loses its line, then its topic
line. The QR and the brands never go. On the boarding pass the bar code goes first, then the date (the headline says it).

## Studio, fifteen posts, posting plan, reminders, reel templates (22 Oct 2026, owner confirmed)

- **Studio** (`partials/social-media.blade.php`, `resources/js/social-studio.js`): a full-screen dialog with tabs
  Posts / People cards / Reels — list left, big preview centre, edits right; `#studio-posts|people|reels` opens it.
  Per-item edits (text, own colours, artwork set or none, effects; reels: template, animation, effects,
  hook, colours, mood, photos) are kept in the browser (`localStorage` key `cb-social:<slug>:…`). Reels play a
  silent live loop that rebuilds 350 ms after an edit; "Play with music" plays once with sound.
- **Twelve posts** since Dec 2026 (`SocialKit::posts`, promotion order, each with `when`, `date`, `date_label`;
  the days are in `SocialPlan::OFFSETS`). `venue`, `schedule`, `thank-you` and others list points
  (`body: points` → drawn as features). "Download all posts (ZIP)" saves every card + `captions.txt` +
  `posting-plan.txt`.
- **Posting plan** (`App\Support\SocialPlan`): days counted back from the event's first day; an event added late
  spreads its pre-event posts evenly from the day it was added (`created_at`), so the plan never moves with
  today. `SocialPlan::calendar()` draws it as a Monday-first calendar on the Social media page.
- **Phone reminders**: each admin / manager turns on "Remind me on my phone when a post is due" for themselves
  (`users.social_reminders`, `event_managers.social_reminders`; routes `admin.social.reminders`,
  `manager.social.reminders`). `campbuddy:post-reminders` runs hourly and sends in the venue's morning (9–11),
  once per post and day (cache key `post-reminder:<event>:<key>:<date>`), through `NativePush::toOrganizers(...,
  socialReminders: true)` to the CampBuddy app signed in as an organizer. `--dry-run` lists what is due.
- **Event Details page** (`admin/events/edit.blade.php`): tabs Basics / Event info / Data & refresh / Branding
  (Alpine; kept per event in `sessionStorage`, `#basics|info|data|branding`, a form with errors opens its tab).

## Readability rules (23 Oct 2026, full visual QA)

Checked by `npm run test:text` (web, 7 widths) and emulator
screenshots (411 dp, 360 dp, 1.3× system text) — see spec/15 §15.6.

- **Smallest type**: web 12 px for any label (admin `text-[11px]` → `text-xs`), the attendee tab bar 11 px (one
  line from 320 px phones; columns follow the label, `flex: 1 1 0`); native 11 sp for tab labels and badges.
- **Two columns → one when cramped**: My Day session rows put the time above the title under 480 px (web) /
  480 dp (native); the Explore roster stacks + Meet under the name under 360 px; Home/Memories hero logo 76 px
  under 420 px; the deal form's field table becomes one block per field below `md`; tables an admin writes on
  the legal pages stack like `.legal-table` under 680 px.
- **Never cut a word**: native tab bars and Explore tiles use `FitTabsRow` (a tab keeps the width its label —
  or its longest word — needs; very large system text wraps and the bar grows); Camp Card's Share / Download
  shrink a step instead of breaking; banner kicker no longer squeezed by a second weighted spacer.
- **Dates**: one short range everywhere an event is named in a card ("21–22 Nov 2026", `SocialKit::dates`,
  native `heroDates`).