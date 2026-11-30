// Guardrail for the page standard and the Platform Signs surfaces (DESIGN.md → Layout → Page anatomy,
// Shapes, Components; owner-approved 30 Nov 2026). Source-level rules, so a page built by hand fails here
// before it ever renders. The rendered side is tests/Feature/PageStandardTest.php.
//
// The *_DEBT lists are what existed when the guardrail went in. They can only shrink: a new entry fails,
// and a fixed one fails until it is taken off the list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const walk = (dir, ext) => readdirSync(dir).flatMap((f) => {
  const p = path.join(dir, f);
  return statSync(p).isDirectory() ? walk(p, ext) : p.endsWith(ext) ? [p] : [];
});
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8');

// The attendee-facing views: everything but the admin / manager panels, auth, sponsor portal, e-mails and error pages.
const VIEWS = walk(path.join(ROOT, 'resources/views'), '.blade.php')
  .map(rel)
  .filter((f) => !/^resources\/views\/(admin|manager|auth|sponsor|emails|errors|profile|layouts\/(app|manager|guest|navigation)|components\/(admin|manager|form|table))/.test(f))
  .filter((f) => !/^resources\/views\/components\/[a-z-]+\.blade\.php$/.test(f)); // the panels' shared components
const SCSS = walk(path.join(ROOT, 'resources/scss'), '.scss').map(rel);

const PAGE_HEAD = 'resources/views/components/attendee/page-head.blade.php';
const FOOTER = 'resources/views/attendee/partials/footer.blade.php';

// Every full attendee page and the file that holds its <x-attendee.page-head>.
const PAGES = {
  'resources/views/welcome.blade.php': 'resources/views/welcome.blade.php',
  'resources/views/attendee/home.blade.php': 'resources/views/attendee/home.blade.php',
  'resources/views/attendee/my-day.blade.php': 'resources/views/attendee/my-day.blade.php',
  'resources/views/attendee/explore.blade.php': 'resources/views/attendee/explore.blade.php',
  'resources/views/attendee/quest.blade.php': 'resources/views/attendee/quest.blade.php',
  'resources/views/attendee/contribute.blade.php': 'resources/views/attendee/contribute.blade.php',
  'resources/views/attendee/camp-card.blade.php': 'resources/views/attendee/camp-card.blade.php',
  'resources/views/attendee/roster-removal.blade.php': 'resources/views/attendee/roster-removal.blade.php',
  'resources/views/attendee/about.blade.php': 'resources/views/attendee/about.blade.php',
  'resources/views/attendee/memories.blade.php': 'resources/views/attendee/memories.blade.php',
  'resources/views/attendee/guide.blade.php': 'resources/views/attendee/partials/guide-body.blade.php',
  'resources/views/attendee/guide-general.blade.php': 'resources/views/attendee/partials/guide-body.blade.php',
  'resources/views/attendee/legal/layout.blade.php': 'resources/views/attendee/legal/privacy.blade.php',
  'resources/views/brand/guidelines.blade.php': 'resources/views/brand/guidelines.blade.php',
};

const RETIRED = ['broadsheet-masthead', 'hero-creative', 'hero-breadcrumb', 'section-head--page', 'section-head__context', 'event-footer', 'landing-hero__title'];

// Corner literals off the four tiers (panel 24 · card 16 · row 12 · chip 4; inputs 8; pills) — today's list.
const TIERS = new Set(['0', '4px', '8px', '12px', '16px', '24px', '999px', '9999px', '50%', '100px']);
const RADIUS_DEBT = {
  'resources/scss/components/_about.scss 10px': 2,
  'resources/scss/components/_about.scss 14px': 3,
  'resources/scss/components/_about.scss 34px': 1,
  'resources/scss/components/_desktop-notice.scss 10px': 1,
  'resources/scss/components/_event-card.scss 18px': 1,
  'resources/scss/components/_legal.scss 10px': 2,
  'resources/scss/components/_legal.scss 20px': 1,
  'resources/scss/components/_misc.scss 6px': 1,
  'resources/scss/components/_patterns.scss 14px': 1,
  'resources/scss/components/_sponsor.scss 14px': 3,
  'resources/scss/components/_sponsor.scss 3px': 1,
  'resources/scss/components/_sponsor.scss 6px': 1,
  'resources/scss/components/_tactile-dashboard.scss 10px': 2,
  'resources/scss/components/_tactile-dashboard.scss 14px': 2,
  'resources/scss/components/_thank-you.scss 10px': 1,
  'resources/scss/components/_thank-you.scss 14px': 2,
  'resources/scss/components/_thank-you.scss 18px': 1,
  'resources/scss/layout/_wide-screens.scss 14px': 1,
};
// A thick bar down one side of a box (craft floor: never on a rounded box) — today's list.
const SIDE_BAR_DEBT = { 'resources/scss/components/_landing.scss': 1, 'resources/scss/components/_legal.scss': 1 };
// Kicker pills above headings (DESIGN.md Zero-Eyebrow Rule) — today's list.
const EYEBROW_DEBT = { 'resources/views/attendee/partials/guide-body.blade.php': 8, 'resources/views/attendee/templates/discovery.blade.php': 4 };

const shrinkOnly = (now, debt, what) => {
  const fresh = Object.entries(now).filter(([k, n]) => n > (debt[k] ?? 0)).map(([k, n]) => `${k} (${n}, allowed ${debt[k] ?? 0})`);
  assert.deepEqual(fresh, [], `new ${what} — use the standard instead`);
  const fixed = Object.entries(debt).filter(([k, n]) => (now[k] ?? 0) < n).map(([k, n]) => `${k} (${now[k] ?? 0} of ${n})`);
  assert.deepEqual(fixed, [], `fixed ${what}: lower or remove these entries in tests/js/page-standard.test.mjs`);
};

test('every full attendee page is on the list, and opens with exactly one <x-attendee.page-head>', () => {
  const full = VIEWS.filter((f) => /id="main-content"/.test(read(f)));
  const unknown = full.filter((f) => !(f in PAGES));
  assert.deepEqual(unknown, [], 'a new page: give it <x-attendee.page-head> and the shared footer, then add it to PAGES here');
  for (const [page, holder] of Object.entries(PAGES)) {
    assert.equal((read(holder).match(/<x-attendee\.page-head\b/g) ?? []).length, 1, `${page}: one page head (in ${holder})`);
  }
  assert.equal((read('resources/views/attendee/legal/terms.blade.php').match(/<x-attendee\.page-head\b/g) ?? []).length, 1, 'terms: one page head');
});

test('no hand-made page title: the only <h1> in attendee views is the page head component', () => {
  const withH1 = VIEWS.filter((f) => f !== PAGE_HEAD && /<h1\b/.test(read(f)));
  assert.deepEqual(withH1, [], 'use <x-attendee.page-head> for the page title');
});

test('no second footer: the only <footer> in attendee views is partials/footer', () => {
  const withFooter = VIEWS.filter((f) => f !== FOOTER && /<footer\b/.test(read(f)));
  assert.deepEqual(withFooter, [], "use @include('attendee.partials.footer') (['staff' => true] on a WordCamp's pages)");
});

test('every section head carries its station marker (Platform Signs)', () => {
  const missing = [];
  for (const f of VIEWS) {
    const src = read(f);
    for (const m of src.matchAll(/<div class="section-head(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/div>/g)) {
      if (!m[1].includes('section-head__marker')) missing.push(`${f}: ${m[1].replace(/\s+/g, ' ').trim().slice(0, 70)}`);
    }
  }
  assert.deepEqual(missing, [], 'start each .section-head with <span class="section-head__marker" aria-hidden="true"><x-attendee.line-icon name="…" /></span>');
});

test('retired page markup does not come back (views, styles, scripts)', () => {
  const files = [...VIEWS, ...SCSS, ...walk(path.join(ROOT, 'resources/js'), '.js').map(rel)];
  const found = [];
  for (const f of files) {
    const src = read(f);
    for (const old of RETIRED) if (src.includes(old)) found.push(`${f}: ${old}`);
  }
  assert.deepEqual(found, []);
});

test('the type scale is set in one place: page and section titles get their size only from the page standard', () => {
  const ALLOWED = new Set(['resources/scss/layout/_page.scss', 'resources/scss/layout/_section-head.scss']);
  const found = [];
  for (const f of SCSS.filter((x) => !ALLOWED.has(x))) {
    const src = read(f);
    for (const m of src.matchAll(/([^{};]*(?:page-head__title|section-head__title)[^{;]*)\{([^{}]*)\}/g)) {
      if (/(^|[\s;])font-size\s*:/.test(m[2])) found.push(`${f}: ${m[1].trim().slice(0, 60)}`);
    }
  }
  assert.deepEqual(found, [], 'size page/section titles in layout/_page.scss only (one step per level)');
});

test('corners stay on the four tiers (new off-tier radii fail; the old list only shrinks)', () => {
  const now = {};
  for (const f of SCSS.filter((x) => !/abstracts|_camp-card|_brand-page/.test(x))) {
    for (const m of read(f).matchAll(/border-radius:\s*([0-9.]+(?:px|%|rem))\s*;/g)) {
      if (!TIERS.has(m[1])) now[`${f} ${m[1]}`] = (now[`${f} ${m[1]}`] ?? 0) + 1;
    }
  }
  shrinkOnly(now, RADIUS_DEBT, 'off-tier corner radius');
});

test('no new one-sided accent bars, and no new kicker pills above headings (old lists only shrink)', () => {
  const bars = {};
  for (const f of SCSS.filter((x) => !/abstracts|_camp-card|_brand-page/.test(x))) {
    const n = (read(f).match(/border-(?:left|right|inline-start|inline-end):\s*(?:[2-9]|\d{2,})px\s+solid/g) ?? []).length;
    if (n) bars[f] = n;
  }
  shrinkOnly(bars, SIDE_BAR_DEBT, 'one-sided accent bar');

  const kickers = {};
  for (const f of VIEWS) {
    const n = (read(f).match(/\bu-eyebrow\b|\bhero-kicker\b/g) ?? []).length;
    if (n) kickers[f] = n;
  }
  shrinkOnly(kickers, EYEBROW_DEBT, 'kicker pill above a heading');
});
