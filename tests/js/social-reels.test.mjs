// node --test tests/js  — the Social media page's reels (social-reels.js): which reels an event gets, and text that always shows whole.
import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
const { reelList, lookFor, _internals } = await import('../../resources/js/social-reels.js');

const person = (id, role, extra = {}) => ({ id, name: `Person ${id}`, photo: null, roles: [role], role_labels: [role], talk: null, card: null, ...extra });
const kit = (people) => ({ event: { name: 'WordCamp Test 2026', hashtags: '#WCTest' }, short: 'WordCamp Test', people });
const posts = [
  { key: 'save-the-date', label: 'Event announcement', content: () => ({}), captions: () => ({ instagram: 'Go: scan the QR on the card, or open campbuddy.club.', linkedin: 'c1', x: 'c1x' }) },
  { key: 'tickets', label: 'Tickets', content: () => ({}), captions: () => ({ instagram: 'c2', linkedin: 'c2', x: 'c2' }) },
];

test('one reel per post strictly, in the campaign sequence, and zero extra people or spotlight reels', () => {
  const people = [
    ...Array.from({ length: 12 }, (_, i) => person(`s${i}`, 'speaker')),
    ...Array.from({ length: 3 }, (_, i) => person(`o${i}`, 'organizer')),
    person('v1', 'volunteer'),
    person('t1', 'table_lead'),
    person('m1', 'media_partner'),
    person('a1', 'sponsor'),
  ];
  const list = reelList(kit(people), posts);
  assert.deepEqual(list.map((r) => r.key), ['post-save-the-date', 'post-tickets']);
  assert.equal(reelList(kit(people), []).length, 0);
});

test('organizers & speakers get 1 person per slide (person_b), volunteers get 3 per slide (volunteers_3), sponsors get 2 per slide', () => {
  const k = kit([
    person('o1', 'organizer'),
    person('o2', 'organizer'),
    person('s1', 'speaker', { talk: 'Fast WordPress' }),
    person('s2', 'speaker'),
    ...Array.from({ length: 5 }, (_, i) => person(`v${i}`, 'volunteer')),
  ]);
  k.sponsors = [
    { name: 'Sponsor 1', tier: 'Gold', logo: null },
    { name: 'Sponsor 2', tier: 'Silver', logo: null },
    { name: 'Sponsor 3', tier: 'Bronze', logo: null },
  ];
  const orgScenes = _internals.v2Scenes({ kit: k, item: { variant: 0 } }, {
    kind: 'post', label: 'Organizers', utm: 'organizers',
    content: { key: 'organizers', kicker: 'Organizers', headline: 'Meet the organizers', body: { type: 'photos', people: [] } },
  }).filter((s) => s.kind === 'person_b');
  assert.equal(orgScenes.length, 2, '1 organizer per slide');
  assert.deepEqual(orgScenes.map((s) => s.words.headline), ['Person o1', 'Person o2']);

  const spkScenes = _internals.v2Scenes({ kit: k, item: { variant: 1 } }, {
    kind: 'post', label: 'Speakers', utm: 'speakers',
    content: { key: 'speakers', kicker: 'Speakers', headline: 'Speaker lineup', body: { type: 'photos', people: [] } },
  }).filter((s) => s.kind === 'person_b');
  assert.equal(spkScenes.length, 2, '1 speaker per slide');
  assert.deepEqual(spkScenes.map((s) => s.words.headline), ['Person s1', 'Person s2']);

  const volScenes = _internals.v2Scenes({ kit: k, item: { variant: 2 } }, {
    kind: 'post', label: 'Volunteers', utm: 'volunteers',
    content: { key: 'volunteers', kicker: 'Volunteers', headline: 'Volunteers', body: { type: 'photos', people: [] } },
  }).filter((s) => s.kind === 'volunteers_3');
  assert.equal(volScenes.length, 2, '5 volunteers -> 2 slides (3 + 2)');
  assert.equal(volScenes[0].words.names.length, 3);
  assert.equal(volScenes[1].words.names.length, 2);

  const spnScenes = _internals.v2Scenes({ kit: k, item: { variant: 3 } }, {
    kind: 'post', label: 'Sponsors', utm: 'sponsors',
    content: { key: 'sponsors', kicker: 'Sponsors', headline: 'Sponsors', body: { type: 'logos', logos: k.sponsors } },
  }).filter((s) => s.kind === 'logos');
  assert.equal(spnScenes.length, 2, '3 sponsors -> 2 slides (2 + 1)');
  assert.equal(spnScenes[0].words.names.length, 2);
  assert.equal(spnScenes[1].words.names.length, 1);
});

test('post reels open on a number from the event’s own data, and its count scene stays out', () => {
  const { v2Scenes } = _internals;
  const k = kit([]);
  k.promo = { days: 2, sessions: 12, city: 'Delhi', speakers: 11, sponsors: 22, tables: 8, crowd: '210+', ticket: '₹949' };
  const reel = { kit: k, item: { variant: 0 } };
  const hook = (key, body = { type: 'none' }) => v2Scenes(reel, { kind: 'post', label: key, utm: key, content: { key, headline: 'A headline', body } })[0].words.headline;
  assert.equal(hook('save-the-date'), '*2 days*. *12 sessions*. Delhi.');
  assert.equal(hook('contributor', { type: 'tables', tables: Array.from({ length: 8 }, (_, i) => ({ name: `T${i}` })) }), '*8 tables* to give back');
  assert.equal(hook('tickets'), 'What *₹949* gets you');
  const contributor = v2Scenes(reel, { kind: 'post', label: 'Contributor Day', utm: 'contributor', content: { key: 'contributor', headline: 'H', body: { type: 'tables', tables: Array.from({ length: 8 }, (_, i) => ({ name: `T${i}` })) } } });
  assert.equal(contributor.filter((s) => s.kind === 'number').length, 0, 'the hook said the count: no count scene');
  k.promo = {};
  const plain = v2Scenes(reel, { kind: 'post', label: 'Contributor Day', utm: 'contributor', content: { key: 'contributor', headline: 'H', body: { type: 'tables', tables: Array.from({ length: 8 }, (_, i) => ({ name: `T${i}` })) } } });
  assert.equal(plain.filter((s) => s.kind === 'number').length, 1, 'no number hook: the count scene comes back');
  assert.equal(hook('save-the-date'), 'A headline', 'no numbers: the post’s headline');
});

test('a post reel takes the post’s captions as they stand, its Instagram one pointing to the reel’s end', () => {
  const list = reelList(kit([]), posts);
  assert.deepEqual(list[0].captions(), { instagram: 'Go: scan the QR at the end of the reel, or open campbuddy.club.', linkedin: 'c1', x: 'c1x' });
});

test('text is never cut short: it gets smaller, or takes more lines, instead', () => {
  const ctx = { font: '12px x', measureText(t) { return { width: t.length * Number(this.font.split(' ')[1].replace('px', '')) * 0.5 }; } };
  const long = 'Performance budgets with the Interactivity API and a very long talk title that keeps going on and on';
  const fit = _internals.fitAll(ctx, long, 600, 60, 30, 3, 700, 'x');
  assert.equal(fit.lines.join(' '), long, 'every word is there');
  assert.ok(fit.lines.every((l) => l.length * fit.size * 0.5 <= 600), 'every line fits the width');
  assert.ok(!fit.lines.join(' ').includes('…'));
});

test('every mood keeps a steady beat the scenes can be cut to', () => {
  for (const [name, mood] of Object.entries(_internals.MOODS)) {
    assert.ok(mood.bpm >= 80 && mood.bpm <= 130, name);
    assert.equal(mood.chords.length, 4, name);
  }
});

test("words stay inside Instagram's safe zone: clear of its top bar, its caption and the right rail", () => {
  const { SAFE, TEXT_W, badgeY } = _internals;
  // The combined Instagram Reels + YouTube Shorts zone (CAMPBUDDY-BRAND-GUIDELINES.md §9).
  assert.ok(SAFE.top >= 250 && SAFE.bottom <= 1470, 'the top 250 px and the foot below 1470 px are the apps’');
  assert.ok(SAFE.left >= 64 && SAFE.right <= 900, 'the like / comment / share rail sits right of 900 px');
  assert.ok(540 + TEXT_W / 2 <= SAFE.right, 'a centred line ends before the rail');
  for (const below of [600, 1200, 1400, 1700]) {
    const y = badgeY(below);
    assert.ok(y >= SAFE.top && y + 120 <= SAFE.bottom, `the partners badge stays in the zone (${below})`);
  }
});

// What each reel tells (owner, 24 Oct 2026): its own topic, one date-and-venue slide, the end card — nothing from another reel.
const FOREIGN = ['Speakers', 'Sponsors', 'Schedule', 'Talks', 'The team', 'Contributor Day', 'Organizers', 'Volunteers'];
const fullKit = () => ({
  ...kit([
    person('o1', 'organizer', { name: 'Anup Kumar' }), person('o2', 'organizer', { name: 'Devyanshi Wadhwa' }),
    person('s1', 'speaker', { name: 'Amit Singh', talk: 'Closing' }),
    person('v1', 'volunteer', { name: 'Pranav Mehta' }), person('v2', 'volunteer', { name: 'Sunil Sharma' }),
    person('t1', 'table_lead', { name: 'Nidhi Jain' }),
  ]),
  event: { name: 'WordCamp Test 2026', dates: '12–13 Dec 2026', place: 'Test Centre, Delhi', hashtags: '#WCTest' },
  speakers: [{ name: 'Amit Singh', photo: null }],
  sponsors: [{ name: 'Acme Hosting', logo: null }],
  tables: [{ name: 'Polyglots', leads: ['Nidhi Jain'] }],
  schedule: { days: [{ key: '2026-12-12', label: 'Sat 12 Dec' }], sessions: [{ id: 1, day: '2026-12-12', time: '10:00 AM', title: 'Closing', track: 'Hall A', speakers: ['Amit Singh', 'Ravi Kumar Sharma'], photos: [] }] },
});
const scenesOf = (spec, k = fullKit()) => _internals.v2Scenes({ kit: k, item: { variant: 0 } }, spec);
const steps = (scenes) => scenes.filter((s) => s.step).map((s) => s.step);

test('a people reel shows only its own people, then the date and venue, then the end card', () => {
  const k = fullKit();
  for (const [role, label] of [['organizer', 'Organizers'], ['table_lead', 'Table leads'], ['speaker', 'Speakers']]) {
    const people = k.people.filter((p) => p.roles.includes(role));
    const scenes = scenesOf({ kind: 'people', role, label, people, first: 0, total: people.length, utm: 'x' }, k);
    const own = steps(scenes).filter((s) => s !== 'When & where');
    assert.ok(own.length >= people.length, `${label}: one cut per person`);
    assert.ok(own.every((s) => s === label), `${label}: ${steps(scenes).join(' > ')}`);
    assert.equal(steps(scenes).filter((s) => s === 'When & where').length, 1, `${label}: one date-and-venue slide`);
    assert.ok(scenes.at(-1).end, 'ends on the CampBuddy card');
    assert.equal(scenes.filter((s) => s.end).length, 1);
  }
});

test('a post reel and a talk spotlight show only their topic', () => {
  const k = fullKit();
  const post = (key, label, body) => scenesOf({ kind: 'post', label, utm: key, content: { key, kicker: label, headline: label, line: '', body } }, k);
  const sponsors = steps(post('sponsors', 'Sponsors', { type: 'logos', logos: k.sponsors }));
  assert.deepEqual([...new Set(sponsors)], ['Sponsors', 'When & where']);
  const app = steps(post('app', 'Get ready with CampBuddy', { type: 'features', items: ['One', 'Two', 'Three'] }));
  assert.deepEqual(app, ['Get ready with CampBuddy', 'Get ready with CampBuddy', 'Get ready with CampBuddy', 'When & where'], 'one point per cut');
  assert.ok(!steps(post('thank-you', 'Thank you', { type: 'features', items: ['A'] })).includes('When & where'), 'no date slide once it is over');
  assert.ok(!steps(post('venue', 'Venue', { type: 'features', items: ['Test Centre', '12–13 Dec'] })).includes('When & where'), 'the venue post already says it');
  const coming = steps(post('save-the-date', 'Event announcement', { type: 'none' }));
  assert.equal(coming[0], 'When & where', 'the date is the news of a save-the-date');
  for (const key of ['sponsors', 'app', 'thank-you', 'venue', 'news']) {
    const shown = steps(post(key, key, key === 'sponsors' ? { type: 'logos', logos: k.sponsors } : { type: 'features', items: ['A'] }));
    assert.ok(shown.every((s) => s === key || s === 'When & where' || !FOREIGN.includes(s)), `${key}: ${shown.join(' > ')}`);
  }
  const spot = scenesOf({ kind: 'session', session: k.schedule.sessions[0], label: 'Session spotlight', utm: 's' }, k);
  assert.deepEqual(steps(spot), ['On stage', 'On stage', 'When & where'], 'each speaker, then when and where');
});

test('names are whole everywhere in a reel: never only the first name', () => {
  const k = fullKit();
  const plain = (w) => String(w ?? '').replace(/\*/g, '');
  const spot = scenesOf({ kind: 'session', session: k.schedule.sessions[0], label: 'Session spotlight', utm: 's' }, k);
  assert.deepEqual(spot.filter((s) => s.step === 'On stage').map((s) => plain(s.words.headline)), ['Amit Singh', 'Ravi Kumar Sharma']);
  const orgReel = scenesOf({ kind: 'post', label: 'Organizers', utm: 'organizers', content: { key: 'organizers', kicker: 'Organizers', headline: 'Meet the organizers', body: { type: 'photos', people: [] } } }, k);
  assert.deepEqual(orgReel.filter((s) => s.kind === 'person_b').map((s) => plain(s.words.headline)), ['Anup Kumar', 'Devyanshi Wadhwa']);
  const volReel = scenesOf({ kind: 'post', label: 'Volunteers', utm: 'volunteers', content: { key: 'volunteers', kicker: 'Volunteers', headline: 'Volunteers', body: { type: 'photos', people: [] } } }, k);
  assert.deepEqual(volReel.find((s) => s.kind === 'volunteers_3').words.names, ['Pranav Mehta', 'Sunil Sharma']);
  const leads = scenesOf({ kind: 'people', role: 'table_lead', label: 'Table leads', people: k.people.filter((p) => p.roles.includes('table_lead')), first: 0, total: 1, utm: 't' }, k);
  assert.equal(plain(leads[1].words.headline), 'Nidhi Jain');
});

test('reels run from 20 seconds to 2 minutes', () => {
  assert.equal(_internals.MIN_SECONDS, 20);
  assert.equal(_internals.MAX_SECONDS, 120);
});


test('no two reels of an event look or sound the same, and neighbours share no part', () => {
  const manyPosts = Array.from({ length: 12 }, (_, i) => ({
    key: `post-${i}`,
    label: `Post ${i}`,
    content: () => ({}),
    captions: () => ({ instagram: 'c', linkedin: 'c', x: 'c' }),
  }));
  const list = reelList(kit([]), manyPosts);
  assert.deepEqual(list.map((r) => r.variant), list.map((_, i) => i), 'each reel knows its place');
  for (const seed of [0, 7, 123456]) {
    const looks = Array.from({ length: 60 }, (_, i) => lookFor(i, seed));
    const whole = new Set(looks.map((l) => JSON.stringify(l)));
    assert.equal(whole.size, 60, `seed ${seed}: sixty different reels`);
    looks.slice(1).forEach((l, i) => {
      const prev = looks[i];
      for (const part of ['backdrop', 'particles', 'motion', 'frame']) assert.notEqual(l[part], prev[part], part);
      assert.notEqual(l.music.key, prev.music.key, 'key');
      assert.notEqual(l.music.progression, prev.music.progression, 'chords');
      assert.notEqual(l.music.groove, prev.music.groove, 'groove');
    });
  }
});

test('each reel keeps its own tempo, still on a steady beat', () => {
  for (const mood of Object.values(_internals.MOODS)) {
    for (let i = 0; i < 12; i++) {
      const bpm = _internals.reelBpm(mood, lookFor(i));
      assert.ok(bpm >= 80 && bpm <= 130, String(bpm));
    }
  }
  assert.ok(_internals.PROGRESSIONS.every((p) => p.length === 4));
});

test('reels take Blueprint unless the studio picks; rotating gives neighbours different templates of the five; Pulse stays a pick', () => {
  const { REEL_TEMPLATES, v2TemplateOf, topicIconFor } = _internals;
  assert.ok(REEL_TEMPLATES.pulse, 'Pulse template exists');
  assert.equal(REEL_TEMPLATES.pulse.label, 'Pulse');
  assert.equal(REEL_TEMPLATES.pulse.cut, 'wave', 'Pulse uses wave cut transition');
  // 8 Nov 2026: no 22% "ghost" rows and faces, no end card cross-fading into the hook (words over words),
  // no topic icon behind the words (creative brief §1, §3).
  assert.deepEqual(REEL_TEMPLATES.pulse.features, { karaoke: true, markerWave: true, countUp: true, ghostReveal: false, loopEnd: false });
  assert.equal(REEL_TEMPLATES.pulse.effects.motif, false);

  // Nothing chosen in the studio: Blueprint, WPSimplified Studio's CampBuddy look (owner, 1 Dec 2026).
  assert.equal(REEL_TEMPLATES.blueprint.label, 'Blueprint');
  assert.equal(REEL_TEMPLATES.blueprint.align, 'center');
  assert.equal(REEL_TEMPLATES.blueprint.ground('ink', 0), 'blueprint', 'every scene on the light blueprint ground');
  assert.equal(REEL_TEMPLATES.blueprint.ground('gradient', 5), 'blueprint-plain', 'the end card and big numbers without the grid');
  assert.ok(REEL_TEMPLATES.blueprint.features.blueprint && REEL_TEMPLATES.blueprint.features.swash);
  for (const seed of [0, 123, 456]) {
    assert.deepEqual(Array.from({ length: 6 }, (_, variant) => v2TemplateOf({ variant }, seed)), Array(6).fill('blueprint'));
  }

  // Asked to rotate: each reel its own of the brand's five (§9), never the same as its neighbour.
  const five = ['daylight', 'stage', 'poster', 'photo', 'minimal'];
  for (const seed of [0, 123, 456]) {
    const picks = Array.from({ length: 12 }, (_, variant) => v2TemplateOf({ variant, rotate: true }, seed));
    assert.ok(picks.every((t) => five.includes(t)), picks.join());
    picks.slice(1).forEach((t, i) => assert.notEqual(t, picks[i], `reels ${i + 1} and ${i + 2}`));
    assert.equal(new Set(picks.slice(0, 5)).size, 5, 'five reels in a row, five templates');
  }
  assert.equal(v2TemplateOf({ variant: 3 }, 7), v2TemplateOf({ variant: 3, template: null }, 7), 'the same reel, the same pick');
  assert.equal(v2TemplateOf({ template: 'blueprint', rotate: true }, 0), 'blueprint', 'a pick wins over rotating');
  assert.equal(v2TemplateOf({ template: 'pulse' }, 0), 'pulse', 'Pulse is still a pick');

  // Explicit studio pick is respected
  assert.equal(v2TemplateOf({ template: 'stage' }, 0), 'stage');
  assert.equal(v2TemplateOf({ template: 'daylight' }, 0), 'daylight');
  assert.equal(v2TemplateOf({ template: 'poster' }, 0), 'poster');
  assert.equal(v2TemplateOf({ template: 'photo' }, 0), 'photo');
  assert.equal(v2TemplateOf({ template: 'minimal' }, 0), 'minimal');

  // Topic motif maps correctly to CampBuddy line icons
  assert.equal(topicIconFor({ item: { key: 'post-speakers' } }), 'mic');
  assert.equal(topicIconFor({ item: { key: 'post-save-the-date' } }), 'calendar');
  assert.equal(topicIconFor({ item: { key: 'post-schedule' } }), 'calendar');
  assert.equal(topicIconFor({ item: { key: 'post-sponsors' } }), 'handshake');
  assert.equal(topicIconFor({ item: { key: 'post-contributor' } }), 'handshake');
  assert.equal(topicIconFor({ item: { key: 'post-venue' } }), 'map-pin');
  assert.equal(topicIconFor({ item: { key: 'post-organizers' } }), 'users');
  assert.equal(topicIconFor({ item: { key: 'post-volunteers' } }), 'users');
  assert.equal(topicIconFor({ item: { key: 'post-news' } }), 'calendar');
  assert.equal(topicIconFor({ item: { key: 'post-tickets' } }), 'users');
  assert.equal(topicIconFor({ item: { key: 'post-app' } }), 'users');
  assert.equal(topicIconFor({ item: { key: 'post-thank-you' } }), 'users');
});
