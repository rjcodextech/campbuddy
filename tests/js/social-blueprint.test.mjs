// node --test tests/js — Blueprint, the default design of the posts, people cards and reels
// (WPSimplified Studio's CampBuddy look, 1 Dec 2026): its grid, what goes in its info card and icons.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blueprintColors, blueprintGrid, cardRows, cardTitle, personRows } from '../../resources/js/social-blueprint.js';
import { ICONS, iconFor } from '../../resources/js/social-icons.js';

const hex = (c) => parseInt(c.slice(1), 16);
const T = {
  // The colour maths the real tools do, enough for blueprintColors.
  mix(a, b, t) {
    const [x, y] = [hex(a), hex(b)];
    const ch = (n, s) => (n >> s) & 255;
    const m = (s) => Math.round(ch(x, s) + (ch(y, s) - ch(x, s)) * t);
    return `#${[16, 8, 0].map((s) => m(s).toString(16).padStart(2, '0')).join('')}`;
  },
  readableOn: (list) => list[0],
};

test('the grid keeps every size inside its card: pill under the plate, words above the foot, the foot inside the edge', () => {
  for (const [W, H, side] of [[1080, 1350, 0], [1080, 1080, 0], [1080, 1920, 0], [1080, 900, 520], [800, 627, 400]]) {
    const g = blueprintGrid(W, H, side);
    assert.ok(g.pill.y > g.plate.y + g.plate.h, `${W}x${H}: the pill under the logo plate`);
    assert.ok(g.top > g.pill.y + g.pill.h, `${W}x${H}: the words under the pill`);
    assert.ok(g.bottom < g.footTop, `${W}x${H}: the words end above the foot`);
    assert.ok(g.pill.h >= 44, `${W}x${H}: the pill holds 24 px words`);
    assert.ok(g.margin >= 48, `${W}x${H}: the foot's last line 40 px or more inside the edge`);
    assert.ok(Object.values(g.text).every((s) => s >= 24), `${W}x${H}: no word under 24 px`);
    if (side) assert.equal(g.foot, null, 'landscape: the foot is in the side panel');
    else {
      assert.ok(g.footTop + g.foot.card + g.foot.url < H, `${W}x${H}: the foot fits`);
      assert.ok(g.foot.card - 2 * Math.round(16 * g.k) >= 200, `${W}x${H}: a QR of 200 px or more`);
    }
  }
  assert.ok(blueprintGrid(1080, 1920).text.head > blueprintGrid(1080, 1350).text.head, 'a story card has the bigger headline');
});

test("the info card: a post's points with icons, a day's talks with times, Contributor Day tables; the dates and place when there is nothing to list", () => {
  const kit = { event: { dates: '12–13 Dec 2026', place: 'DAIC, New Delhi' } };
  const points = cardRows({ body: { type: 'features', items: ['22 sessions over 2 days', { icon: 'map-pin', title: 'DAIC, 15 Janpath', meta: 'Metro: Janpath' }] } }, kit);
  assert.deepEqual(points.map((r) => r.icon), ['mic', 'map-pin']);
  assert.equal(points[1].meta, 'Metro: Janpath');
  const talks = cardRows({ body: { type: 'list', items: [{ time: '9:00 AM', title: 'Opening Remarks', meta: 'Main Hall' }] } }, kit);
  assert.deepEqual(talks[0], { time: '9:00 AM', title: 'Opening Remarks', meta: 'Main Hall' });
  const tables = cardRows({ body: { type: 'tables', tables: [{ name: 'Core', place: 'Hall B · Table 1' }, { name: 'Polyglots', leads: ['Nidhi Jain'] }] } }, kit);
  assert.deepEqual(tables.map((r) => [r.icon, r.title, r.meta]), [['laptop', 'Core', 'Hall B · Table 1'], ['laptop', 'Polyglots', 'Led by Nidhi Jain']]);
  assert.deepEqual(cardRows({ body: { type: 'none' } }, kit).map((r) => r.icon), ['calendar', 'map-pin']);
  assert.equal(cardTitle({ key: 'speakers' }), 'On stage');
  assert.equal(cardTitle({ key: 'venue', card: 'How to reach DAIC' }), 'How to reach DAIC', "a post's own card title wins");
});

test('a people card lists their talk with its day and time, their table, then the event; names stay whole', () => {
  const kit = {
    event: { dates: '12–13 Dec 2026', place: 'DAIC' },
    promo: { venue: 'Dr. Ambedkar International Centre (DAIC)', ticket: '₹949', tickets: 'delhi.wordcamp.org/2026/tickets' },
    schedule: { sessions: [{ title: 'PANEL: AI Said What?!', day: '2026-12-13', time: '4:00 PM', track: 'Bhim Auditorium' }], days: [{ key: '2026-12-13', label: 'Sun 13 Dec' }] },
    tables: [{ name: 'Core', leads: ['Abhay Kulkarni'] }],
  };
  const rows = personRows({ name: 'Abhay Kulkarni', talk: 'PANEL: AI Said What?!' }, kit);
  assert.deepEqual(rows[0], { icon: 'mic', title: '“PANEL: AI Said What?!”', meta: 'Sun 13 Dec · 4:00 PM · Bhim Auditorium' });
  assert.deepEqual(rows[1], { icon: 'laptop', title: 'Core table', meta: 'Contributor Day' });
  // Then the event, to promote it: a speaker's ticket first (their talk says its day), then when and where.
  assert.deepEqual(rows.slice(2), [
    { icon: 'ticket', title: 'Tickets from ₹949', meta: 'delhi.wordcamp.org/2026/tickets' },
    { icon: 'calendar', title: '12–13 Dec 2026', meta: 'Dr. Ambedkar International Centre (DAIC)' },
  ]);
  assert.deepEqual(personRows({ name: 'Gautam Garg' }, kit).map((r) => r.icon), ['calendar', 'ticket'], 'anyone else: when and where, then the ticket');
  assert.deepEqual(personRows({ name: 'Asha Rao' }, { event: { place: 'DAIC' } }).map((r) => r.icon), ['map-pin'], 'no dates, no ticket: the place alone');
});

test('icons: every keyword maps to a drawn icon; months need a word boundary (a "market" is not March)', () => {
  assert.equal(iconFor('Contributor Day: 12 December'), 'laptop');
  assert.equal(iconFor('Talks & workshops on 13 Feb'), 'book');
  assert.equal(iconFor('Lajpat Nagar central market'), 'map-pin');
  assert.equal(iconFor('Food & chai at the venue'), 'map-pin');
  assert.equal(iconFor('Lunch and chai'), 'coffee');
  assert.equal(iconFor('400+ people to meet'), 'users');
  assert.equal(iconFor('Nothing to match'), 'check');
  for (const [, name] of [['', 'laptop'], ['', 'calendar'], ['', 'qr'], ['', 'translate']]) assert.ok(ICONS[name], name);
});

test('colours: words, the accent and the bar come from the event palette', () => {
  const c = blueprintColors({ primary: '#c33a19', secondary: '#16264c', ink: '#111111', paper: '#fbeedd', extras: ['#e39d1c'] }, T);
  assert.equal(c.accent, '#c33a19');
  assert.equal(c.from, '#c33a19');
  assert.equal(c.to, '#16264c');
  assert.equal(c.tones.length, 3);
  assert.equal(c.ink, '#111111');
});
