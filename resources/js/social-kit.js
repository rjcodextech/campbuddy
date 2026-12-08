// Admin / manager → Event → Social media: the full-screen studio's posts, people
// cards and reels, and the brand kit they are drawn with. Everything is made in
// this browser from App\Support\SocialKit::data(); nothing is uploaded until
// "Publish". This file puts the page together; the work is in studio/:
//
//   the page      posts-panel, people-panel, reels-panel, brand-panel, page (shared controls), store (what is remembered)
//   the designs   posts (9), people (9), reels (7); layout and blocks, what they are built from
//   what is said  content (posts and people), scenes (reels)
//   drawing       text, shapes, effects, images, art, color, fonts, props
//   sound, video  audio (the synth and the mix), video (MP4)

import { setUpBrand } from './studio/brand-panel.js';
import { choiceGroup } from './studio/page.js';
import { setUpPeople } from './studio/people-panel.js';
import { setUpPosts } from './studio/posts-panel.js';
import { setUpReels } from './studio/reels-panel.js';
import { keep, keyOf, load } from './studio/store.js';

// Nothing is drawn before the fonts, the artwork and the colours are in; after this long, whatever is missing.
const KIT_WAIT = 30_000;
// Blueprint first for every event (owner, 1 Dec 2026); the others are a click away.
const FIRST = 'blueprint';

export function initSocialKit() {
  const data = document.getElementById('social-kit-data');
  if (!data) return;
  const kit = JSON.parse(data.textContent);
  const colors = { ...kit.colors };

  // The design, size and quality picked last time, for this event.
  const choices = keyOf(kit.event.slug, 'studio');
  const last = load(choices);
  let redraw = { posts: () => {}, people: () => {}, all: () => {} };
  const picked = (name, then = () => {}) => (value) => { last[name] = value; keep(choices, last); then(); };
  const style = choiceGroup('social-style', picked('style', () => redraw.posts()), last.style ?? FIRST);
  const design = choiceGroup('people-design', picked('design', () => redraw.people()), last.design ?? FIRST);
  const quality = choiceGroup('social-quality', picked('quality'), last.quality ?? 'social');
  const sizeEl = document.querySelector('[data-social-size]');
  if (sizeEl && [...sizeEl.options].some((o) => o.value === last.size)) sizeEl.value = last.size;
  const size = () => sizeEl?.value ?? '1080x1350';
  sizeEl?.addEventListener('change', () => picked('size', () => { redraw.posts(); redraw.people(); })(sizeEl.value));

  let isReady = () => {};
  const ready = new Promise((resolve) => { isReady = resolve; });
  setTimeout(isReady, KIT_WAIT);

  const studio = { kit, colors, style, design, size, quality, ready };
  const posts = setUpPosts(studio);
  const people = setUpPeople(studio);
  const reels = setUpReels(studio, posts.list);
  redraw = {
    posts: () => posts.redraw(),
    people: () => people?.redraw(),
    all: () => { posts.follow(); reels?.follow(); posts.redraw(); people?.redraw(); reels?.replay(); },
  };
  setUpBrand(kit, colors, () => redraw.all()).catch((e) => console.error('Studio: brand kit', e)).finally(() => { isReady(); redraw.all(); });
}
