# 25 — Social posts and reels: design guideline

Written 20 Oct 2026 from an analysis of 11 community Figma files the owner
collected in `E:\Sites\InHouse\campbuddy\marketing\Social` (Instagram post and
carousel kits, LinkedIn carousels, an event collection, three Instagram/Reels UI
mock-ups). The files were decoded (fig-kiwi → node tree) and 290 artboards were
measured: size, margins, type sizes, line height, colours, where the headline
sits. The numbers below are those measurements scaled to a 1080 px wide card.

Everything CampBuddy draws for social media follows this guideline:
`resources/js/social-kit.js` (event posts, people cards), `resources/js/social-reels.js`
(reels) and `resources/js/usage-post.js` (the "CampBuddy at {WordCamp}" post).

## What the templates have in common

| Measure (at 1080 px wide) | Templates (median, p25–p75) | Rule for CampBuddy |
|---|---|---|
| Feed format | 4:5 in 3 of 6 post kits, 1:1 in the rest | 1080 × 1350 default; 1080 × 1080 and 1080 × 1920 offered |
| Side margin | 80–100 px (p25 75, p75 120) | **80 px** minimum for any word, QR or logo |
| Headline size | 80–90 px (p25 64–72, p75 110–120) | 4:5: 84–104 px; 1:1: 64–84 px; 9:16: 96–120 px |
| Headline length | 3 words (p75 7), 2 lines | ≤ 3 lines; shrink before a 4th line |
| Headline line height | 1.09 (1.0–1.22) | 1.04–1.08 |
| Headline position | top edge at 21 % of the height (15–32 %) | anchored under the header, the same place on every card of a post; never floated to the middle |
| Alignment | left on 62 %, centred on 33 % | left for posts; centred only for a single big number or a name under a photo |
| Second line (sub) | 32–40 px | 32–40 px, 70–80 % strength of the text colour |
| Chrome (handle, label, page no.) | 28–36 px, labels uppercase, tracked 3–6 % | 24–30 px, uppercase kicker tracked 6 %; **nothing on a card under 24 px** |
| Text blocks per card | 3 | kicker + headline + one line above the footer, plus the body (list, faces, logos) |
| Colours per card | 2 + tints | the event's brand colours only (main, accent, text, light) and mixes of them |

## Layout rules

1. **One message per card.** A post that needs more is split over several cards
   (1/3, 2/3…), each with the same header and footer.
2. **Fixed grid.** Header row (event logo left, kicker pill right), headline
   anchored under it, body, footer block. The headline starts at the same y on
   every card of a post, so a carousel reads as one piece.
3. **Art never under words.** Decoration (the site's skyline, pattern, a shape)
   bleeds off an edge or corner and stays out of the text column; where it must
   sit behind a text area it is faint (≤ 10 %), and words are placed above the
   skyline, not on it.
4. **Pictures in their own box** (rounded 24–30 px, or full-bleed), words below,
   never on a face.
5. **Footer is the CTA**: the reason to scan (1–2 lines, 34–40 px), the event
   line (24–28 px), the QR with CampBuddy's mark. About 20–24 % of the height.
6. **Carousel cue**: the first card of a post with more than one card says
   "Swipe" next to its page count.
7. **Contrast**: text on light ≥ 7:1, light on main ≥ 4.5:1 (already enforced by `readable()`).

## Reels (1080 × 1920)

Measured from the three Reels/Instagram UI mock-ups (`Instagram Reels (Mockup +
Prototype)`, `Instagram UI Mockup 2.0`, `Instgram_Profile_Story_Reel_UI Design`):

- **Safe zone**: Instagram's own UI covers the top ~12 % (status bar, "Reels",
  camera), the bottom ~20 % (name, caption, audio, nav) and a right rail of
  ~14 % width (like, comment, share, from 50 % to 92 % height). Keep every word,
  QR and logo inside **x 64–900, y 250–1470** (22 Oct 2026: the combined
  Instagram Reels + YouTube Shorts zone of the brand guideline §9; was
  x 80–920, y 220–1500). Backgrounds, art and particles may fill the whole frame.
- **Grid crop**: the profile grid shows the middle 3:4 (y 240–1680); the intro
  puts the event's name inside it.
- **First frame is not empty**: frame 0 already shows the logo and the event's
  name (it is the default cover and what people see while it loads).
- **Type**: titles 96–124 px, lines 44–56 px, nothing under 34 px.
- **Pacing**: scenes on whole beats, 2–4 s each; text on screen at least
  1 s + 0.3 s per word.
- **End card**: the QR (≥ 480 px), "Scan, or open campbuddy.club" and the
  WPSimplified credit, all inside the safe zone.

## Artwork from the WordCamp site

The designs lean on the site's own artwork (skyline, pattern, illustration,
photo of the place), read by `App\Services\SiteThemeScraper` / `App\Support\SiteTheme`
on the first visit and on **Read the site again** (never on a schedule). Since
20 Oct 2026 a reading also:

- reads the site's own stylesheet — WordCamp's Remote CSS or the custom CSS
  (`stylesheets()`, same host only, ≤ 1 MB) — for colours, fonts and background art;
- takes each `<img>`'s real size from its srcset (widest copy) or width/height;
- searches the media library for `skyline`, `pattern`, `illustration`, `motif`
  (art uploaded before the newest 200 pictures);
- opens the first 64 KB of up to 8 pieces (`probe()`, one parallel pool) for
  their real size and whether they are cut-outs: a transparent piece ranks
  higher and is never a photo; a solid PNG with no art words ranks lower;
- knows regional crafts (rangoli, kolam, alpana, paisley, ajrak, ikat,
  block print, kalamkari, phulkari, arabesque → pattern; Madhubani, Warli,
  frieze, monument → illustration);
- skips website banners and exported PDF pages, ranks background-remover
  previews (`…-removebg-preview`) and last edition's files lower, and counts a
  preview and its full file (`_` or `-`) as one piece.

Extra requests per reading: 1 stylesheet + 4 searches + up to 8 probes.
See [09-admin-panel.md](09-admin-panel.md) → Social media for the admin side.

## Daylight (21 Oct 2026, owner confirmed twice) — the default design until 1 Dec 2026 (now Blueprint)

From the owner's thumbnail guideline (only its rules; no WPSimplified name, logo or palette).
`Daylight` is the first and default post and people-card design in `resources/js/social-kit.js`
(`drawDaylightPost`, `drawDaylightPerson`); the older designs stay selectable.

- **Base**: Paper (off-white to white) for type-led posts; Ink (the main colour almost black)
  for people and the place's photo; Gradient (main to deep, 135°) for save-the-date and the
  countdown when white reads on the main colour. Colours are the event's own; every text colour
  is checked to 4.5:1 against its ground (`readableOn`).
- **Texture and light**: a dot grid (2 px dots every 26 px, 12 %) on the right half (all of it on
  dark), a soft glow top-right and bottom-left, four thin waves above the foot fading upward.
- **Words**: kicker UPPERCASE, tracked 0.16em, in the accent, after a small wave mark; headline in
  the site's heading font, 800, line height 1.04, ≤ 3 lines; 1–3 words highlighted (`*marked*` in
  the headline field, else the last word) in the main-to-deep gradient on Paper, the light accent
  on dark; subtitle muted.
- **People**: circles with a ring (white, or the light accent on dark), a soft shadow; one person =
  one hero portrait; two or three = cards tilted ±3°; four to eight = an even grid; the full name
  under each on one line (shrunk, never split, never cut) and the role muted. No photo = a gradient
  circle with initials. People per card: 3 square, 6 portrait, 8 story.
- **Place photo** (save the date, meet, thank you): full-bleed under a strong colour veil and a
  6 px blur; the words sit on it.
- **Foot, the same on every card**: a rounded card (34 px) with the reason to scan (≤ 2 lines),
  "Free · no sign-up · works offline", the event · dates, and the QR; below it the brand bar —
  two pills of one height on one baseline, CampBuddy's wordmark left, a globe and
  `campbuddy.club` right (light version on every base), nothing else in that strip.
- **No "…" anywhere** (all designs): `fitText` shrinks (to 60 % of its minimum) and then wraps;
  `ellipsize` now shrinks the font instead of cutting. People-card names are fitted on one line in
  every design.
- **Reels** (`social-reels.js`) with the Daylight design picked: every frame stands on the Daylight
  ground (paper to white, two drifting glows placed by the reel's look so reels still differ, the dot
  grid, four waves rolling at the foot); the intro's event name ends on a highlighted word; the end
  card washes in the 135° gradient and ends on the brand bar (CampBuddy · campbuddy.club pills)
  above the WPSimplified credit. Another design picked keeps the earlier reel look.
- **Native app** (`OrganizerSocialDaylight.kt`, 21 Oct 2026): the Social media tab draws Daylight too, as its
  default for posts and people cards (same bases, dot grid, glows, waves, wave-mark kicker, highlighted
  headline, ringed portraits with whole names via auto-size text, QR card and brand bar); Daylight people
  posts hold 3 / 6 / 8 faces like the website.

## Brand fonts (22 Oct 2026)

Posts, people cards, reels and the usage post follow [spec/26](26-brand-guideline.md): every
line in Poppins, headlines/names/big numbers in Baloo 2 800 (`resources/js/brand.js` →
`FONT_TEXT`, `FONT_DISPLAY`, `loadBrandFonts()` before the first draw), unless "Use the site's
fonts" is ticked and the WordCamp site's heading font loaded. The native Daylight posts
(`OrganizerSocialDaylight.kt` `ts()`) use the same pair. The reel "Ready in a minute" scene
shrinks its step height so the steps and the pill stay inside the new safe box.

## Daylight reels, rebuilt on the brand's reel template (22 Oct 2026)

With the Daylight design picked, `prepare()` builds the reel from `v2Scenes()` (social-reels.js) instead of the
earlier intro / post-card / features / steps / end scenes: a **hook** (2 s, ink ground with glow, dots and waves,
the post's headline or "Meet the *organizers*", no logo), the reel's **topic** (post body → countdown number,
numbered rows, faces or logos; people reels one person per scene, or four at a time for big groups; a words-only
post skips straight on), then the event's **facts** — when & where, the schedule (sessions over days), three talks
worth saving, four speakers, six sponsor logos, Contributor Day tables, the team counts — leaving out what the topic
showed, then **one** CampBuddy end card (logo plate, "Plan X in CampBuddy", QR, campbuddy.club, WPSimplified credit).
Every scene but the hook and end card carries the progress bar and the "N OF M · Step" pill. Scenes last whole beats
(hook 4, fact 5, end 8; facts stretch a beat at a time to reach 30 s); lines come in on half beats, the highlighted
word and the big numbers pulse on the beat. Each reel gets its own mood (bright / drive / warm by its place in the
list; thank-you stays soft) on top of its own key, tempo, progression, arpeggio, lead and groove (`lookFor`). Old
particles, transitions and post-card tilts are no longer drawn on Daylight; the other designs keep the earlier reels.

## Blueprint (1 Dec 2026, owner confirmed twice) — the default design of posts, people cards and reels

The look of WPSimplified Studio's CampBuddy reels and covers (`E:\Sites\InHouse\wpsimplified\Studio\CampBuddy`:
`Covers/`, `Videos/final/`, `blueprint/`), drawn by `resources/js/social-blueprint.js` (posts, people cards) and the
`blueprint` reel template in `social-reels.js`; line icons in `resources/js/social-icons.js` (Lucide outlines,
`iconFor()` picks one from a row's words). First in both design lists and the reels' default (`v2TemplateOf`: the
studio's pick, else `blueprint`; `rotate: true` still rotates the brand's five). The other designs stay a click away.

- **Ground:** near-white to a hint of the event's paper, two glows in its main and accent colours, a 36 px blueprint
  grid (every fifth line in the main colour), a few tinted cells down the two edges only (seeded by the event, per reel
  by its place), two light streaks across the lower corners. In a reel the glows drift and the grid slides upward.
- **Top:** the event's logo on a white plate with a two-colour edge (a square mark gets the event's name beside it),
  centred; under it the post's kicker in a pill (UPPERCASE, tracked, the main colour on white; "· 1/3" on a carousel;
  a shorter form when it would go under 24 px).
- **Words:** one centred headline (Baloo 2 or the site's heading font), marked words in the main colour, a hand-drawn
  two-colour underline under its last line; the line under it in Poppins 600. The headline steps down (to 64 %) and
  then the line gives way before a card's rows would be split.
- **Info card:** white, two-colour edge, a gradient bar with its title (`content.card`, else by post: "On stage",
  "Getting there"…), then rows on their colour's tint — a circle with a line icon, or a chip with a talk's time — the
  title (two lines) and a meta line (up to four, never under 24 px). Faces (3 a row, whole names on up to four lines),
  logo tiles (3 a row) or the countdown's big number take the card's body instead. Rows per card: 4 (portrait),
  3 (square), 5–6 (story), 2 (landscape); a longer list is split evenly (1/2, 2/2).
- **Foot:** the QR card (why scan, the event on one line or two, the QR), CampBuddy × WPSimplified on a white pill,
  then "event-site · campbuddy.club" (only campbuddy.club when the site's address doesn't fit). Landscape: the same,
  stood up in the side panel.
- **People card:** the round photo in the two-colour ring, the whole name on one line (first name highlighted), a card
  titled with their roles: their talk with its day, time and room from the schedule, their Contributor Day table,
  "Ask me about…", then the event's dates and place.
- **Reels:** every scene on the Blueprint ground; the logo plate and the end card's plates get the two-colour edge; the
  step pill becomes the centred pill "KICKER · 2/7"; headlines centred with the underline drawn in; rows are white with
  their colour's edge and a numbered circle (a time on a chip), at most 230 px tall and set a little above the middle.
- **Checked:** `tools/audit-social.mjs --harness` (Blueprint is now in its default list): 24 findings, all on the
  stress samples' longest names at 1200 × 627, against ~1,470 for Daylight in the same run; `tools/audit-reels.mjs`:
  no safe-box, overlap or contrast issue; tests `tests/js/social-blueprint.test.mjs`, `social-reels.test.mjs`.

## The posts and reels say the event's own facts (1 Dec 2026, owner confirmed twice)

`App\Support\SocialFacts::for($event)` reads what the event's own data says: each day of the schedule (Contributor
Day when most of its sessions name it in their title, track or category; else talks), its first session's time and
its session count; talks (`session_type` session), workshops ("workshop"/"hands-on"), tracks; speakers, sponsors,
organizers, volunteers and attendees (the list, said as "210+"); the venue's name and the first way there
(`info.nearest_transit` before " / "); the Contributor Day place; the cheapest ticket in `info.registration_info`
("Tickets from ₹949"); the tagline. A fact it doesn't have is left out, never guessed.

`SocialKit::posts()` uses them: Save the date (pill "12–13 Dec 2026 · Delhi", the tagline as the line, rows Day 1 ·
Contributor Day / Day 2 · Talks with dates, session counts and first times, the venue with its metro), Venue (address
line; venue + transit, doors open, the ticket), Schedule ("*19 sessions* to pick from", tracks · speakers · workshops),
Speakers ("*11 speakers* at …", sessions · tracks · talk day), Sponsors (count, "Visit their booths on Sun 13 Dec"),
Contributor Day ("*8 tables* to give back", its day, time and place; the tables named in the caption), Meet ("Meet
*210+ WordPress people*", organizers · volunteers · speakers), First-timer (doors open, Contributor Day needs no coding,
people to meet), Countdown (the headline says what it counts to, never the number — the card shows it), Thank you
(sessions · speakers · volunteers). Each point post carries `rows` ({icon, title, meta}; `points` stays their titles
for the other designs and the native app) and `card` (its info card's title). Captions add the days and the venue
in a sentence (`extra`). CampBuddy speaks only in the call to action and the caption's closing lines.

Reels follow: a point reel's cut takes the row's words and its line ("2 · Talks · Sun 13 Dec · 12 sessions"); the
Contributor Day reel gives each table its own cut ("The *Polyglots* table", its room, the site's note, who leads it).
Tests: `SocialMediaTest::test_posts_say_the_events_own_facts`, `tests/js/social-kit.test.mjs` (rows and card
reach the drawing). The studio harness's fixtures (`tools/social-harness/fixtures.js`) give Save the date and Venue
their day and venue rows too.

## QR codes that scan off a phone screen (1 Dec 2026, owner confirmed twice)

The owner reported the Studio's QR codes did not scan. Measured with a decoder (jsQR, the PNG at full size and
shrunk to a phone screen's width): Blueprint's 110 px code failed even at full size, Daylight's 158 px one failed
at phone size; the full tagged link needs ~45 modules. Now:
- **Short link:** every card's QR opens `/q/{event id}/{post or role}` (`ShortLinkController`, route `event.short`,
  `[a-z0-9-]{1,48}`), which redirects (302) to the event with the same `utm_source=campbuddy&utm_medium=social&
  utm_campaign={slug}&utm_content={tag}` — Analytics sees the same tags; ~29 modules. `SocialKit::data()['event']['qrShort']`;
  `cardQr(kit, tag)` in social-kit.js (posts, people cards, all designs, reels' end card). `event.qr` (long) stays
  for the native app and the captions. The printed QR kit (badges, standees) is unchanged.
- **Pixel-sharp modules:** `drawQr` draws every module as a whole number of pixels at the scale being drawn,
  centred with a two-module quiet zone.
- **Size:** Blueprint's foot is one card (why scan, the event and CampBuddy × WPSimplified on the left, the QR on the
  right, 204–270 px); Daylight's QR card is taller (QR ≥ 190 px); the other designs' block is taller and their QR up
  to 210 px (270 on a story). Checked on WordCamp Delhi 2026: every design, every size, every card scans at full
  size and at 400 px wide. Tests: `ShortLinkTest`, `social-kit.test.mjs` (`cardQr`), `social-blueprint.test.mjs`.

## Logo grounds (1 Dec 2026, owner confirmed twice)

A white-background sponsor logo used to count as "light" (most of its pixels are white) and got a dark tile: a white
box on navy. `logoLook(img)` (social-kit.js) now looks at the logo's outer ring: mostly opaque and one colour → the
tile takes **that colour** (the logo and its tile read as one piece) and the margins that are only that colour are
trimmed (`trimmedFrom`), so the logo fills its tile; a cut-out whose visible pixels are light (a white wordmark) →
the dark colour; any other cut-out → near-white (Blueprint's sponsor tiles: white, a hairline and a soft shadow, no
colour tint); a busy opaque edge (a photo) → as it is. `logoGround(look, dark, light)` gives the tile colour. Used by
`logoTile` (every design's event logo, people cards), the sponsors grid of every post design, Blueprint's logo plate
(the plate takes the logo's ground; the event's name beside a mark is set to read on it) and sponsor tiles, and the
reels' event logo and sponsor tiles (a white logo no longer vanishes on a white reel tile).

## Captions: promotion first, the facts a line each (1 Dec 2026, owner confirmed twice)

`SocialCaptions::make()` (and `makeCaptions()` in social-captions.js, kept alike by `tests/Fixtures/social-captions.json`)
take two more parts: **facts** — the event's facts, one a line under the hook, each led by its emoji (the only emoji a
caption has): `📅 Sat 12 Dec: Contributor Day · Sun 13 Dec: 12 sessions`, `📍 {venue} · {nearest transit}`,
`🎟️ Tickets from ₹949: {the event's tickets page}`, `🎤 19 sessions · 11 speakers · 2 tracks`, `👋 210+ people going`,
`🛠️ Contributor Day: Sat 12 Dec, from 8:00 AM · 8 team tables` (`SocialKit::captionFacts()`, from `SocialFacts`, which
now also reads the tickets page from `info.important_links`); X keeps as many as fit after its hashtags. **topics** — a
post's own hashtag (`#ContributorDay`, `#WordPressCommunity`, `#FirstWordCamp`, `#LearnWordPress`, `#OpenSource`)
after the event's; the five-tag cap keeps the event's, #CampBuddy and #WPSimplified first, so #WordPress gives way.
Each post picks its facts (`$factsFor` in `SocialKit::posts()`); hooks no longer repeat the venue the 📍 line gives.
Captions end with the short link (`SocialKit::shortLink()`, /q/{id}/{post}); First WordCamp? keeps the guide's link.
People: a speaker's first line is their talk with its day, time and room (no second "Talk:" line), then when, where
and the ticket. The browser's captions (a day's talks, a spotlight, a reel's group) take `kit.captionFacts` the same way.

## Promoting the event (1 Dec 2026, owner confirmed twice)

- **Ticket value post** (`tickets`, "What *₹949* gets you"): only when the event's registration info names a price;
  rows = the days (Contributor Day + Talks), the talks (sessions in tracks, speakers), the people to meet, the sponsor
  booths; line = the event's tickets page; caption leads with the ticket line. Posting plan: 30 days before
  (`SocialPlan::OFFSETS`), "Announce" colour. Its reel ends "Get your ticket, then plan in CampBuddy".
- **Talks only on talk days:** `SocialFacts` counts sessions, tracks and workshops on the days that aren't Contributor
  Day (Delhi 2026: 12 sessions, not the 19 that counted Contributor Day's agenda).
- **QR card calls about the event** (`CTA` in social-kit.js): "Scan: schedule, venue and tickets" (save the date,
  countdown, tickets), "Scan for the full schedule", "Scan to find your table"…
- **People cards** promote the event: a speaker's ticket row after their talk, anyone else's dates and venue, then the
  ticket (`personRows`, `kit.promo`); the photo gives way a little sooner so two rows show.
- **Reels:** number-led hooks from `SocialKit::data()['promo']` (`PROMO_HOOKS`: "*2 days*. *12 sessions*. Delhi.",
  "*11 speakers* on stage", "*8 tables* to give back", "*210+ people* to meet", "What *₹949* gets you") — only with
  real numbers, and the count scene stays out when the hook said it; the date slide adds "Tickets from ₹949";
  Blueprint's end card has no wipe or pop-in (its CampBuddy plate stands from the first frame); a logo-less sponsor's
  name counts in the scene's reading time. The harness fixtures carry `promo` too. Audit: 63 reels clean.
