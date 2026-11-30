# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** WordCamp attendees (many attending their first or "pehla" WordCamp, predominantly in India, using mobile phones one-handed in crowded, noisy conference corridors; Hindi, Hinglish, and English speakers).
- **Secondary users:** WordCamp speakers, volunteers, Contributor Day table leads, and event organizers/managers (who operate the separate Tailwind admin/manager panel and native KMP mobile app).

## Product Purpose

CampBuddy is a free, local-first, offline-first digital companion for WordCamp conferences. It turns a multi-track schedule, a venue full of strangers, Contributor Day tables, and sponsor booths into calm, 2-second guidance on what to do next—without requiring sign-up or reliable venue Wi-Fi.

Success means an attendee walking between halls can glance at their phone and immediately see what is happening now, what is next in their plan, any live hall delays, and who they want to meet, while exchanging digital Camp Cards peer-to-peer via offline QR codes.

## Positioning

- **2-second corridor glanceability:** Surfaces the current event phase, active sessions, next-up countdown, and hall name immediately on launch.
- **Zero-server P2P networking & data sovereignty:** Camp Cards render vCard 3.0 / profile QR codes offline and store attendee notes/plans locally in IndexedDB and Service Worker CacheStorage (DPDP Act 2023 / GDPR compliant, no central harvesting of scanned contacts).
- **Real WordCamp.org ingestion & live delay cascades:** Syncs official WordCamp schedules, speakers, sponsors, and media proxies, and propagates organizer room-delay broadcasts across all clients.
- **First-timer & Contributor Day onboarding:** Built-in first-timer guide, Contributor Day team directory, and interactive quests that demystify WordCamp rituals.

## Operating Context

- **Physical environment:** Crowded, noisy conference hallways, registration queues, sponsor halls, and outdoor campus lawns with congested cellular networks and intermittent Wi-Fi.
- **Device posture:** Phone-first, one-handed vertical scrolling with sticky top bar and fixed bottom navigation on mobile (`< 640px`), adaptive left navigation rail on tablet (`640px–1023px`), and desktop sidebar + wide reading/studio layouts (`>= 1024px`).
- **Voice:** Plain, friendly, calm—like a friend who has been to a dozen WordCamps before. Correct casing (`WordPress`, `WordCamp`, `CampBuddy`, `WooCommerce`). No hype or banned buzzwords (`revolutionary`, `game-changer`, `seamless`, `unlock`, `elevate`, `supercharge`).

## Capabilities and Constraints

- **Stack:** Laravel 12 + Blade SSR + hand-written BEM/SCSS (`resources/scss/main.scss`) + vanilla ES modules (`resources/js/attendee/app.js`) for the Attendee Web & PWA, strictly isolated from the Admin/Manager Tailwind 4 + Alpine stack (`resources/css/app.css`).
- **Cross-platform token parity (`npm run brand`):** `resources/scss/abstracts/_variables.scss` is the single source of truth checked by `tools/brand-check.mjs` against `resources/css/app.css` (`@theme`), `resources/js/brand.js`, `app/Support/BrandTokens.php`, `app/Support/MobileAppDefaults.php`, `native-app/shared/.../ConfigModels.kt` & `Components.kt`, and `.claude/skills/campbuddy-docs/brand/CAMPBUDDY-BRAND-GUIDELINES.md`.
- **Self-hosted typography constraint:** Brand fonts (`Poppins`, `Baloo 2`, `JetBrains Mono`) are self-hosted via `resources/css/fonts.css` for offline PWA execution; Google Fonts links for brand fonts fail `npm run brand`.
- **Zero backend schema changes:** Visual and structural redesigns must preserve existing Laravel routes, Blade partial/JS DOM IDs and `data-*` hooks, offline IndexedDB/SW contracts, and the 7-layout Camp Card studio (`ticket`, `classic`, `minimal`, `bold`, `split`, `badge`, `pass`).
- **Retired palette guard:** `tools/brand-check.mjs` blocks V1 retired hex literals (`#c33a19`, `#721313`, `#e39d1c`, `#231f20`, `#fffaf4`, `#eadfd6`, `#6b625e`) outside `_camp-card(-form)?.scss`.

## Brand Commitments

- **Name & lockup:** `CampBuddy` (one word, capital C and B); tagline *Your WordCamp companion*; lockup `CampBuddy × WPSimplified` (WPSimplified mark always smaller than CampBuddy).
- **Logo assets:** `public/media/logo-wordmark.png`, `public/media/logo-wordmark-sm.png`, `public/media/logo.png`, `public/media/favicon.png` (never stretched, recolored, or placed directly on dark/busy backgrounds without a light plate).
- **Event-agnostic app chrome:** An individual WordCamp's colors belong only to its event logo/content and social cards—never to CampBuddy's app chrome.
- **Unified line icons:** 24×24 viewBox, 1.8px round-cap/round-join stroke (`App\Support\LineIcons`, `<x-attendee.line-icon />`, `lineIcon()`). No emoji as UI icons.
- **Camp Card printed-badge exception:** The Camp Card object (`_camp-card.scss`) retains its dedicated printed-badge typography (`Playfair Display`, `JetBrains Mono`) and sharp badge geometry (`4px` / `5px` corners).

## Evidence on Hand

- Live Blade views and partials (`resources/views/welcome.blade.php`, `resources/views/attendee/**`, `resources/views/layouts/attendee.blade.php`).
- SCSS architecture (`resources/scss/**`) and admin theme (`resources/css/app.css`, `admin-components.css`).
- Token parity checker (`npm run brand` / `tools/brand-check.mjs`), JS unit tests (`npm run test:js`), and browser UI/text audit scripts (`tests/browser/ui-audit.mjs`, `text-audit.mjs`).
- Real WordCamp ingested catalogs, speaker/sponsor/session fixtures, and SVG/PNG brand assets under `public/media/`.

## Product Principles

1. **Answer "what do I do next?" in one glance:** Every screen prioritizes immediate corridor utility—current status, next session, clear action—over decorative clutter.
2. **Work without the network:** Schedules, My Day plans, Camp Cards, and brand fonts must remain fast and reliable under zero connectivity.
3. **Earn trust through local-first privacy:** Personal notes, bookmarked talks, and scanned badges stay on-device unless explicitly opted in.
4. **Physical ergonomics over visual novelty:** Minimum 44×44px tap targets, reachable bottom/rail navigation, and high-contrast daylight readability come before ornament.
5. **One synchronized token spine:** Every visual decision propagates cleanly from `_variables.scss` across Web, Admin, Social Canvas, and Native KMP via `npm run brand`.

## Accessibility & Inclusion

- **Contrast:** WCAG AA minimum 4.5:1 for body and small text (`--brand-text` / `--danger-text` / `--success-text` deepened shades), 3:1 for large display type (≥24px) and UI components.
- **Touch & input:** 44×44px minimum touch targets on web (48dp native); 16px minimum input font size to prevent iOS Safari focus zoom; `:focus-visible` ring on all interactive controls.
- **Motion & scripts:** Infinite or decorative motion gated behind `@media (prefers-reduced-motion: no-preference)`; Devanagari and Latin Extended font subsets bundled alongside Latin.
