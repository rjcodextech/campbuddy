// node --test tests/js  — the Social media page's helpers (social-kit.js) and its ZIP writer (zip-store.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32, zipStore } from '../../resources/js/zip-store.js';

globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
const { cardQr, contrastRatio, daysToGo, personCta, photonUrl, eventLook, mix, paletteFromSite, readable, paginate, paletteFromPixels, personHeadline, postContent, qrLink, reelTools, remoteSources, roleColor, sessionsOfDay, shareLinks, slugify, spotlightCaption, spotlightCaptions, textOn, todayCaption, todayCaptions, unphoton } = await import('../../resources/js/social-kit.js');

test('crc32 matches the standard check value', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('a stored ZIP has each file, its name and an end record pointing at the directory', () => {
  const files = [{ name: 'a.txt', data: new TextEncoder().encode('hello') }, { name: 'café.png', data: new Uint8Array([1, 2, 3]) }];
  const zip = zipStore(files);
  const view = new DataView(zip.buffer);
  assert.equal(view.getUint32(0, true), 0x04034b50, 'starts with a local header');
  const end = zip.length - 22;
  assert.equal(view.getUint32(end, true), 0x06054b50);
  assert.equal(view.getUint16(end + 10, true), 2, 'two entries');
  const dirOffset = view.getUint32(end + 16, true);
  assert.equal(view.getUint32(dirOffset, true), 0x02014b50, 'directory where the end record says');
  assert.ok(new TextDecoder().decode(zip).includes('hello'));
});

test('the palette comes from the logo: all four colours', () => {
  const px = [];
  const push = (rgb, n) => { for (let i = 0; i < n; i++) px.push(...rgb, 255); };
  push([255, 255, 255], 500); // white background: ignored
  push([230, 80, 40], 300); // orange-red: main
  push([20, 50, 140], 120); // blue: accent
  push([128, 128, 128], 200); // grey: ignored
  const palette = paletteFromPixels(new Uint8ClampedArray(px));
  assert.deepEqual(Object.keys(palette).sort(), ['ink', 'paper', 'primary', 'secondary']);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(palette.primary.slice(i, i + 2), 16));
  assert.ok(r > g && r > b, 'the main colour is the red');
  assert.equal(textOn(palette.primary, palette.ink, palette.paper), palette.paper, 'the light colour reads on it');
  assert.equal(textOn(palette.paper, palette.ink, palette.paper), palette.ink, 'the text colour reads on the light one');
  const [br, , bb] = [1, 3, 5].map((i) => parseInt(palette.secondary.slice(i, i + 2), 16));
  assert.ok(bb > br, 'the blue is the accent');
  assert.equal(paletteFromPixels(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255])), null, 'no real colour: keep the defaults');
});

test('text colour, names, share links', () => {
  assert.equal(textOn('#fff8ee'), '#0f172a', 'dark text is the brand ink (Daylight 2.0)');
  assert.equal(textOn('#0c2343'), '#ffffff');
  assert.equal(textOn('#0c2343', '#231f20', '#fff8ee'), '#fff8ee', 'light text is the brand light colour, not white');
  assert.equal(slugify('Aachal Pardeshi'), 'aachal-pardeshi');
  assert.equal(slugify('José Ñandú'), 'jose-nandu');
  const links = Object.fromEntries(shareLinks('x'.repeat(400), 'https://rajasthan.wordcamp.org/2026'));
  assert.ok(links.LinkedIn.includes(encodeURIComponent('https://rajasthan.wordcamp.org/2026')));
  assert.ok(decodeURIComponent(links.X.split('text=')[1]).length <= 270, 'X text fits');
  const own = Object.fromEntries(shareLinks({ instagram: 'I', linkedin: 'L https://x.test', x: 'X words' }, 'https://rajasthan.wordcamp.org/2026'));
  assert.equal(decodeURIComponent(own.X.split('text=')[1]), 'X words', 'X gets its own caption');
  assert.equal(decodeURIComponent(own.WhatsApp.split('text=')[1]), 'L https://x.test', 'WhatsApp the LinkedIn one, with its link');
});

test('the countdown counts the days at the venue when the card is drawn', () => {
  const kit = { event: { starts: '2026-12-12', timezone: 'Asia/Kolkata' } };
  assert.equal(daysToGo(kit, new Date('2026-10-10T06:00:00Z')), 63);
  assert.equal(daysToGo(kit, new Date('2026-10-10T19:00:00Z')), 62, 'after midnight in Delhi it is the next day there');
  assert.equal(daysToGo(kit, new Date('2026-12-12T06:00:00Z')), null, 'the day itself: no countdown');
  assert.equal(daysToGo({ event: {} }), null);
});

test('a WordCamp picture the server could not copy comes from WordPress.com’s CDN instead (never an SVG, never another host)', () => {
  assert.equal(photonUrl('https://delhi.wordcamp.org/2026/files/2026/10/nexgi.webp'), 'https://i0.wp.com/delhi.wordcamp.org/2026/files/2026/10/nexgi.webp');
  assert.equal(photonUrl('https://i0.wp.com/canada.wordcamp.org/2026/files/a.png?fit=768%2C210&ssl=1'), 'https://i0.wp.com/canada.wordcamp.org/2026/files/a.png?fit=768%2C210&ssl=1');
  assert.equal(photonUrl('https://example.wordpress.com/files/logo.png'), 'https://i0.wp.com/example.wordpress.com/files/logo.png');
  assert.equal(photonUrl('https://delhi.wordcamp.org/2026/files/logo.svg'), null);
  assert.equal(photonUrl('https://evil.example/logo.png'), null);
  assert.equal(photonUrl('/storage/art/1.png'), null);
  assert.equal(photonUrl(null), null);
});

test('a Jetpack CDN address (i0.wp.com) gives back the file on its own site, without the CDN’s query', () => {
  assert.equal(unphoton('https://i0.wp.com/canada.wordcamp.org/2026/files/a.png?fit=768%2C210&ssl=1'), 'https://canada.wordcamp.org/2026/files/a.png');
  assert.equal(unphoton('https://i2.wp.com/delhi.wordcamp.org/files/2026/10/logo.webp?resize=300%2C200'), 'https://delhi.wordcamp.org/files/2026/10/logo.webp');
  assert.equal(unphoton('https://i10.wp.com/sponsor.example.com/logo.png'), 'https://sponsor.example.com/logo.png');
  assert.equal(unphoton('https://delhi.wordcamp.org/files/logo.png'), null);
  assert.equal(unphoton('https://i0.wp.com/'), null);
  assert.equal(unphoton('https://i0.wp.com/no-dot/logo.png'), null);
  assert.equal(unphoton('/storage/art/1.png'), null);
  assert.equal(unphoton(null), null);
});

test('a remote picture is tried from CampBuddy’s copy, the CDN, then (for a CDN address) the file on its own site', () => {
  const proxy = (u) => `/admin/events/1/social/image?u=${encodeURIComponent(u)}`;
  const site = 'https://delhi.wordcamp.org/2026/files/logo.png';
  assert.deepEqual(remoteSources(site, proxy), [proxy(site), 'https://i0.wp.com/delhi.wordcamp.org/2026/files/logo.png', site]);
  const cdn = 'https://i0.wp.com/canada.wordcamp.org/2026/files/a.png?fit=768%2C210&ssl=1';
  const own = 'https://canada.wordcamp.org/2026/files/a.png';
  assert.deepEqual(remoteSources(cdn, proxy), [proxy(cdn), cdn, proxy(own), own]);
  // No proxy (a page without one): each address once.
  assert.deepEqual(remoteSources(cdn), [cdn, own]);
  // A Gravatar or a picture on CampBuddy itself has nowhere else to come from.
  const face = 'https://secure.gravatar.com/avatar/abc?s=600&d=404';
  assert.deepEqual(remoteSources(face, (u) => (/gravatar\.com\//.test(u) ? u : proxy(u))), [face]);
  // When the proxy handles Gravatar, the server proxy is tried first:
  assert.deepEqual(remoteSources(face, (u) => reelTools.proxied({ imageUrl: '/admin/events/1/social/image' }, u)), [proxy(face), face]);
  assert.deepEqual(remoteSources('/storage/people/1.jpg', (u) => (u.startsWith('/') ? u : proxy(u))), ['/storage/people/1.jpg']);
  assert.deepEqual(remoteSources(null, proxy), []);
});
