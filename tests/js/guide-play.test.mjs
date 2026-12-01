// The guide as a game (resources/js/attendee/guide-play.js): the level from the stamps, and a saved
// passport that survives bad or missing storage without breaking the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelFor, load, save } from '../../resources/js/attendee/guide-play.js';

const memory = () => {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), data };
};

test('the level follows the stamps: Newcomer, Explorer from 3, WordCamp-ready only with every chapter', () => {
  assert.equal(levelFor(0, 8), 'Newcomer');
  assert.equal(levelFor(2, 8), 'Newcomer');
  assert.equal(levelFor(3, 8), 'Explorer');
  assert.equal(levelFor(7, 8), 'Explorer');
  assert.equal(levelFor(8, 8), 'WordCamp-ready');
  assert.equal(levelFor(0, 0), 'Newcomer', 'a page with no chapters never claims ready');
});

test('a passport saves and loads back the same', () => {
  const storage = memory();
  const state = { stamps: { what: 1, day: 2 }, words: { WordCamp: 'knew', Track: 'new' }, bag: { 'Your ticket': true } };
  save(state, storage);
  assert.deepEqual(load(storage), state);
});

test('no storage, blocked storage or a broken value: an empty passport, never an error', () => {
  const empty = { stamps: {}, words: {}, bag: {} };
  assert.deepEqual(load(undefined), empty);
  assert.deepEqual(load({ getItem() { throw new Error('blocked'); } }), empty);
  assert.deepEqual(load({ getItem: () => '{not json' }), empty);
  assert.deepEqual(load({ getItem: () => JSON.stringify({ stamps: 'x', words: null }) }), empty);
  assert.doesNotThrow(() => save(empty, { setItem() { throw new Error('quota'); } }));
  assert.doesNotThrow(() => save(empty, undefined));
});
