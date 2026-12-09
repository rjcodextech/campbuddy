// node --test tests/js — Exhaustive unit tests for Studio Image Loading, Proxies, and Canvas Rendering
// across Posts, People Cards, and Reels.
import assert from 'node:assert/strict';
import { test } from 'node:test';

// 1. Mock Browser Environment for Node test runner
class MockImage {
  constructor() {
    this.crossOrigin = null;
    this._src = '';
    this.naturalWidth = 200;
    this.naturalHeight = 200;
    this.width = 200;
    this.height = 200;
    this.complete = false;
    this.onload = null;
    this.onerror = null;
  }

  get src() {
    return this._src;
  }

  set src(val) {
    this._src = val;
    queueMicrotask(() => {
      this.complete = true;
      if (val.includes('error-fail') || val.includes('broken-404')) {
        this.naturalWidth = 0;
        this.naturalHeight = 0;
        this.onerror?.(new Error('Mock image load error'));
      } else {
        this.onload?.();
      }
    });
  }

  decode() {
    return this.naturalWidth > 0 ? Promise.resolve() : Promise.reject(new Error('decode failed'));
  }
}

function createMockCtx() {
  const state = {
    font: '16px sans-serif',
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    textBaseline: 'alphabetic',
    textAlign: 'left',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    globalAlpha: 1,
    filter: 'none',
  };

  const drawCalls = [];

  const ctx = {
    ...state,
    drawCalls,
    setTransform: () => {},
    transform: () => {},
    translate: () => {},
    scale: () => {},
    rotate: () => {},
    setLineDash: () => {},
    getLineDash: () => [],
    fillRect: (x, y, w, h) => drawCalls.push({ type: 'fillRect', x, y, w, h }),
    strokeRect: (x, y, w, h) => drawCalls.push({ type: 'strokeRect', x, y, w, h }),
    clearRect: (x, y, w, h) => drawCalls.push({ type: 'clearRect', x, y, w, h }),
    beginPath: () => drawCalls.push({ type: 'beginPath' }),
    moveTo: (x, y) => drawCalls.push({ type: 'moveTo', x, y }),
    lineTo: (x, y) => drawCalls.push({ type: 'lineTo', x, y }),
    arc: (x, y, r, s, e) => drawCalls.push({ type: 'arc', x, y, r, s, e }),
    arcTo: (x1, y1, x2, y2, r) => drawCalls.push({ type: 'arcTo', x1, y1, x2, y2, r }),
    ellipse: () => drawCalls.push({ type: 'ellipse' }),
    bezierCurveTo: () => drawCalls.push({ type: 'bezierCurveTo' }),
    quadraticCurveTo: () => drawCalls.push({ type: 'quadraticCurveTo' }),
    rect: (x, y, w, h) => drawCalls.push({ type: 'rect', x, y, w, h }),
    roundRect: (x, y, w, h, r) => drawCalls.push({ type: 'roundRect', x, y, w, h, r }),
    closePath: () => drawCalls.push({ type: 'closePath' }),
    fill: () => drawCalls.push({ type: 'fill' }),
    stroke: () => drawCalls.push({ type: 'stroke' }),
    clip: () => drawCalls.push({ type: 'clip' }),
    save: () => drawCalls.push({ type: 'save' }),
    restore: () => drawCalls.push({ type: 'restore' }),
    drawImage: (img, ...args) => drawCalls.push({ type: 'drawImage', src: img?.src, args }),
    fillText: (text, x, y, maxW) => drawCalls.push({ type: 'fillText', text, x, y, maxW }),
    strokeText: (text, x, y, maxW) => drawCalls.push({ type: 'strokeText', text, x, y, maxW }),
    measureText: function(text) {
      const sizeMatch = String(this.font).match(/(\d+)px/);
      const size = sizeMatch ? Number(sizeMatch[1]) : 16;
      return {
        width: String(text).length * size * 0.5,
        actualBoundingBoxAscent: size * 0.8,
        actualBoundingBoxDescent: size * 0.2,
      };
    },
    createLinearGradient: (x0, y0, x1, y1) => ({
      addColorStop: () => {},
    }),
    createRadialGradient: (x0, y0, r0, x1, y1, r1) => ({
      addColorStop: () => {},
    }),
    createPattern: () => ({}),
    getImageData: (x, y, w, h) => ({
      data: new Uint8ClampedArray(w * h * 4).fill(255),
    }),
  };

  return ctx;
}

function createMockCanvas(w = 1080, h = 1350) {
  const ctx = createMockCtx();
  return {
    width: w,
    height: h,
    offsetWidth: w,
    offsetHeight: h,
    isConnected: true,
    offsetParent: {}, // simulate visible element
    getContext: (type) => (type === '2d' ? ctx : null),
    toDataURL: (mime = 'image/png') => `data:${mime};base64,mock`,
    style: {},
  };
}

class MockPath2D {
  constructor(d) {
    this.d = d;
  }
  rect() {}
  arc() {}
  arcTo() {}
  roundRect() {}
  moveTo() {}
  lineTo() {}
  closePath() {}
}

globalThis.Image = MockImage;
globalThis.Path2D = MockPath2D;
globalThis.document = {
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: (tag) => {
    if (tag === 'canvas') return createMockCanvas();
    return { style: {}, appendChild: () => {}, setAttribute: () => {} };
  },
};
globalThis.window = {
  matchMedia: () => ({ matches: false }),
  requestAnimationFrame: (cb) => setTimeout(cb, 16),
  cancelAnimationFrame: (id) => clearTimeout(id),
};
globalThis.cancelAnimationFrame = globalThis.window.cancelAnimationFrame;

// The studio's own modules (resources/js/studio/)
const { brandLockup, loadRemote, proxied, remoteSources } = await import('../../resources/js/studio/images.js');
const { drawEventPost } = await import('../../resources/js/studio/posts.js');
const { drawPersonCard } = await import('../../resources/js/studio/people.js');
const { drawFrame, prepare } = await import('../../resources/js/studio/reels.js');
const { reelList } = await import('../../resources/js/studio/reels-panel.js');
const { reveal } = await import('../../resources/js/studio/page.js');
const { setText } = await import('../../resources/js/studio/text.js');

// Words are drawn one by one: the card's text, in the order it was painted.
const textOf = (ctx) => ctx.drawCalls.filter((c) => c.type === 'fillText').map((c) => c.text).join(' ');

// Test Suite
test('proxied(): Gravatar, WordCamp, and local relative paths routing', () => {
  const kit = { imageUrl: '/admin/events/1/social/image' };

  // Gravatar URLs must route through server proxy so CORS headers are added
  const gravatar = 'https://secure.gravatar.com/avatar/abc123def456?s=600&d=404';
  const proxiedGravatar = proxied(kit, gravatar);
  assert.equal(proxiedGravatar, `/admin/events/1/social/image?u=${encodeURIComponent(gravatar)}`);

  // WordCamp remote URLs route through server proxy
  const wcUrl = 'https://rajasthan.wordcamp.org/2026/files/speaker.jpg';
  const proxiedWc = proxied(kit, wcUrl);
  assert.equal(proxiedWc, `/admin/events/1/social/image?u=${encodeURIComponent(wcUrl)}`);

  // Local relative paths (/media/..., /storage/...) must remain unchanged
  assert.equal(proxied(kit, '/media/icons/icon-192.png'), '/media/icons/icon-192.png');
  assert.equal(proxied(kit, '/storage/branding/logo.png'), '/storage/branding/logo.png');

  // Inline data & blob URIs must remain unchanged
  const dataUri = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(proxied(kit, dataUri), dataUri);
  const blobUri = 'blob:http://localhost:8000/some-guid';
  assert.equal(proxied(kit, blobUri), blobUri);

  // When kit.imageUrl is not configured, original URL is kept
  assert.equal(proxied({}, wcUrl), wcUrl);
  assert.equal(proxied(null, wcUrl), wcUrl);
});

test('remoteSources(): Fallback order gives proxy, then CDN, then original', () => {
  const kit = { imageUrl: '/admin/events/1/social/image' };
  const proxyFn = (u) => proxied(kit, u);

  // Gravatar: proxy is tried first, then direct URL
  const gravatar = 'https://secure.gravatar.com/avatar/face?s=600&d=404';
  const gravatarSources = remoteSources(gravatar, proxyFn);
  assert.deepEqual(gravatarSources, [proxyFn(gravatar), gravatar]);

  // WordCamp URL: proxy -> i0.wp.com CDN -> direct URL
  const wcImage = 'https://rajasthan.wordcamp.org/2026/files/banner.png';
  const wcSources = remoteSources(wcImage, proxyFn);
  assert.deepEqual(wcSources, [
    proxyFn(wcImage),
    'https://i0.wp.com/rajasthan.wordcamp.org/2026/files/banner.png',
    wcImage,
  ]);

  // Relative storage URL: single entry unchanged
  assert.deepEqual(remoteSources('/storage/avatars/1.jpg', proxyFn), ['/storage/avatars/1.jpg']);
  assert.deepEqual(remoteSources(null, proxyFn), []);
});

test('loadRemote(): Loads successfully and handles error fallbacks gracefully', async () => {
  const kit = { imageUrl: '/admin/events/1/social/image' };

  // 1. Normal image loads
  const goodUrl = 'https://rajasthan.wordcamp.org/2026/files/good.png';
  const img = await loadRemote(kit, goodUrl);
  assert.ok(img instanceof MockImage);
  assert.equal(img.complete, true);

  // 2. Broken image (404 / network fail) resolves cleanly to null without throw
  const brokenUrl = 'https://rajasthan.wordcamp.org/2026/files/broken-404.png';
  const failedImg = await loadRemote(kit, brokenUrl);
  assert.equal(failedImg, null);

  // 3. Null / empty URL resolves to null immediately
  assert.equal(await loadRemote(kit, null), null);
  assert.equal(await loadRemote(kit, ''), null);
});

test('brandLockup(): Resolves combined CampBuddy and WPSimplified marks', async () => {
  const lockup = await brandLockup();
  assert.ok(lockup, 'Brand lockup canvas is produced');
  assert.ok(typeof lockup.width === 'number');
  assert.ok(typeof lockup.height === 'number');
});

test('drawEventPost(): Renders speaker lineup with photos and fallbacks', async () => {
  const kit = {
    short: 'WordCamp Test',
    event: { name: 'WordCamp Test 2026', qr: 'https://campbuddy.club/e/test', hashtags: '#WCTest' },
    speakers: [
      { name: 'Aarav Patel', photo: 'https://rajasthan.wordcamp.org/files/aarav.jpg' },
      { name: 'Diya Sharma', photo: null }, // fallback to initials
    ],
    sponsors: [],
    schedule: { days: [], sessions: [] },
  };

  const colors = { primary: '#1a56db', secondary: '#f59e0b', ink: '#111827', paper: '#ffffff' };
  const content = {
    key: 'speakers',
    headline: 'Meet the Speakers',
    line: 'WordCamp Test 2026',
    body: {
      type: 'photos',
      people: kit.speakers,
    },
  };

  // Daylight style
  const canvasDaylight = createMockCanvas(1080, 1350);
  await drawEventPost(canvasDaylight, '1080x1350', 'daylight', content, kit, colors);
  assert.equal(canvasDaylight.width, 1080);
  assert.equal(canvasDaylight.height, 1350);
  const ctxDaylight = canvasDaylight.getContext('2d');
  assert.ok(ctxDaylight.drawCalls.length > 10, 'Daylight post painted elements');

  // Classic style
  const canvasClassic = createMockCanvas(1080, 1080);
  await drawEventPost(canvasClassic, '1080x1080', 'classic', content, kit, colors);
  assert.equal(canvasClassic.width, 1080);
  assert.equal(canvasClassic.height, 1080);
  const ctxClassic = canvasClassic.getContext('2d');
  assert.ok(ctxClassic.drawCalls.length > 10, 'Classic post painted elements');
});

test('drawEventPost(): Renders sponsors grid with logos and text fallbacks', async () => {
  const kit = {
    short: 'WordCamp Test',
    event: { name: 'WordCamp Test 2026', qr: 'https://campbuddy.club/e/test', hashtags: '#WCTest' },
    speakers: [],
    sponsors: [
      { name: 'Super Host', logo: 'https://rajasthan.wordcamp.org/files/superhost.png' },
      { name: 'Code Cloud', logo: null }, // fallback to name tile
    ],
    schedule: { days: [], sessions: [] },
  };

  const colors = { primary: '#1a56db', secondary: '#f59e0b', ink: '#111827', paper: '#ffffff' };
  const content = {
    key: 'sponsors',
    headline: 'Our Sponsors',
    line: 'WordCamp Test 2026',
    body: {
      type: 'logos',
      logos: kit.sponsors,
    },
  };

  const canvas = createMockCanvas(1080, 1350);
  await drawEventPost(canvas, '1080x1350', 'daylight', content, kit, colors);
  const ctx = canvas.getContext('2d');
  assert.ok(textOf(ctx).includes('Code Cloud'), 'a sponsor without a logo is there by name');
});

test('drawPersonCard(): Daylight & Classic people cards with photo and initial fallbacks', async () => {
  const kit = {
    short: 'WordCamp Test',
    event: { name: 'WordCamp Test 2026', qr: 'https://campbuddy.club/e/test', hashtags: '#WCTest' },
  };
  const colors = { primary: '#0f766e', secondary: '#fbbf24', ink: '#0f172a', paper: '#f8fafc' };

  // 1. Person with valid photo
  const speakerWithPhoto = {
    id: 1,
    name: 'Neha Verma',
    roles: ['speaker'],
    role_labels: ['Speaker'],
    talk: 'Building Custom Gutenberg Blocks',
    photo: 'https://rajasthan.wordcamp.org/files/neha.jpg',
  };

  const canvasPhoto = createMockCanvas(1080, 1350);
  await drawPersonCard(canvasPhoto, '1080x1350', 'daylight', speakerWithPhoto, kit, colors);
  const ctxPhoto = canvasPhoto.getContext('2d');
  assert.ok(ctxPhoto.drawCalls.some((c) => c.type === 'drawImage'), 'Photo is drawn via drawImage');

  // 2. Person without photo (null) -> falls back to circular initial portrait
  const speakerWithoutPhoto = {
    id: 2,
    name: 'Vikram Joshi',
    roles: ['speaker'],
    role_labels: ['Speaker'],
    talk: 'WordPress Performance Tips',
    photo: null,
  };

  const canvasNoPhoto = createMockCanvas(1080, 1350);
  await drawPersonCard(canvasNoPhoto, '1080x1350', 'daylight', speakerWithoutPhoto, kit, colors);
  const ctxNoPhoto = canvasNoPhoto.getContext('2d');
  // Initials "VJ" drawn
  const textCalls = ctxNoPhoto.drawCalls.filter((c) => c.type === 'fillText');
  assert.ok(textCalls.some((c) => c.text === 'VJ'), 'Initials VJ rendered when photo is null');

  // 3. Organizer role card
  const organizer = {
    id: 3,
    name: 'Priya Mehta',
    roles: ['organizer'],
    role_labels: ['Lead Organizer'],
    talk: null,
    photo: null,
  };

  const canvasOrganizer = createMockCanvas(1080, 1080);
  await drawPersonCard(canvasOrganizer, '1080x1080', 'classic', organizer, kit, colors);
  const ctxOrg = canvasOrganizer.getContext('2d');
  assert.ok(ctxOrg.drawCalls.length > 5);
});

test('reels: prepare() and drawFrame() for Posts, Speakers, and Organizers', async () => {
  const people = [
    { id: 's1', name: 'Kavita Rao', roles: ['speaker'], role_labels: ['Speaker'], photo: 'https://rajasthan.wordcamp.org/files/kavita.jpg', talk: 'React in WP' },
    { id: 's2', name: 'Sunil Rao', roles: ['speaker'], role_labels: ['Speaker'], photo: null, talk: 'Future of WP' },
    { id: 'o1', name: 'Priya Mehta', roles: ['organizer'], role_labels: ['Organizer'], photo: null, talk: null },
  ];

  const posts = [
    { key: 'save-the-date', label: 'Event announcement', content: () => ({ key: 'save-the-date', headline: 'Save the Date', line: '10–11 Oct', body: { type: 'none' } }), captions: () => ({ instagram: 'c', linkedin: 'c', x: 'c' }) },
    { key: 'organizers', label: 'Organizers', content: () => ({ key: 'organizers', headline: 'Meet the organizers', line: '1 organizer', body: { type: 'photos', people: people.filter((p) => p.roles.includes('organizer')) } }), captions: () => ({ instagram: 'c', linkedin: 'c', x: 'c' }) },
    { key: 'speakers', label: 'Speakers', content: () => ({ key: 'speakers', headline: 'Speaker lineup', line: '2 speakers', body: { type: 'photos', people: people.filter((p) => p.roles.includes('speaker')) } }), captions: () => ({ instagram: 'c', linkedin: 'c', x: 'c' }) },
    { key: 'volunteers', label: 'Volunteers', content: () => ({ key: 'volunteers', headline: 'Our volunteers', line: 'Community', body: { type: 'photos', people: [{ name: 'Asha' }, { name: 'Ravi' }, { name: 'Neha' }] } }), captions: () => ({ instagram: 'c', linkedin: 'c', x: 'c' }) },
  ];

  const fullKit = {
    short: 'WordCamp Test',
    event: { name: 'WordCamp Test 2026', dates: '10–11 Oct 2026', place: 'Jaipur', hashtags: '#WCTest' },
    people,
    speakers: people.filter((p) => p.roles.includes('speaker')),
    sponsors: [{ name: 'CampHost', logo: null }],
    schedule: { days: [{ key: '2026-10-10', label: 'Sat 10 Oct' }], sessions: [] },
    imageUrl: '/admin/events/1/social/image',
  };

  const colors = { primary: '#7c3aed', secondary: '#f59e0b', ink: '#1e1b4b', paper: '#faf5ff' };

  const reels = reelList(posts);
  assert.equal(reels.length, 4, 'Generated reel items for posts in sequence');

  // 1. Post Reel
  const postReelItem = reels.find((r) => r.key === 'post-save-the-date');
  assert.ok(postReelItem);
  const preparedPostReel = await prepare(postReelItem, fullKit, colors);
  assert.ok(preparedPostReel.scenes.length >= 2);
  assert.ok(preparedPostReel.duration > 0);

  const canvasPost = createMockCanvas(1080, 1920);
  drawFrame(canvasPost.getContext('2d'), preparedPostReel, 0.5);
  assert.ok(canvasPost.getContext('2d').drawCalls.length > 0);

  // 2. Speaker Post Reel (1 speaker per slide Style B) & Volunteers (3 per slide)
  const speakerReelItem = reels.find((r) => r.key === 'post-speakers');
  assert.ok(speakerReelItem);
  const preparedSpeakerReel = await prepare(speakerReelItem, fullKit, colors);
  assert.ok(preparedSpeakerReel.photos instanceof Map);
  assert.ok(preparedSpeakerReel.scenes.some((s) => s.kind === 'person_b'), 'Speaker reel uses 1-per-slide Style B');

  const canvasSpeaker = createMockCanvas(1080, 1920);
  drawFrame(canvasSpeaker.getContext('2d'), preparedSpeakerReel, 1.0);
  drawFrame(canvasSpeaker.getContext('2d'), preparedSpeakerReel, 3.2);
  assert.ok(canvasSpeaker.getContext('2d').drawCalls.length > 10);

  const orgReelItem = reels.find((r) => r.key === 'post-organizers');
  const preparedOrgReel = await prepare(orgReelItem, fullKit, colors);
  assert.ok(preparedOrgReel.scenes.some((s) => s.kind === 'person_b'), 'Organizer reel uses 1-per-slide Style B');

  const volReelItem = reels.find((r) => r.key === 'post-volunteers');
  const preparedVolReel = await prepare(volReelItem, fullKit, colors);
  assert.ok(preparedVolReel.scenes.some((s) => s.kind === 'volunteers_3'), 'Volunteer reel uses 3-per-slide layout');
  drawFrame(createMockCanvas(1080, 1920).getContext('2d'), preparedVolReel, 3.2);

  // 3. Text measurement fits inside Instagram Reels safe zone
  const ctx = canvasSpeaker.getContext('2d');
  const fit = setText(ctx, 'Extremely long session title that spans multiple lines on modern phones', { w: 600, size: 50, min: 28, lines: 3, weight: 700 });
  assert.ok(fit.lines.length > 1 && !fit.over);
  assert.ok(fit.lines.every((l) => l.w <= 600));
});

test('a card in a hidden panel is painted whole at once, never left at 0 opacity', () => {
  const canvas = Object.assign(createMockCanvas(500, 500), { offsetParent: null, dataset: {} });
  reveal(canvas, createMockCanvas(1080, 1350));
  assert.deepEqual([canvas.width, canvas.height], [1080, 1350]);
  assert.equal(canvas.getContext('2d').drawCalls.filter((c) => c.type === 'drawImage').length, 1);
  assert.equal(canvas.getContext('2d').globalAlpha, 1);
});

test('All Post, People Card, and Reel templates render cleanly and produce distinct designs', async () => {
  const colors = { primary: '#c33a19', secondary: '#e39d1c', ink: '#1e1b4b', paper: '#fbf7f0' };
  const kit = {
    short: 'WordCamp Test',
    event: { name: 'WordCamp Test 2026', dates: '12–13 Dec 2026', place: 'Delhi', qr: 'https://campbuddy.club/e/test', hashtags: '#WCTest #WordCamp #Delhi', seed: 42 },
    speakers: [{ name: 'Asha Rao', photo: null }],
    sponsors: [{ name: 'Hostinger', logo: null, tier: 'Gold' }],
    tables: [],
    schedule: { days: [{ key: '2026-12-12', label: 'Sat 12 Dec' }], sessions: [] },
  };
  const postContentData = {
    key: 'tickets',
    kicker: 'Tickets',
    headline: 'Grab your *Early Bird* pass',
    line: 'Schedule, talks and Contributor Day',
    body: { type: 'features', items: ['Two full days of talks', 'Offline schedule in CampBuddy', 'Contributor Day tables'] },
  };

  const postSignatures = new Set();
  for (const design of ['blueprint', 'daylight', 'classic', 'poster', 'frame', 'ticket', 'magazine', 'split', 'minimal']) {
    const c = createMockCanvas(1080, 1350);
    await drawEventPost(c, '1080x1350', design, postContentData, kit, colors);
    const sig = c.getContext('2d').drawCalls.map((d) => `${d.type}:${d.x ?? ''},${d.y ?? ''}`).join('|');
    assert.ok(c.getContext('2d').drawCalls.length > 15, `${design} post renders cleanly`);
    postSignatures.add(sig);
  }
  assert.equal(postSignatures.size, 9, 'Every one of the 9 post templates has a distinct draw architecture');

  const personData = {
    id: 7,
    name: 'Kavita Rao',
    roles: ['speaker'],
    role_labels: ['Speaker'],
    talk: 'Modern WordPress Blocks',
    photo: null,
  };
  const peopleSignatures = new Set();
  for (const design of ['blueprint', 'daylight', 'classic', 'polaroid', 'badge', 'split', 'minimal', 'spotlight', 'arch']) {
    const c = createMockCanvas(1080, 1350);
    await drawPersonCard(c, '1080x1350', design, personData, kit, colors);
    const sig = c.getContext('2d').drawCalls.map((d) => `${d.type}:${d.x ?? ''},${d.y ?? ''}`).join('|');
    assert.ok(c.getContext('2d').drawCalls.length > 12, `${design} people card renders cleanly`);
    peopleSignatures.add(sig);
  }
  assert.equal(peopleSignatures.size, 9, 'Every one of the 9 people card templates has a distinct draw architecture');

  const reelItem = {
    key: 'post-tickets',
    title: 'Tickets',
    mood: 'bright',
    captions: () => ({ instagram: 'c', linkedin: 'c', x: 'c' }),
    build: () => ({ kind: 'post', label: 'Tickets', utm: 'tickets', content: postContentData, pages: [postContentData] }),
  };
  const reelSignatures = new Set();
  for (const tpl of ['blueprint', 'pulse', 'daylight', 'stage', 'poster', 'photo', 'minimal']) {
    const prepared = await prepare({ ...reelItem, template: tpl }, kit, colors);
    const c = createMockCanvas(1080, 1920);
    drawFrame(c.getContext('2d'), prepared, 0.5);
    drawFrame(c.getContext('2d'), prepared, 3.6);
    drawFrame(c.getContext('2d'), prepared, Math.max(0.5, prepared.duration - 1));
    const sig = c.getContext('2d').drawCalls.map((d) => `${d.type}:${d.x ?? ''},${d.y ?? ''}`).join('|');
    assert.ok(c.getContext('2d').drawCalls.length > 20, `${tpl} reel renders cleanly`);
    reelSignatures.add(sig);
  }
  assert.equal(reelSignatures.size, 7, 'Every one of the 7 reel templates has a distinct draw architecture');
});

// Nearly every photo the WordCamp sites give is square. A box much taller than it is wide cut off a face that
// sits off centre (Split and Arch, Dec 2026): every design keeps at least 70% of a square photo's width and height.
test('a square photo keeps at least 70% of its width and height on every people card, at every size', async () => {
  const kit = { short: 'WordCamp Test', event: { name: 'WordCamp Test 2026', dates: '12–13 Dec 2026', qr: 'https://campbuddy.club/e/test', hashtags: '#WCTest' } };
  const colors = { primary: '#c33a19', secondary: '#e39d1c', ink: '#1e1b4b', paper: '#fbf7f0' };
  const person = { id: 9, name: 'Kavita Rao', roles: ['speaker'], role_labels: ['Speaker'], talk: 'Modern WordPress Blocks', photo: 'https://test.wordcamp.org/files/square-face-photo.jpg' };
  const cut = [];
  for (const size of ['1080x1350', '1080x1080', '1080x1920', '1600x900', '1200x627']) {
    const [w, h] = size.split('x').map(Number);
    for (const design of ['blueprint', 'daylight', 'classic', 'polaroid', 'badge', 'split', 'minimal', 'spotlight', 'arch']) {
      const c = createMockCanvas(w, h);
      await drawPersonCard(c, size, design, person, kit, colors);
      const shot = c.getContext('2d').drawCalls.find((d) => d.type === 'drawImage' && String(d.src).includes('square-face-photo') && d.args.length === 8);
      assert.ok(shot, `${design} ${size} draws the photo`);
      const [, , sw, sh] = shot.args;
      const kept = Math.min(sw, sh) / 200;
      if (kept < 0.7) cut.push(`${design} ${size}: ${Math.round(kept * 100)}%`);
    }
  }
  assert.deepEqual(cut, []);
});

test('drawContain() ignores 0x0 images safely instead of dividing by zero', async () => {
  const { drawContain } = await import('../../resources/js/studio/images.js');
  const c = createMockCanvas(200, 200);
  const ctx = c.getContext('2d');
  drawContain(ctx, { width: 0, height: 0, naturalWidth: 0, naturalHeight: 0 }, 10, 10, 180, 180);
  assert.equal(ctx.drawCalls.filter((d) => d.type === 'drawImage').length, 0);
});
