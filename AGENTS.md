# CampBuddy V2 — rules for AI coding agents

Claude Code, Antigravity, Cursor or any other agent working in this repository follows these rules.
`CLAUDE.md` and `.agent/rules/campbuddy.md` point here.

CampBuddy is a free, offline-first WordCamp companion. It has three parts:
- a Laravel 12 + Blade + SCSS (Vite) website and PWA,
- an admin and organizer panel (Tailwind),
- a native Kotlin Multiplatform app in `native-app/`.

It is live at campbuddy.club, and real attendees use it at real events.

## The owner's rules

1. **Existing behaviour is frozen.** Before you change how anything works (logic, data, API, service worker, JS, navigation), ask the owner and get an explicit yes. Purely additive work and visual work the owner asked for are fine. If you are unsure, ask.
2. **Never push, merge or deploy.** The owner ships. Commit only on the current feature branch, one commit per finished and tested package.
3. **Run the tests before you say "done"**, and report failures plainly:
   - `npm run build`, `npm run brand`, `npm run test:js`
   - `php artisan test` (the full suite takes ~5 min; while iterating, run the touched test files)
   - `npm run test:browser` when offline or consent flows are touched
   - `bash native-app/build-native.sh test` when `native-app/` is touched
4. Reply to the owner in Hinglish (Roman script): short, with risk stated and how it was verified.

## The design system — read before any UI change

- **Source of truth:** `DESIGN.md`, a map. Its full text is in `.impeccable/design-full.md`.
- **Tokens:** `resources/scss/abstracts/_variables.scss`. `npm run brand` checks web, PHP and native parity.
- **Page standard:** every attendee page is page head → (stage, on the two home pages only) → sections → the one footer.
  - The page head is `<x-attendee.page-head>` (`resources/views/components/attendee/page-head.blade.php`), never a hand-built `<h1>`.
  - The two home pages (`/` and an event's home) wrap the page head and the dark status board in `<div class="page-stage">`.
  - Every `.section-head` starts with its station marker: `<span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="…" /></span>`, then the `h2`, the description and an optional link.
  - The footer is `@include('attendee.partials.footer')`, with `['staff' => true]` on a WordCamp's pages. Never add a second footer.
  - Type steps: hub title › page title › section title › card title. Sizes live only in `layout/_page.scss`.
  - Rhythm: `--page-head-gap` and `--section-gap` (`layout/_page.scss`).
- **Platform Signs surfaces** (`layout/_surfaces.scss`):
  - Four corner tiers only: panel 24, card 16, row 12, chip 4 (inputs 8, pills round).
  - Cards that lead somewhere tear off at a dashed ticket perforation.
- **Never:**
  - a kicker or eyebrow pill above a heading;
  - a thick bar down one side of a rounded box;
  - gradient text or glassmorphism;
  - new colours or fonts;
  - Google Fonts links (the brand fonts are self-hosted);
  - Signal Vermilion on a destructive button (use Crimson).
- **Exceptions:** the printed Camp Card and the social-media graphics keep their own look.

### Guardrails that enforce this (do not loosen them to make a change pass)

- `tests/js/page-standard.test.mjs` checks the source: one page head per page, the only `<h1>` and `<footer>` are the shared ones, every section head has a marker, no retired markup, the type scale lives in one place, corner, side-bar and kicker debt only shrinks.
- `tests/Feature/PageStandardTest.php` checks all 15 rendered pages: one page head and `h1`, the stage on the home pages only, platform-sign section heads, one footer with the DPDP *Analytics choice* button.
- `.githooks/pre-commit` runs the fast checks on every commit. Enable it once per clone with `git config core.hooksPath .githooks`.
- `.github/workflows/web-checks.yml` runs build, brand, JS and PHP tests on pushes and pull requests.

A **new attendee page** gets `<x-attendee.page-head>` and the shared footer, and is added to `PAGES` in `tests/js/page-standard.test.mjs` and to `tests/Feature/PageStandardTest.php`.

## The native app (`native-app/`)

The app mirrors the website's design: `SignHead` (section heads), `ticketPerforation`, `Radii` (the same four tiers), and the event and picker stages.

- **Builds:** `bash native-app/build-native.sh [test|debug|release]`. Every debug or release build bumps `version.properties` and the iOS mirror.
- **Generated files are test-checked:** after a server config change, run `php artisan campbuddy:app-config-defaults`. `NativeKotlinSyncTest` fails otherwise.
- **Source files have CRLF line endings:** normalise them in edit scripts.

## Other things

- Docs for product, spec and requirement IDs: `.claude/skills/campbuddy-docs/`. Keep them updated when something ships.
- **Local quirks:**
  - Apache on Windows sometimes answers 500 under parallel requests. Retry one URL before calling it a bug.
  - Don't rebuild Vite while PHPUnit runs.
