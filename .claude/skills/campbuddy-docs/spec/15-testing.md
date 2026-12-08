# 15. Testing

[← Back to index](../SKILL.md) · Previous: [14. Fallback plan](14-fallback-plan.md) · Next: [16. Known limitations & roadmap →](16-known-limitations.md)

## 15.1 Backend

Pest/PHPUnit, same field-mapping coverage philosophy as V1, extended to the new ingestion parsers (mock HTML fixtures, not live requests, in CI).

## 15.2 Core user journey (acceptance test)

The canonical end-to-end script — if any step feels unnatural, the feature behind it isn't finished, regardless of what its own unit tests say. Automate what Playwright can reach; walk the rest manually (notably steps 14–16, the offline/reconnect behavior).

A brand-new attendee should be able to:

1. Open CampBuddy.
2. Select their WordCamp ([3.11](03-functional-requirements/11-onboarding.md) OB2).
3. Complete or skip onboarding ([3.11](03-functional-requirements/11-onboarding.md)).
4. Understand what is currently happening ([3.1](03-functional-requirements/01-home.md) H1).
5. Browse sessions ([3.8](03-functional-requirements/08-my-day.md) MD2).
6. Save a session ([3.8](03-functional-requirements/08-my-day.md) MD3).
7. Build My Day, including seeing a bookmark-overlap warning ([3.8](03-functional-requirements/08-my-day.md) MD4).
8. Complete a Quest ([3.6](03-functional-requirements/06-quest.md)).
9. Discover what Contributor Day is ([3.9](03-functional-requirements/09-contribute.md) CD1).
10. Get a contributor-team recommendation ([3.9](03-functional-requirements/09-contribute.md) CD2).
11. Build a Camp Card ([3.10](03-functional-requirements/10-camp-card.md) CC1–CC2).
12. Display its QR code fullscreen ([3.10](03-functional-requirements/10-camp-card.md) CC3–CC4).
13. Explore sponsors and deals ([3.12](03-functional-requirements/12-sponsors-event-info.md) EI1, [3.7](03-functional-requirements/07-deals.md)).
14. Lose internet connectivity.
15. Continue using all major locally-available features while offline ([4.4](04-non-functional-requirements.md#44-offline-first)).
16. Reconnect without losing progress or being interrupted mid-screen ([4.6](04-non-functional-requirements.md#46-data-synchronization)).
17. Export or clear their information ([3.13](03-functional-requirements/13-data-controls.md)).

## 15.3 Definition of Done

CampBuddy V2 is only "production ready" when all of the following are true, not just when [13](13-prelaunch-blockers.md)'s technical blockers are closed:

- No mandatory account/signup system exists anywhere in the flow.
- Event selection works ([3.11](03-functional-requirements/11-onboarding.md) OB2).
- Home provides genuinely contextual guidance, not a static card dashboard ([3.1](03-functional-requirements/01-home.md)).
- My Day, session bookmarking, and Quest all work ([3.8](03-functional-requirements/08-my-day.md), [3.6](03-functional-requirements/06-quest.md)).
- Contribute gives a real team recommendation with plain-language explanations ([3.9](03-functional-requirements/09-contribute.md)).
- Explore (People, Sponsors, Deals, Event Info) works end to end ([3.4](03-functional-requirements/04-matching.md), [3.7](03-functional-requirements/07-deals.md), [3.12](03-functional-requirements/12-sponsors-event-info.md)).
- Camp Card and its QR generation work ([3.10](03-functional-requirements/10-camp-card.md)).
- All personal state persists locally and survives reload/restart ([3.13](03-functional-requirements/13-data-controls.md) DP4).
- Privacy boundaries are respected: attendee discovery is explicit opt-in with a working leave path ([8.3](08-security-privacy.md#83-matching-data--the-local-by-default-shared-only-by-choice-architecture), [3.4](03-functional-requirements/04-matching.md) M2/M6).
- Core features work fully offline per the [4.4](04-non-functional-requirements.md#44-offline-first) floor.
- PWA install and standalone-mode behavior work on both Android and iOS.
- The app is usable across the breakpoints in [15.4](#154-responsive-testing), with no horizontal scroll, no overlapping/clipped controls, and the Camp Card QR still scannable at every size.
- Accessibility practices from [4.1](04-non-functional-requirements.md#41-accessibility) are implemented, not deferred.
- Errors and empty states are handled per [4.3](04-non-functional-requirements.md#43-error-handling--empty-states) everywhere.
- Event data is not hard-coded in the frontend — adding another WordCamp is a matter of configuring event data ([7](07-data-model.md), [9](09-admin-panel.md)), not editing application code.
- No existing, working CampBuddy functionality has been broken in the process ([20](20-engineering-principles.md)).

## 15.4 Responsive testing

At minimum: mobile at ~360px, ~390px, and ~430px widths; tablet in both portrait and landscape; desktop (mobile stays the design priority, but desktop must still work correctly, per [4.5](04-non-functional-requirements.md#45-uiux-constraints)). Check specifically for: no horizontal scroll, no overlapping components, no clipped controls, a navigation bar that stays usable at every width, long session/speaker names wrapping gracefully rather than overflowing, and the Camp Card QR remaining scannable at every tested size.

## 15.5 JavaScript tests and the load test *(added Sept 2026)*

- **JS unit tests** — `npm run test:js` (`node --test "tests/js/*.test.mjs"`, Node 20+, no dependencies). The attendee modules run against a small fake browser (`tests/js/helpers/fake-browser.mjs`: document, window, storage, scripted `fetch`, in-memory Cache Storage) with mocked timers, so minutes of polling run instantly. Covers the polling schedule/back-off (`polling.js`, `data-freshness.js`) and the chunk-error reload guard (`preload-recovery.js`).
- **Load test** — `node tools/loadtest.mjs --url https://<site> --event <slug> --users 100 --duration 90 --i-own-this-site`. Read-only (GET only), each virtual user has its own device id, capped in-flight/req-per-second, auto-stops when the site struggles; reports p50/p90/p95/p99, errors, 429s and Cloudflare cache status per request type; exit code 1 on FAIL. Ramp 50 → 200 → 500 → 1000 → 2000 users at a quiet hour while watching the host's CPU/entry-process graph. All users share one IP, like a venue behind one wifi, so the per-address rate limit (`RATE_LIMIT_ADDRESS_READS`) shows up as 429s.
- **First live measurement (Sept 2026, shared host behind Cloudflare, before the caching changes):** 20 users (~5 req/s) — p95 0.2 s, no errors; 150 users (~20 req/s) — p50 0.2 s but p95 2.1 s and p99 10 s (a queue at the host's PHP workers), still no errors. Every response was `cf-cache-status: DYNAMIC`. Treat ~15–20 req/s as the uncached ceiling of that host; the caching and polling changes exist to keep far more users below it.

- **Browser tests** — `npm run test:browser` (`tests/browser/offline.e2e.mjs`): drives a real Chrome/Chromium/Edge over the DevTools protocol (no dependencies; set `CHROME_PATH` if it isn't found) against the real `public/sw.js` and real app modules with a fake site that can change its data, fail, or drop connections. About two minutes (the app waits 45 s between freshness checks). Six scenarios: save the rest of the event, browse it all offline, refresh in place without ever deleting, survive a failing server, browse offline again, and the stale-while-revalidate switch. The JS unit tests use Node's module mocking (`--experimental-test-module-mocks`, Node 22.3+).
- **Long match lists (Sept 2026):** `tests/js/list-window.test.mjs` covers the "first 3, then Show 10 more" logic ([3.4](03-functional-requirements/04-matching.md)); it was also checked in a real Chrome at 390 px against a throwaway SQLite copy of the app seeded with 40 discovery profiles (3 cards shown, the number on the button is exactly how many a tap opens — checked on every tap to the end of the list — no card is repeated or added, Wave / I met them / + Meet work on a card that had been hidden, and the list stays open after the re-render).
- **People status (Sept 2026):** `people-state.test.mjs` (the states, groups, chip counts), `people-status.test.mjs` (one record written the same way from every screen, nothing deleted, hide/show again restores what it was), `plan.test.mjs` (what counts in "N of M"). Checked in real Chrome at 390 px on a throwaway SQLite copy with 40 seeded profiles and a small attendee list: Explore ↔ My Day both ways for I met them / Met / Couldn't / Try again / Undo, persistence after a reload, redraw on returning to the page, and the attendee-list button following the same record (24 checks).
- **Status chips (Sept 2026):** the chip logic is in `people-state.test.mjs` (groups, counts that add up, which chips show, falling back to "All", starting chip); the page was checked in real Chrome at 390 px (27 checks): the numbers on the chips against the cards shown for every chip, Met / Couldn't moving people between chips, progress ("N of M") excluding unplanned and hidden people, hide → Hidden view → Show again giving back exactly what it was with the note, attended / missed sessions in the same chips, the chosen chip surviving a reload, and the old *Hide done* becoming "To do". (It also caught a real bug: the hidden card was picked up by the normal cards' wiring and threw.)
- **✕ Hide (Sept 2026):** real Chrome at 390 px (28 checks): a ✕ on every match; hiding never-planned and planned people (the note kept, "planned" given back by Show again, on Explore and on My Day); the Meet sheet's "Hide from plan" taking the card off at once; the confirmation for a mutual-wave match (no keeps them, yes hides); Home's "wants to meet you" count going down by one; the Hidden section surviving a reload; and the number of records never going down. `startingFilter` never starts on Hidden (`people-state.test.mjs`). Note for the next person: the fake profiles must have unique names, or "who" checks in these scripts are ambiguous.
- **Attendee list ↔ match (Sept 2026):** `DiscoveryIdentityTest` checks `roster_id` (the entry's id when picked from the list, `null` otherwise); `people-state` / `people-status` / `plan` tests cover the keys, an older `d:` record being folded in (copied, marked, never deleted) and a person listed once; real Chrome at 390 px (15 checks) with three profiles that each claimed a list entry: "+ Meet" on the list → the card follows at once, Met on the card → the list row follows and My Day has one entry, Met in My Day → the card and the row follow, hide → the row goes back to "+ Meet", and a record made by the previous version is read and folded in.
- **Wording (Sept 2026):** `tests/js/wording.test.mjs` fails if the Blade templates (the match card's Met button and label, My schedule's Met / Couldn't meet buttons) stop agreeing with `LABELS`, or if a screen goes back to spelling out an older name ("Try again", "Hide from plan", …).
- **Two open windows (Sept 2026):** `people-sync.test.mjs` (a second copy of the module plays the other window: the sender isn't told, everyone else is, unsubscribing works, messages of other kinds are ignored, no BroadcastChannel = nothing happens) and `people-status.test.mjs` (told once after a change, never for a no-op or a lookup); real Chrome at 390 px (11 checks): a Met, a Hide and a Save each send one message, and Explore, My schedule and Home's count follow a change written by "another window" with no focus change.

## 15.6 Every screen, every route, every phone width *(added 29 Sep 2026)*

- **`EveryPageAndAccessTest`** reads the routes from the router, so a new page can't be left out: every admin GET page opens (200) for an admin with real data on it (deals, leads, Free Steals, suggestions, roster, quests, managers); every admin route, any method, redirects a guest — and a signed-in event manager — to `/admin/login`; every manager page opens for the manager's own event, 404s for another event, and turns a guest and an admin away; every `/event/{event}` page opens for a live event and is a 404 for a hidden or draft one; the public pages (`/`, `/guide`, robots, sitemap, llms, manifest, both sign-in pages) open; every attendee page carries the line-icon sprite and no `× ★ ☆ ‹ › ❚ ↗` text controls.
- **`RouteCoverageTest`** fails when any route is exercised by no test (named in a test, or its address written in one; GET pages under `/admin`, `/manager`, `/event/{event}` count through the test above).
- **`AdminActionsTest`**: default deal edit (everywhere, `DataVersion` bumped, validation), removal, an event's own deal refused on the default-deal routes, roster hide/restore, discovery queued, verification e-mail resend.
- **`npm run test:ui`** (`tests/browser/ui-audit.mjs`): real Chrome at 390×844 with touch (`AUDIT_WIDTH=360` for small Androids) over all 45 attendee, admin and manager screens against a running local site; fails on a non-200, sideways scroll, an uncaught JS error or an emoji in visible text; lists small tap targets and each distinct button/input look for review; saves full-page screenshots and `report.json` to `storage/ui-audit/` (git-ignored). Admin/manager screens need `AUDIT_ADMIN` / `AUDIT_MANAGER` (`email:password`) and `AUDIT_IDS` (`{"event":…,"offer":…,"deal":…,"steal":…,"manager":…}`). 29 Sep: 45/45 clean at 390 px and at 360 px.
- **`npm run test:text`** (`tests/browser/text-audit.mjs` + `helpers/text-probe.mjs`) *(added 23 Oct 2026)*: the same screens (attendee/PWA, admin, manager, plus brand guidelines, privacy, terms, analytics, usage post, QR, reports, mobile app, legal) at **320, 360, 390, 414, 768, 1024 and 1440 px** (`AUDIT_WIDTHS`, `AUDIT_ONLY` regex). Per screen and width it reports text cut off by a clipping box (a scroller's content is not "cut"), ellipsis/line-clamp actually cutting words, multi-line text set too tight (body < 1.3, ≥ 20 px or Baloo 2 < 1.1), type under 12 px, words over words or over a picture (visible parts only), text pressed against its card edge, narrow columns (≥ 3 lines of < 11 characters), WCAG AA contrast on plain backgrounds, broken or stretched pictures, sideways overflow (an off-canvas drawer is ignored) and fonts that failed; saves full-page screenshots + `report.json` to `storage/text-audit/<width>/`. Fails on a non-200, sideways scroll, a JS error, cut-off text, words over words, a broken picture or a failed font. 23 Oct full run: 70 screens × 7 widths.
- **Safari engine check** *(23 Oct 2026, not committed — needs `playwright` + its WebKit build, ~50 MB)*: the same `TEXT_PROBE` run in Playwright WebKit 18 at iPhone SE / 15 / 15 Pro Max sizes over every attendee screen and five admin screens. It found the admin-written Privacy/Terms text with no spacing between headings and paragraphs (fixed for every browser, `.legal-custom-content` in `_legal.scss`). WebKit on Windows draws Baloo 2's variable weights lighter than iOS Safari does — a limitation of that build, not of the site.
- Found while writing these, left as is (existing code, not a security gap — admins can act on every event anyway): the admin roster hide/restore URLs don't check that the entry belongs to the event in the URL (`/admin/events/A/roster/<entry of B>/suppress` hides B's entry).

## 15.7 The Social media Studio *(8 Dec 2026)*

The older audit scripts and render harness (`tools/audit-social.mjs`, `tools/audit-reels.mjs`, `tools/social-harness/`) were taken out on 7 Dec 2026. What checks the Studio now:

- **`tests/js/studio.test.mjs`** (a pretend canvas, part of `npm run test:js`): sizes and templates; `BrandTokens.php` says the same numbers; the schedule and news picks; whole names; contrast over four palettes; people spread evenly over cards; a reel's hook within 3 s, cuts on the beat, under three minutes with 40 speakers, something new at least every 3 s in every template, two of the template's own cuts at most and no flash; −14 LUFS with held peaks; what is remembered; Stop.
- **`tests/js/studio-images.test.mjs`, `social-kit.test.mjs`**: image loading and retries, logo grounds, palettes.
- **PHP:** `SocialMediaTest` (data, captions inside each network's limits, the page and its pickers, webhook rules), `SocialPlanTest`, `StudioImageProxyTest`, `StudioMusicTest`, `SocialCacheCleanupTest`.

**By eye, after a change to the drawing** (one event with many people, one with few):

1. Posts: all templates at 1080 × 1350 and 1200 × 627, the speakers post on every card, the longest name.
2. People: someone with a long name and talk, someone without a photo.
3. Reels: each template once; pause on the first frame, a person, the date slide and the end card. Scan the QR from the screen.
4. Make one MP4, play it on a phone in Instagram's editor: nothing under the buttons or the caption.
5. Its loudness: `ffmpeg -i reel.mp4 -filter_complex ebur128=peak=true -f null -` → −14 LUFS ±1, true peak −2 dBFS or lower.

**Measured on 8 Dec 2026** (Chrome, WordCamp Delhi and Bengaluru data): an MP4 of 37 s at −14.1 LUFS and −2.0 dBFS true peak; 63 of 63 QR codes of posts and people cards read, and the end card's from the MP4 at half size; every reel template's scenes free of cut or overlapping words; no scene still for more than 3 s.
