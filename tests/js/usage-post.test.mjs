// node --test tests/js  — Analytics → Usage post (usage-post.js): which cards a WordCamp's numbers can fill.
import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
const { plan, usagePalette, waveY } = await import('../../resources/js/usage-post.js');
const { contrast } = await import('../../resources/js/studio/color.js');

const data = (over = {}) => ({
  stats: [{ key: 'users', value: 61 }, { key: 'pages', value: 583 }, { key: 'session_save', value: 59 }],
  tiles: [{ key: 'users', value: 61 }, { key: 'pages', value: 583 }, { key: 'session_save', value: 59 }],
  daily: [{ date: '2026-10-03', users: 27 }, { date: '2026-10-04', users: 25 }],
  talks: [{ title: 'A', saves: 5 }, { title: 'B', saves: 4 }],
  ...over,
});

test('a WordCamp with enough of everything gets all five cards', () => {
  assert.deepEqual(plan(data()).map((c) => c[0]), ['cover', 'tiles', 'daily', 'talks', 'thanks']);
});

test('what stands on white reads on white, in every template', () => {
  for (const c of [{ primary: '#9a2c08', secondary: '#16264c', ink: '#16264c', paper: '#fffaf1' }, { primary: '#f5c542', secondary: '#ffffff', ink: '#f8fafc', paper: '#111827' }]) {
    for (const tpl of ['classic', 'daylight', 'bold']) {
      const { white } = usagePalette(c, tpl);
      assert.ok(contrast(white.ink, '#ffffff') >= 4.5 && contrast(white.primary, '#ffffff') >= 4.5, `${tpl} ${JSON.stringify(white)}`);
    }
  }
});

test("the waves stay in the foot, under every card's last line of text", () => {
  for (let i = 0; i < 4; i++) {
    // The lowest text is the cover's dates: their baseline is 172 px above the edge.
    for (let x = 0; x <= 1080; x += 10) assert.ok(waveY(i, x) > 1350 - 172 + 20 && waveY(i, x) < 1350, `wave ${i} at ${x}`);
  }
});

test('a card without enough real data is left out', () => {
  assert.deepEqual(plan(data({ talks: [{ title: 'A', saves: 9 }], daily: [{ date: '2026-10-03', users: 5 }] })).map((c) => c[0]), ['cover', 'tiles', 'thanks']);
  assert.deepEqual(plan(data({ stats: [{ key: 'users', value: 2 }] })), [], 'two people is not a post');
});
