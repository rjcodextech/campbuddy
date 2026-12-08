// The Social media studio (resources/js/studio/): what it says, how it sets words and colours, how long a
// reel lasts, what it remembers, and that Stop really stops. The drawing itself: studio-images.test.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const studio = (name) => import(`../../resources/js/studio/${name}.js`);

// A canvas whose letters are all half as wide as the type is large.
const ctx2d = () => new Proxy({ font: '100px x', globalAlpha: 1 }, {
  get: (o, k) => {
    if (k in o) return o[k];
    if (k === 'measureText') {
      return (t) => {
        const size = Number(String(o.font).match(/([\d.]+)px/)?.[1] ?? 16);
        return { width: String(t).length * size * 0.5, actualBoundingBoxAscent: size * 0.72, actualBoundingBoxDescent: size * 0.2 };
      };
    }
    if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (String(k).startsWith('create')) return () => ({ addColorStop: () => {} });
    return () => {};
  },
  set: (o, k, v) => { o[k] = v; return true; },
  has: (o, k) => k !== 'letterSpacing' && k in o,
});
const canvas = () => { const c = ctx2d(); return { width: 0, height: 0, getContext: () => c }; };
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: canvas };
globalThis.Image = class { set src(v) { queueMicrotask(() => this.onerror?.(new Error('no pictures here'))); } };
globalThis.Path2D = class {};

const { SIZES, formatOf } = await studio('layout');
const { POST_DESIGNS, evenly, planPost } = await studio('posts');
const { PEOPLE_DESIGNS } = await studio('people');
const { BEATS, TALKS_UP_TO } = await studio('scenes');
const { MOTION, OWN_TEMPLATES, PACE, REEL_TEMPLATES, SAFE, eventsOf, prepare, spring, templateOf } = await studio('reels');
const { LOUD, RATE, level, loudness } = await studio('audio');
const { LABEL_MIN, REEL_MIN } = await studio('props');
const { contrast, surface, solid } = await studio('color');
const { setText } = await studio('text');
const { pickedPost, postContent } = await studio('content');
const { QUALITY } = await studio('page');

const colors = { primary: '#9a2c08', secondary: '#e5b24a', ink: '#16264c', paper: '#fffaf1' };
const sessions = [
  { id: 1, day: 'd1', title: 'Opening', time: '9:00 AM', track: 'Hall', speakers: [] },
  { id: 2, day: 'd2', title: 'Blocks that last', time: '10:00 AM', track: 'Hall', speakers: ['Asha Rao'], photos: [null] },
  { id: 3, day: 'd2', title: 'Faster sites', time: '11:00 AM', track: 'Hall', speakers: ['Ravi Menon'], photos: [null] },
  { id: 4, day: 'd2', title: 'Care for plugins', time: '12:00 PM', track: 'Hall', speakers: ['Neha Das'], photos: [null] },
  { id: 5, day: 'd2', title: 'Lunch', time: '1:00 PM', track: null, speakers: [] },
];
const kit = {
  short: 'WordCamp Test',
  event: { name: 'WordCamp Test 2026', slug: 'test-2026', seed: 7, dates: '12–13 Dec 2026', hashtags: '#WCTest', qr: 'https://campbuddy.test/q/1' },
  schedule: { days: [{ key: 'd1', label: 'Sat 12 Dec' }, { key: 'd2', label: 'Sun 13 Dec' }], sessions, next: 2 },
  news: [{ id: 11, title: 'Newest', summary: 'First.', date_label: '5 Dec' }, { id: 12, title: 'Older', summary: 'Second.', date_label: '1 Dec' }],
  captionFacts: {}, promo: {}, people: [], speakers: [], sponsors: [],
};
const post = { key: 'schedule', label: 'Schedule', kicker: 'The schedule is out', headline: '*5 sessions*', line: 'Two days', captions: { instagram: 'own', linkedin: 'own', x: 'own' } };

test('the Brand guidelines page (BrandTokens.php) says the studio’s own numbers', () => {
  const php = readFileSync(new URL('../../app/Support/BrandTokens.php', import.meta.url), 'utf8');
  const part = (name) => php.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`))[1];
  const words = (text) => [...text.matchAll(/'([^']*)'/g)].map((m) => m[1]);
  assert.deepEqual([...part('SOCIAL_SIZES').matchAll(/(\d+) × (\d+)/g)].map((m) => `${m[1]}x${m[2]}`), Object.keys(SIZES));
  assert.deepEqual([...part('SOCIAL_QUALITY').matchAll(/(\d+), (\d+)\]/g)].map((m) => ({ scale: Number(m[1]), dpi: Number(m[2]) })), Object.values(QUALITY));
  assert.deepEqual(words(part('POST_TEMPLATES')).map((w) => w.toLowerCase()), POST_DESIGNS);
  assert.deepEqual(words(part('PEOPLE_TEMPLATES')).map((w) => w.toLowerCase()), PEOPLE_DESIGNS);
  assert.deepEqual(words(part('REEL_TEMPLATES')), OWN_TEMPLATES.map((key) => REEL_TEMPLATES[key].label));
  for (const [, key, value] of part('REEL_SAFE').matchAll(/'(\w+)' => (\d+)/g)) assert.equal(SAFE[key], Number(value), key);
  assert.deepEqual([...part('REEL_BEATS').matchAll(/', (\d+), '/g)].map((m) => Number(m[1])), [BEATS.hook, BEATS.point, BEATS.fact, BEATS.end]);
});

test('the sizes, designs and templates the page offers', () => {
  assert.deepEqual(Object.keys(SIZES), ['1080x1350', '1080x1080', '1080x1920', '1600x900', '1200x627']);
  assert.equal(POST_DESIGNS.length, 9);
  assert.equal(PEOPLE_DESIGNS.length, 9);
  assert.deepEqual(Object.keys(REEL_TEMPLATES).sort(), [...OWN_TEMPLATES].sort());
  const story = formatOf('1080x1920');
  assert.ok(story.top >= 250 && story.bottom >= 250, 'a story keeps clear of the app’s own buttons');
});

test('the schedule post shows the whole schedule, one day or one talk, and its words and captions follow', () => {
  assert.equal(pickedPost(post, kit).fields.headline, '*5 sessions*');
  assert.equal(pickedPost(post, kit).captions.instagram, 'own');
  const day = pickedPost(post, kit, { mode: 'today', pick: 'd2' });
  assert.deepEqual([day.post.key, day.fields.kicker, day.fields.line], ['today', 'Sun 13 Dec', '3 talks from 10:00 AM']);
  assert.ok(day.captions.linkedin.includes('Faster sites (Ravi Menon)') && !day.captions.linkedin.includes('Lunch'));
  const body = postContent(day.post, day.fields, kit, day.pick).body;
  assert.deepEqual([body.type, body.items.length], ['list', 3]);
  const talk = pickedPost(post, kit, { mode: 'spotlight', pick: '3' });
  assert.deepEqual([talk.post.key, talk.fields.headline, talk.fields.line], ['spotlight', 'Faster sites', 'Sun 13 Dec · 11:00 AM · Hall']);
  assert.ok(talk.captions.x.includes('Faster sites'));
  assert.equal(pickedPost(post, kit, { mode: 'spotlight', pick: '99' }).post.key, 'schedule', 'a talk that is gone: the whole schedule');
});

test('the news post shows the blog post picked', () => {
  const news = { key: 'news', headline: 'x', line: 'y', captions: { instagram: 'own', linkedin: 'own', x: 'own' } };
  assert.equal(pickedPost(news, kit).fields.headline, 'Newest');
  assert.equal(pickedPost(news, kit).captions.linkedin, 'own');
  const older = pickedPost(news, kit, { pick: '12' });
  assert.deepEqual([older.fields.headline, older.fields.line], ['Older', 'Second.']);
  assert.ok(older.captions.linkedin.includes('"Older"'));
});

test('words are never cut: they wrap, then shrink, and a long name stays whole', () => {
  const c = ctx2d();
  const name = 'Venkatanarasimharajuvaripeta Chandrasekharan';
  const set = setText(c, name, { w: 240, size: 60, min: 24, lines: 3, hl: false });
  assert.equal(set.lines.flatMap((l) => l.words.map((w) => w.t)).join(' '), name);
  assert.ok(set.lines.every((l) => l.w <= 241));
  const text = setText(c, 'One two three four five six', { w: 700, size: 50, min: 24, lines: 3 });
  assert.ok(text.lines.at(-1).words.length > 1, 'no last line of one short word');
});

test('every colour a design writes with reads on its ground, whatever the event’s colours', () => {
  for (const pal of [colors, { primary: '#ffd400', secondary: '#ff9ecb', ink: '#222222', paper: '#ffffff' }, { primary: '#101010', secondary: '#1b2a6b', ink: '#0b0b0b', paper: '#fafafa' }, { primary: '#8bd3c7', secondary: '#c7e9b4', ink: '#334155', paper: '#f8fafc' }]) {
    for (const s of [surface(pal, pal.paper), surface(pal, pal.primary), surface(pal, pal.secondary), surface(pal, '#ffffff'), solid(pal)]) {
      for (const part of ['text', 'muted', 'accent']) assert.ok(contrast(s[part], s.bg) >= 4.49, `${part} ${s[part]} on ${s.bg}: ${contrast(s[part], s.bg).toFixed(2)}`);
      assert.ok(contrast(s.onFill, s.fill) >= 4.49 && contrast(s.onAccent, s.accent) >= 4.49);
    }
  }
});

test('many people make more cards, shared out evenly, with one headline size', () => {
  assert.deepEqual(evenly([1, 2, 3, 4, 5, 6, 7], 3).map((r) => r.length), [3, 2, 2]);
  const people = Array.from({ length: 30 }, (_, i) => ({ name: `Person Number${i}`, photo: null }));
  const pages = planPost({ key: 'volunteers', headline: 'Thirty *volunteers*', line: 'Say thanks', body: { type: 'photos', people } }, '1080x1350', 'blueprint', colors, kit);
  assert.ok(pages.length > 1);
  assert.deepEqual(pages.flatMap((p) => p.body.people).map((p) => p.name), people.map((p) => p.name), 'everyone once, in order');
  assert.equal(new Set(pages.map((p) => p.headMost)).size, 1);
});

const speakers = (n) => ({ key: 'speakers', headline: `*${n} speakers*`, line: 'Sun 13 Dec', body: { type: 'photos', people: Array.from({ length: n }, (_, i) => ({ name: `Speaker ${i}`, photo: null, talk: `A talk about WordPress and the web, part ${i}` })) } });
const item = (content, extra = {}) => ({ key: 'post-x', title: 'X', variant: 0, build: () => ({ content, label: 'Speakers', utm: 'speakers' }), ...extra });

test('a reel: the hook within three seconds, everyone in their own scene, on the beat, under Instagram’s three minutes', async () => {
  for (const n of [2, 15, 40]) {
    const reel = await prepare(item(speakers(n)), kit, colors);
    assert.ok(reel.scenes[0].hook && reel.scenes[0].dur <= PACE.hook + 0.001, `hook ${reel.scenes[0].dur}`);
    assert.equal(reel.scenes.filter((s) => s.kind === 'person_b').length, n);
    assert.ok(reel.scenes.at(-1).end);
    assert.ok(reel.duration < 180, `${n} speakers: ${reel.duration} s`);
    assert.ok(reel.scenes.every((s) => Math.abs(s.dur / reel.beat - Math.round(s.dur / reel.beat)) < 0.01), 'every cut is on a beat');
    const talks = JSON.stringify(reel.scenes).includes('part 1');
    assert.equal(talks, n <= TALKS_UP_TO);
  }
  assert.ok(BEATS.end >= BEATS.hook);
  assert.ok(SAFE.top >= 250 && SAFE.bottom <= 1610 && SAFE.rail <= 900);
  assert.ok(REEL_MIN >= 40 && LABEL_MIN >= 32);
});

test('a reel keeps moving: something new every three seconds, two of the template’s own cuts at most, none of them a flash', async () => {
  const volunteers = { key: 'volunteers', headline: 'Our *volunteers*', body: { type: 'photos', people: Array.from({ length: 11 }, (_, i) => ({ name: `Volunteer With A Long Name ${i}`, photo: null })) } };
  const points = { key: 'schedule', headline: '*5 sessions*', line: 'Two days', body: { type: 'features' } };
  for (const template of OWN_TEMPLATES) {
    assert.notEqual(REEL_TEMPLATES[template].cut, 'flash');
    for (const content of [speakers(12), volunteers, points]) {
      const reel = await prepare(item(content, { template }), kit, colors);
      for (const scene of reel.scenes) {
        const times = [...eventsOf(reel, scene), scene.dur];
        const still = Math.max(...times.slice(1).map((t, i) => t - times[i]));
        assert.ok(still <= MOTION.gap, `${template} ${content.key} ${scene.kind}: nothing new for ${still.toFixed(1)} s of ${scene.dur.toFixed(1)}`);
      }
      assert.ok(reel.scenes.filter((s) => s.cut).length <= 2 && !reel.scenes[0].cut && !reel.scenes.at(-1).cut);
    }
  }
  assert.ok(MOTION.enter <= 0.4);
});

test('a soundtrack comes out at the networks’ loudness, its peaks held', () => {
  // A 997 Hz sine at −20 dBFS in both channels measures −20 LUFS (ITU-R BS.1770).
  const sine = (amp) => Float32Array.from({ length: RATE * 4 }, (_, i) => amp * Math.sin((2 * Math.PI * 997 * i) / RATE));
  assert.ok(Math.abs(loudness([sine(0.1), sine(0.1)]) + 20) < 0.1);
  // A quiet tune with a drum far louder than it, twice a second.
  const tune = sine(0.02).map((v, i) => v + (i % (RATE / 2) < 600 ? 0.5 * Math.sin(i / 60) : 0));
  const both = [tune, Float32Array.from(tune)];
  level(both);
  assert.ok(Math.abs(loudness(both) - LOUD.lufs) < 1, `${loudness(both)} LUFS`);
  assert.ok(both[0].every((v) => Math.abs(v) <= 10 ** (LOUD.peak / 20) + 1e-6));
  const silence = [new Float32Array(RATE), new Float32Array(RATE)];
  level(silence);
  assert.ok(silence[0].every((v) => v === 0));
});

test('a reel keeps its own template, unless one is picked; Pop overshoots and settles', () => {
  assert.deepEqual(OWN_TEMPLATES.map((_, variant) => templateOf({ variant })), OWN_TEMPLATES);
  assert.equal(templateOf({ variant: 0, template: 'stage' }), 'stage');
  assert.deepEqual([spring(0), spring(0.6), spring(1)].map((v) => Number(v.toFixed(3))), [0.8, 1.05, 1]);
});

test('what is edited is remembered per event, and a full or blocked store never breaks the page', async () => {
  const { forget, keep, keyOf, load } = await studio('store');
  const kept = new Map();
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  const key = keyOf('test-2026', 'reel', 'post-x');
  assert.equal(key, 'cb-social:test-2026:reel:post-x');
  assert.ok(keep(key, { hook: 'Hi' }));
  assert.deepEqual(load(key), { hook: 'Hi' });
  forget(key);
  assert.deepEqual(load(key), {});
  globalThis.localStorage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('blocked'); } };
  assert.equal(keep(key, {}), false);
  assert.deepEqual(load(key), {});
  forget(key);
});

test('Stop ends a video that is being made', async () => {
  const { encodeMp4, isAbort } = await studio('video');
  let closed = 0;
  let frames = 0;
  globalThis.VideoEncoder = class { constructor() { this.encodeQueueSize = 0; this.state = 'configured'; } configure() {} encode() { frames++; } flush() { return Promise.resolve(); } close() { closed++; this.state = 'closed'; } };
  globalThis.VideoFrame = class { close() {} };
  const stop = new AbortController();
  const made = encodeMp4({ duration: 30, beat: 0.5 }, () => { if (frames === 20) stop.abort(); }, null, { signal: stop.signal, onProgress: () => {} });
  await assert.rejects(made, isAbort);
  assert.ok(frames < 40 && closed === 1, `${frames} frames, closed ${closed}`);
});
