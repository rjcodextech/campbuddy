// The reels: 1080 × 1920 videos, one per post. scenes.js says what a reel tells;
// here its template says how it looks and moves. A scene is laid out once, as
// nodes (words, pictures, props) that come in one after the other; pictures and
// grounds are drawn once and kept, so a frame is a few image copies and words.
//
// Motion: words come in within 0.4 s each and then hold still; pictures and
// grounds keep moving slowly; something new happens at least every three seconds
// (eventsOf). Most cuts are hard, on the beat; two a reel are the template's own.
// No white flashes. The last fifth of a second dissolves into the first frame.
//
// The frame: the event's logo at the top centre and CampBuddy × WPSimplified at
// the foot on every scene but the end card, which carries CampBuddy at the top
// and WPSimplified at the foot. Words live between the two, clear of Instagram's
// own buttons (SAFE). The first frame is a finished cover. The border round the
// frame fills as the reel plays. Every scene lasts whole beats.

import { artSet } from './art.js';
import { MOODS, reelBpm, soundOf } from './audio.js';
import { cached, portrait } from './blocks.js';
import { alpha, contrast, designPalette, mix, solid, surface, toned } from './color.js';
import { contours, equaliser, glow, graphPaper, halftone, sparks, topicMotif } from './effects.js';
import { brandLockup, drawContain, drawCover, duotone, faceFocus, fillWithPattern, focusOf, loadImage, loadRemote, logoGround, logoLook } from './images.js';
import { eventLogo, lockup, plated } from './layout.js';
import { TOPIC, cropMarks, wallOfType } from './posts.js';
import { LABEL_MIN, PROPS, REEL_MIN, radar, sharePill } from './props.js';
import { reelScenes } from './scenes.js';
import { box, cardQr, disc, drawQr, fillBox, icon, rule, shadowed, strokeBox } from './shapes.js';
import { paintText, setText } from './text.js';
import { VIDEO } from './video.js';

export const W = VIDEO.width;
export const H = VIDEO.height;
// Instagram's own buttons: 250 px at the top, the account's name and the caption from y 1606 down, the column of
// icons down the right (from y 1000 on, words end at x 900).
export const SAFE = { top: 250, bottom: 1606, left: 84, right: 996, rail: 900, railFrom: 1000 };
// Between the event's logo and the brands' lockup.
const ROOM = { top: 400, bottom: 1444 };
const LOGO_H = 116;
// Reading time: seconds a word, and to take the scene in; the hook never longer than HOOK seconds.
export const PACE = { word: 0.3, scene: 0.72, hook: 3 };

export const REEL_ANIMS = { rise: 'Rise', slide: 'Slide in', pop: 'Pop', type: 'Type on' };
export const REEL_EFFECTS = { glow: 'Glow', dots: 'Dots', waves: 'Waves', motif: 'Topic motif', eq: 'Equaliser', sparks: 'Sparks' };

// ---- Motion -------------------------------------------------------------------------

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const span = (t, from, dur) => clamp((t - from) / dur);
const out = (q) => 1 - (1 - clamp(q)) ** 4;
/** Seconds: one entrance, the last words of a block after its first, a prop telling its story, a count, the dissolve at the end. */
export const MOTION = { enter: 0.4, stagger: 0.4, prop: 1.7, count: 0.6, loop: 0.2, gap: 3 };
const inOut = (q) => (q < 0.5 ? 4 * q ** 3 : 1 - (-2 * q + 2) ** 3 / 2);
/** 0.8 → 1.05 → 1: a spring with one overshoot. */
export const spring = (q) => (q < 0.6 ? 0.8 + 0.25 * out(q / 0.6) : 1.05 - 0.05 * inOut((q - 0.6) / 0.4));
/** 1 on the beat, 0 by the next. */
const onBeat = (reel, time) => (1 - ((time / reel.beat) % 1)) ** 3;

/** When a node comes in, in seconds of its scene. */
const startOf = (node, reel) => (node.still ? 0 : node.at * reel.beat * 0.5);

/** When something new happens in a scene, in seconds of it: its cut, every entrance, what a prop does, a step closer. */
export function eventsOf(reel, scene) {
  const times = scene.nodes.flatMap((n) => {
    const t0 = startOf(n, reel);
    const run = n.run ?? MOTION.prop;
    return [t0, ...(n.live ? (n.marks ?? [0.5, 0.8]).map((p) => t0 + p * run) : []), ...(n.steps ?? [])];
  });
  return [0, ...times].filter((t) => t < scene.dur).sort((a, b) => a - b);
}

/** Where a scene would stand still for longer than MOTION.gap, the camera steps closer to its picture. */
function keepMoving(reel, scene) {
  const main = scene.nodes.filter((n) => !n.set && n.w * n.h > 40000).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  if (!main) return;
  for (let i = 0; i < 4; i++) {
    const times = [...eventsOf(reel, scene), scene.dur];
    const at = times.findIndex((t, k) => k && t - times[k - 1] > MOTION.gap - 0.1);
    if (at < 0) return;
    const [from, to] = [times[at - 1], times[at]];
    // On the beat nearest the middle, or as late as the rule allows.
    main.steps = [...(main.steps ?? []), Math.round(Math.min(from + MOTION.gap - 0.4, (from + to) / 2) / reel.beat) * reel.beat];
  }
}

/** How a node comes in, at `q` (0–1) of its entrance. */
function enter(anim, q, node) {
  if (anim === 'pop') return { a: clamp(q * 4), s: spring(q) };
  if (anim === 'slide') return { a: 1, dx: -(1 - out(q)) * (node.w + 60), mask: true };
  if (anim === 'type') return { a: clamp(q * 2.4), s: 1 };
  return { a: out(q), dy: (1 - out(q)) * 70 };
}

function drawText(c, node, t, reel) {
  const { set, x, y, w, align, color, hl } = node;
  const count = set.lines.reduce((n, l) => n + l.words.length, 0);
  if (node.still) {
    // The hook: every word is there from the first frame, which is the cover; only a drafting frame still draws itself.
    paintText(c, set, x, y, { color, align, w, hl, grow: hl?.mode === 'box' ? 0.42 + 0.58 * out(span(t, 0.05, 0.6)) : 1 });
    return;
  }
  const t0 = node.at * reel.beat * 0.5;
  if (t <= t0) return;
  const each = Math.min(0.06, MOTION.stagger / Math.max(1, count));
  if (t > t0 + count * each + MOTION.enter + 0.1 && reel.anim !== 'type') {
    paintText(c, set, x, y, { color, align, w, hl });
    return;
  }
  c.save();
  let move;
  let cursor = null;
  let blink = set.role === 'head';
  if (reel.anim === 'type') {
    const total = set.lines.reduce((n, l) => n + l.words.reduce((k, wd) => k + wd.t.length + 1, 0), 0);
    const speed = Math.max(26, total / 1.2);
    let left = Math.floor((t - t0) * speed);
    blink &&= t < t0 + total / speed + 1.4;
    move = (i, n, wd) => {
      if (left <= 0) return null;
      const chars = Math.min(wd.t.length, left);
      left -= wd.t.length + 1;
      const line = set.lines[i];
      const lx = x + (align === 'center' ? (w - line.w) / 2 : 0);
      cursor = [lx + wd.x + wd.w * (chars / wd.t.length) + set.size * 0.08, y + i * set.lh * set.size];
      return { a: 1, chars: chars < wd.t.length ? chars : undefined };
    };
  } else if (reel.anim === 'slide') {
    c.beginPath();
    c.rect(x - 14, y - set.size * 0.4, w + 28, set.h + set.size * 0.8);
    c.clip();
    move = (i, n, wd) => ({ a: 1, dx: -(1 - out(span(t, t0 + i * 0.08 + n * 0.01, MOTION.enter))) * (w + 40) });
  } else {
    move = (i, n, wd) => {
      const q = span(t, t0 + n * each, MOTION.enter);
      return q <= 0 ? null : { ...enter(reel.anim, q, wd), dy: reel.anim === 'rise' ? (1 - out(q)) * set.size * 0.6 : 0, grow: out(q) };
    };
  }
  paintText(c, set, x, y, { color, align, w, hl, word: move });
  if (blink && cursor && Math.floor(t * 2.6) % 2 === 0) fillBox(c, cursor[0], cursor[1], Math.max(5, set.size * 0.07), set.up, hl?.color ?? color);
  c.restore();
}

/** How close the camera is to a picture: a slow push over the scene, and a step in where nothing else happens. It ends at the picture's full size, never past it. */
const closer = ({ push = 0, steps = [] }, t, dur) => (1 + push * clamp(t / dur) + steps.reduce((sum, at) => sum + STEP * out(span(t, at, MOTION.enter)), 0)) / (1 + push + STEP * steps.length);
const STEP = 0.035;

function drawNode(c, node, t, reel, scene) {
  if (node.set) { drawText(c, node, t, reel); return; }
  const t0 = startOf(node, reel);
  const q = node.still ? 1 : span(t, t0, MOTION.enter);
  if (q <= 0) return;
  const p = span(t, t0, node.run ?? MOTION.prop);
  const m = q < 1 ? enter(node.anim ?? reel.anim, q, node) : { a: 1 };
  c.save();
  if (m.mask) { c.beginPath(); c.rect(node.x - 50, node.y - 60, node.w + 100, node.h + 120); c.clip(); }
  c.globalAlpha *= m.a;
  c.translate((m.dx ?? 0) * (node.from ?? 1), m.dy ?? 0);
  const s = (m.s ?? 1) * (node.pulse ? 1 + node.pulse * onBeat(reel, t) : 1) * closer(node, t, scene.dur);
  if (s !== 1) { c.translate(node.x + node.w / 2, node.y + node.h / 2); c.scale(s, s); c.translate(-node.x - node.w / 2, -node.y - node.h / 2); }
  if (node.live && (node.always || p < 1)) node.live(c, p, t);
  else {
    node.kept ??= cached({ ...node, draw: node.live ? (k) => node.live(k, 1, t) : node.draw }, 130);
    node.kept.draw(c);
  }
  c.restore();
}

// ---- The grounds ------------------------------------------------------------------------

/** A ground drawn once and kept (gradients, grids, pattern fills). */
function still(reel, key, paint) {
  let layer = reel.layers.get(key);
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = W;
    layer.height = H;
    paint(layer.getContext('2d'));
    reel.layers.set(key, layer);
  }
  return layer;
}

const dots = (c, reel, s, cx, cy, r, t, strength = 1) => {
  if (!reel.fx.dots) return;
  const side = Math.ceil(r * 2);
  const key = `dots:${s.bg}:${r}`;
  let sprite = reel.layers.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = side;
    halftone(sprite.getContext('2d'), { cx: r, cy: r, r, step: 34, size: 14, color: s.dark ? s.text : s.deco, strength: s.dark ? 0.2 : 0.26 });
    reel.layers.set(key, sprite);
  }
  c.save();
  c.globalAlpha *= strength;
  c.drawImage(sprite, cx - r + Math.sin(t * 0.5) * 18, cy - r + Math.cos(t * 0.4) * 14);
  c.restore();
};
const waves = (c, reel, s, t, depth = 320, edge = 'bottom') => {
  if (reel.fx.waves) contours(c, { area: [0, 0, W, H], edge, depth, lines: 4, colors: s.dark ? [s.deco, s.text] : [s.deco, s.deco2], strength: s.dark ? 0.4 : 0.42, t });
};
const lights = (c, reel, s, t, spots) => {
  if (!reel.fx.glow) return;
  spots.forEach(([x, y, r, k = 1], i) => glow(c, x + Math.sin(t * 0.5 + i * 2) * 70, y + Math.cos(t * 0.4 + i) * 60, r * (1 + 0.05 * onBeat(reel, t)), i % 2 ? s.deco : s.deco2, (s.dark ? 0.5 : 0.34) * k, s.dark));
};
const gradient = (c, from, to) => {
  const g = c.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
};
const pattern = (c, reel, color, strength, size = 170) => { if (reel.env.art.pattern) fillWithPattern(c, reel.env.art.pattern, color, 0, 0, W, H, size, strength); };

// ---- The templates ------------------------------------------------------------------------

/**
 * A template: `tones(pal)` gives its three grounds (two it alternates, one for the hook and the numbers),
 * `ground` paints one, `head` / `kicker` how words look (`clear`: how far a kicker stays off the right, where the sun is), `shape` and `frame` how pictures are cut and held,
 * `anim`, `cut`, `effects`, `mood` and `music` how it moves and sounds.
 */
export const REEL_TEMPLATES = {
  blueprint: {
    label: 'Blueprint', align: 'left', anim: 'rise', cut: 'sweep', kicker: 'tag', shape: 'square', r: 0,
    effects: { glow: true, dots: true, waves: true, motif: false, eq: false, sparks: false }, music: {},
    tones: (p) => [mix(mix(p.paper, '#ffffff', 0.62), p.primary, 0.025), mix(p.paper, '#ffffff', 0.2), mix(p.primary, p.ink, 0.42)],
    head: { size: 124, lh: 1.16, hl: (s) => ({ mode: 'box', color: s.accent, fill: mix(s.bg, s.accent, 0.14) }) },
    frame: (c, x, y, w, h, s) => cropMarks(c, x, y, w, h, s),
    ground(c, reel, s, t) {
      c.drawImage(still(reel, `sheet:${s.bg}`, (k) => {
        fillBox(k, 0, 0, W, H, s.bg);
        graphPaper(k, W, H, s.text, 36);
        // The sheet's ruler, inside the progress border.
        k.fillStyle = s.text;
        const tick = (i) => (i % 10 === 0 ? 30 : (i % 5 === 0 ? 20 : 11));
        for (let i = 1, x = 54; x < W - 46; x += 18, i++) k.fillRect(x - 1, 46, 2, tick(i));
        for (let i = 1, y = 54; y < H - 46; y += 18, i++) k.fillRect(W - 46 - tick(i), y - 1, tick(i), 2);
        strokeBox(k, 46, 46, W - 92, H - 92, s.text, 3);
      }), 0, 0);
      lights(c, reel, s, t, [[W, 160, 620], [0, 1820, 560, 0.8]]);
      dots(c, reel, s, W - 40, 60, 400, t);
      waves(c, reel, s, t, 260);
      // A drafting cross that keeps measuring.
      const y = 330 + ((t * 90) % 1250);
      rule(c, 46, y, W - 46, y, alpha(s.accent, 0.35), 2, [14, 12]);
    },
  },
  pulse: {
    label: 'Pulse', align: 'left', anim: 'rise', cut: 'wave', kicker: 'pill', shape: 'soft', r: 34,
    effects: { glow: true, dots: true, waves: true, motif: false, eq: false, sparks: false }, music: {},
    tones: (p) => [mix(p.primary, p.ink, 0.3), mix(p.primary, p.ink, 0.66), p.primary],
    head: { size: 128, lh: 1.14, hl: (s) => ({ mode: 'pill', color: s.accent, fill: s.fill, on: s.onFill }) },
    frame(c, x, y, w, h, s) { fillBox(c, x + 26, y + 26, w, h, s.fill, w * 0.08); },
    ground(c, reel, s, t) {
      c.drawImage(still(reel, `pulse:${s.bg}`, (k) => { gradient(k, s.bg, mix(s.bg, '#000000', 0.42)); pattern(k, reel, s.text, 0.05); }), 0, 0);
      lights(c, reel, s, t, [[W * 0.95, 200, 760], [0, 1780, 620, 0.6]]);
      // A ring leaves the foot of the frame on every beat.
      c.save();
      c.strokeStyle = s.deco;
      for (let i = 0; i < 4; i++) {
        const p = ((t / reel.beat + i) % 4) / 4;
        c.globalAlpha = (1 - p) * 0.2;
        c.lineWidth = 10 * (1 - p) + 2;
        c.beginPath(); c.arc(W * 0.86, H * 0.93, 120 + p * 900, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
      dots(c, reel, s, 0, 0, 460, t);
      waves(c, reel, s, t, 300);
    },
  },
  daylight: {
    label: 'Daylight', align: 'left', anim: 'rise', cut: 'iris', kicker: 'caps', clear: 220, shape: 'circle', r: 40,
    effects: { glow: true, dots: true, waves: true, motif: false, eq: false, sparks: false }, music: {},
    tones: (p) => [mix(p.paper, '#ffffff', 0.45), mix(p.paper, p.secondary, 0.16), mix(p.paper, p.secondary, 0.3)],
    head: { size: 130, lh: 1.04, hl: (s) => ({ mode: 'color', color: s.accent }) },
    frame(c, x, y, w, h, s) { disc(c, x + w / 2 + w * 0.07, y + h / 2 - h * 0.05, w * 0.53, s.deco2); disc(c, x + w / 2, y + h / 2, w / 2 + 14, '#ffffff'); },
    ground(c, reel, s, t) {
      const { pal } = reel;
      c.drawImage(still(reel, `day:${s.bg}`, (k) => gradient(k, '#ffffff', s.bg)), 0, 0);
      // The sun climbs as the reel goes on.
      const sy = 330 - 260 * out(clamp(t / reel.duration));
      if (reel.fx.glow) glow(c, W - 70, sy, 760, pal.secondary, 0.5, false);
      disc(c, W - 70, sy, 190 + 6 * onBeat(reel, t), pal.secondary);
      c.strokeStyle = alpha(pal.secondary, 0.34);
      c.lineWidth = 4;
      for (let i = 1; i <= 4; i++) { c.beginPath(); c.arc(W - 70, sy, 190 + i * 46 + Math.sin(t * 1.2 + i) * 6, 0, Math.PI * 2); c.stroke(); }
      dots(c, reel, s, 0, H, 500, t);
      reel.horizon(c, pal.primary, 0.2);
      waves(c, reel, s, t, 250);
    },
  },
  stage: {
    label: 'Stage', align: 'center', anim: 'pop', cut: 'curtain', kicker: 'rules', shape: 'circle', r: 30, mood: 'drive', lit: true,
    effects: { glow: true, dots: false, waves: false, motif: false, eq: true, sparks: true }, music: { lead: 'saw', groove: 'straight', pad: 'saw' },
    tones: (p) => [mix(mix(p.primary, p.ink, 0.72), '#000000', 0.46), mix(mix(p.ink, p.primary, 0.2), '#000000', 0.52), mix(mix(p.primary, p.ink, 0.5), '#000000', 0.38)],
    head: { size: 122, lh: 1.08, hl: (s) => ({ mode: 'color', color: s.accent }) },
    frame(c, x, y, w, h, s) { disc(c, x + w / 2, y + h / 2, w / 2 + 12, s.accent); },
    ground(c, reel, s, t) {
      const { pal } = reel;
      const light = mix(pal.secondary, '#ffffff', 0.4);
      c.drawImage(still(reel, `stage:${s.bg}`, (k) => {
        fillBox(k, 0, 0, W, H, s.bg);
        const g = k.createLinearGradient(0, 1330, 0, H);
        g.addColorStop(0, alpha('#000000', 0));
        g.addColorStop(1, alpha('#000000', 0.5));
        k.fillStyle = g;
        k.fillRect(0, 1330, W, H - 1330);
      }), 0, 0);
      // Two beams that swing, their light on the floor.
      c.save();
      c.globalCompositeOperation = 'screen';
      for (const [x0, swing, strength] of [[180, 0.9, 0.16], [W - 180, -0.7, 0.14]]) {
        const aim = W / 2 + Math.sin(t * 0.7 + swing * 3) * 300 * swing;
        const g = c.createLinearGradient(x0, 0, aim, 1500);
        g.addColorStop(0, alpha(light, strength * 1.7));
        g.addColorStop(1, alpha(light, 0));
        c.fillStyle = g;
        c.beginPath(); c.moveTo(x0 - 26, -20); c.lineTo(x0 + 26, -20); c.lineTo(aim + 330, 1500); c.lineTo(aim - 330, 1500); c.closePath(); c.fill();
      }
      c.restore();
      lights(c, reel, s, t, [[W / 2, 880, 780, 0.9], [W / 2, 1750, 640, 0.6]]);
      dots(c, reel, s, W / 2, H, 560, t);
      waves(c, reel, s, t, 260);
    },
  },
  poster: {
    label: 'Poster', align: 'left', anim: 'slide', cut: 'wipe', kicker: 'tag', shape: 'square', r: 0, mood: 'bright', wall: true,
    effects: { glow: false, dots: false, waves: false, motif: false, eq: false, sparks: false }, music: { lead: 'square', groove: 'offbeat', pad: 'saw' },
    tones: (p) => [solid(p).bg, solid(p, p.secondary).bg, mix(solid(p).bg, p.ink, 0.2)],
    head: { size: 150, lh: 1.02, hl: (s) => ({ mode: 'color', color: s.accent }) },
    frame(c, x, y, w, h, s) { fillBox(c, x - 14, y - 14, w + 28, h + 28, s.text); },
    ground(c, reel, s, t, scene) {
      c.drawImage(still(reel, `poster:${s.bg}`, (k) => { fillBox(k, 0, 0, W, H, s.bg); pattern(k, reel, s.text, 0.07, 210); }), 0, 0);
      // Thick bars run across the foot.
      c.save();
      c.globalAlpha = 0.16;
      c.fillStyle = s.text;
      c.translate(-((t * 60) % 160), 0);
      c.beginPath();
      for (let x = -200; x < W + 400; x += 160) { c.moveTo(x, H); c.lineTo(x + 80, H); c.lineTo(x + 240, 1720); c.lineTo(x + 160, 1720); c.closePath(); }
      c.fill();
      c.restore();
      lights(c, reel, s, t, [[W, 200, 640, 0.6], [0, 1800, 560, 0.6]]);
      dots(c, reel, s, W, 120, 460, t);
      waves(c, reel, s, t, 260);
    },
  },
  photo: {
    label: 'Photo', align: 'left', anim: 'rise', cut: 'fade', kicker: 'pill', shape: 'soft', r: 26, mood: 'warm', low: true, lit: true,
    effects: { glow: false, dots: false, waves: false, motif: false, eq: false, sparks: true }, music: { lead: 'triangle', groove: 'shuffle', pad: 'soft' },
    tones: (p) => { const deep = mix(mix(p.primary, p.ink, 0.6), '#000000', 0.5); return [deep, deep, deep]; },
    head: { size: 128, lh: 1.08, hl: (s) => ({ mode: 'color', color: s.accent }) },
    frame(c, x, y, w, h) { fillBox(c, x - 12, y - 12, w + 24, h + 24, '#ffffff', w * 0.08 + 10); },
    ground(c, reel, s, t, scene) {
      const { pal, env } = reel;
      fillBox(c, 0, 0, W, H, s.bg);
      // The person on show fills the frame; any other scene stands on a photo of the place, moving slowly closer.
      const face = scene.kind === 'person_b' ? env.photos.get(scene.person.photo) : null;
      const place = face ? null : reel.place;
      const img = face ?? place;
      const k = 1.02 + 0.07 * clamp((t - scene.start) / scene.dur);
      // A face starts under the event's logo.
      const [from, until] = face ? [396, 1240] : [0, H];
      const ph = until - from;
      if (img) {
        c.save();
        c.beginPath(); c.rect(0, from, W, ph); c.clip();
        c.translate(W / 2, from + ph / 2);
        c.scale(k, k);
        drawCover(c, img, -W / 2, -ph / 2, W, ph, face ? faceFocus(img, W, ph) : reel.placeFocus);
        c.restore();
      } else c.drawImage(still(reel, 'photo:none', (x) => { gradient(x, mix(pal.primary, '#000000', 0.2), s.bg); pattern(x, reel, pal.secondary, 0.28, 220); if (!env.art.pattern) halftone(x, { cx: W, cy: 300, r: 1000, step: 40, size: 18, color: pal.secondary, strength: 0.3 }); }), 0, 0);
      // Darker where this scene's words stand.
      const shade = face ? [[0, 0], [0.42, 0], [(until - 4) / H, 1], [1, 1]] : (scene.hook ? [[0, 0.5], [0.2, 0.3], [0.32, 0.1], [0.47, 0.74], [1, 0.92]] : [[0, 0.5], [0.2, 0.62], [1, 0.8]]);
      c.drawImage(still(reel, `photo:shade:${shade}`, (x) => {
        const g = x.createLinearGradient(0, 0, 0, H);
        shade.forEach(([at, a]) => g.addColorStop(at, alpha(s.bg, a)));
        x.fillStyle = g;
        x.fillRect(0, 0, W, H);
      }), 0, 0);
      if (face) fillBox(c, 0, from - 8, W, 8, s.accent);
      lights(c, reel, s, t, [[W, 1700, 700]]);
      dots(c, reel, s, 0, H, 480, t);
      waves(c, reel, s, t, 240);
    },
  },
  minimal: {
    label: 'Minimal', align: 'left', anim: 'type', cut: 'slide', kicker: 'caps', shape: 'square', r: 0, mood: 'warm',
    effects: { glow: false, dots: false, waves: false, motif: false, eq: false, sparks: false }, music: { lead: 'sine', groove: 'straight', pad: 'soft' },
    tones: (p) => [mix(p.paper, '#ffffff', 0.86), mix(p.paper, '#ffffff', 0.86), mix(p.paper, '#ffffff', 0.86)],
    head: { size: 132, lh: 1.02, weight: 700, hl: (s) => ({ mode: 'color', color: s.accent }) },
    frame() {},
    ground(c, reel, s, t, scene) {
      fillBox(c, 0, 0, W, H, s.bg);
      lights(c, reel, s, t, [[W, 0, 620]]);
      dots(c, reel, s, W, H, 460, t, 0.7);
      waves(c, reel, s, t, 150);
      // One hairline, one dot that travels it as the reel goes on.
      if (scene.end) return;
      rule(c, SAFE.left, 1476, SAFE.right, 1476, s.line, 2);
      disc(c, SAFE.left + (SAFE.right - SAFE.left) * clamp(t / reel.duration), 1476, 10 + 3 * onBeat(reel, t), s.accent);
    },
  },
};

// Neighbouring reels take these in turn ("Its own"), so a feed of twelve isn't one look.
export const OWN_TEMPLATES = ['blueprint', 'pulse', 'daylight', 'stage', 'poster', 'photo', 'minimal'];

/** The template a reel uses: the studio's pick, else its own by its place in the list. */
export function templateOf(item) {
  if (item.template && REEL_TEMPLATES[item.template]) return item.template;
  return OWN_TEMPLATES[(item.variant ?? 0) % OWN_TEMPLATES.length];
}

// ---- Laying a scene out -------------------------------------------------------------------------

/** Where words may stand: the whole width above the column of buttons, short of it below. */
function across(center, end) {
  if (end <= SAFE.railFrom) return { x: SAFE.left, w: SAFE.right - SAFE.left };
  return center ? { x: W - SAFE.rail, w: 2 * SAFE.rail - W } : { x: SAFE.left, w: SAFE.rail - SAFE.left };
}

/** The kicker in the template's way. */
function kickerNode(ctx, text, r, y, tpl, s, at) {
  if (!text) return null;
  const mode = tpl.kicker;
  const boxed = mode === 'tag' || mode === 'pill';
  const look = { w: r.w - (boxed ? 60 : (mode === 'rules' ? 190 : tpl.clear ?? 0)), size: 40, weight: 700, track: 0.07, upper: true, balance: true, lh: 1.22, hl: false };
  const one = setText(ctx, text, { ...look, min: 35, lines: 1 });
  const t = one.over ? setText(ctx, text, { ...look, min: LABEL_MIN, lines: 2 }) : one;
  const h = t.h + (boxed ? 40 : 0);
  const pw = t.w + (boxed ? 60 : 0);
  const x = tpl.align === 'center' ? r.x + (r.w - pw) / 2 : r.x;
  return {
    x, y, w: pw, h, at, anim: tpl.anim === 'type' ? 'rise' : undefined,
    draw(c) {
      if (boxed) fillBox(c, x, y, pw, h, s.fill, mode === 'pill' ? h / 2 : 0);
      paintText(c, t, x + (boxed ? 30 : 0), y + (boxed ? 20 : 0), { color: boxed ? s.onFill : s.accent, w: t.w, align: tpl.align });
      if (mode === 'rules') for (const side of [-1, 1]) fillBox(c, x + pw / 2 + side * (pw / 2 + 55) - 33, y + h / 2 - 2, 66, 4, s.accent);
    },
  };
}

/**
 * Kicker, headline and line from `y` down (or ending at `bottom`), as nodes. The headline is as wide as the
 * place it ends at allows. Returns { nodes, h, end }.
 */
function words(ctx, reel, scene, s, { y = ROOM.top, bottom = null, middle = null, most = 700, size = null, at = 0, kicker = true, lines = 5 } = {}) {
  const { tpl } = reel;
  const center = tpl.align === 'center';
  const build = (r) => {
    const k = kicker ? kickerNode(ctx, scene.kicker, r, 0, tpl, s, at) : null;
    const line = scene.line ? setText(ctx, scene.line, { w: r.w, size: 50, min: REEL_MIN, lines: 5, weight: 500, lh: 1.32, balance: center }) : null;
    const room = most - (k ? k.h + 40 : 0) - (line ? line.h + 60 : 0);
    const text = scene.headline;
    const wall = text && tpl.wall ? wallOfType(ctx, text, r.w, room, size ?? 230) : null;
    const head = text && !wall ? setText(ctx, text, { w: r.w, h: room, size: size ?? tpl.head.size, min: 44, lines, role: 'head', weight: tpl.head.weight, lh: tpl.head.lh, track: -0.012, auto: true, balance: true }) : null;
    return { r, k, line, wall, head, h: (k ? k.h + 40 : 0) + (wall?.total ?? head?.h ?? 0) + (line ? line.h + under(head) : 0) };
  };
  // A line keeps clear of the headline's tails.
  const under = (head) => Math.max(46, (head?.size ?? 0) * 0.42);
  const top = (b) => (bottom !== null ? bottom - b.h : (middle !== null ? middle - b.h / 2 : y));
  let b = build(across(center, 0));
  if (top(b) + b.h > SAFE.railFrom) b = build(across(center, H));
  const nodes = [];
  let ty = top(b);
  if (b.k) {
    nodes.push(kickerNode(ctx, scene.kicker, b.r, ty, tpl, s, at));
    ty += b.k.h + 40;
  }
  if (b.wall) {
    // A wall of type comes in line by line.
    const { k, lines: wall } = b.wall;
    wall.forEach((l, i) => {
      const ly = ty + l.gap * k;
      nodes.push({ x: b.r.x, y: ly, w: l.w * k, h: l.h * k, at: at + 0.5 + i * 0.4, draw: (c) => { c.save(); c.translate(b.r.x, ly); c.scale(k, k); paintText(c, l, 0, 0, { color: s.text, hl: { mode: 'color', color: s.accent } }); c.restore(); } });
      ty = ly + l.h * k;
    });
  } else if (b.head) {
    nodes.push({ set: b.head, x: b.r.x, y: ty, w: b.r.w, h: b.head.h, at: at + 0.5, align: tpl.align, color: s.text, hl: tpl.head.hl(s) });
    ty += b.head.h;
  }
  if (b.line) nodes.push({ set: b.line, x: b.r.x, y: ty + under(b.head), w: b.r.w, h: b.line.h, at: at + 1.5, align: tpl.align, color: s.dark || tpl.wall ? s.text : s.muted, hl: { mode: 'color', color: s.accent } });
  return { nodes, h: b.h, start: top(b), end: top(b) + b.h, r: b.r };
}

const lowX = (center, w) => (center ? (W - w) / 2 : SAFE.left);

/** The hook: the headline large, and under it what the reel is about: its people's faces, else the topic's sign. */
function hookScene(ctx, reel, scene, s) {
  const { tpl, env } = reel;
  const center = tpl.align === 'center';
  const faces = [...new Set(reel.scenes.flatMap((sc) => (sc.person ? [sc.person] : sc.people ?? [])))];
  const logos = reel.scenes.flatMap((sc) => sc.logos ?? []);
  const w = words(ctx, reel, scene, s, { ...(tpl.low ? { bottom: ROOM.bottom } : { y: ROOM.top + 30 }), most: 600, size: tpl.wall ? 260 : tpl.head.size * 1.12 });
  const [top, bottom] = tpl.low ? [ROOM.top, w.start - 70] : [w.end + 70, ROOM.bottom];
  const room = bottom - top;
  const mid = top + room / 2;
  const nodes = [...w.nodes];
  if (faces.length > 1 || logos.length > 1) {
    if (logos.length > 1) {
      const tw = 378;
      const th = Math.min(210, (room - 30) / 2);
      logos.slice(0, 4).forEach((l, i) => {
        const [x, y] = [(center ? (W - tw * 2 - 30) / 2 : SAFE.left) + (i % 2) * (tw + 30), mid - th - 15 + Math.floor(i / 2) * (th + 30)];
        nodes.push({ x, y, w: tw, h: th, draw: (c) => plate(c, env, l, x, y, tw, th, s, tpl.r) });
      });
    } else {
      // A wall of their faces, in full rows; those with a photo first.
      const g = 16;
      const wide = center ? 780 : SAFE.rail - SAFE.left;
      const seen = [...faces].sort((a, b) => Boolean(env.photos.get(b.photo)) - Boolean(env.photos.get(a.photo)));
      const cols = Math.min(4, seen.length);
      const d = Math.min(300, (wide - g * (cols - 1)) / cols, room);
      const rows = clamp(Math.min(Math.floor(seen.length / cols), Math.floor((room + g) / (d + g))), 1, 3);
      const x0 = lowX(center, d * cols + g * (cols - 1));
      const y0 = tpl.low ? bottom - rows * (d + g) + g : mid - (rows * (d + g) - g) / 2;
      const tones = [s.fill, s.pal.ink, s.pal.primary, s.pal.secondary].filter((color) => contrast(color, s.bg) >= 1.5);
      seen.slice(0, rows * cols).forEach((p, i) => {
        const [x, y] = [x0 + (i % cols) * (d + g), y0 + Math.floor(i / cols) * (d + g)];
        nodes.push({ x, y, w: d, h: d, draw: (c) => portrait(c, env.photos.get(p.photo) ?? null, p.name, tpl.shape, x, y, d, d, s, tones[i % tones.length]) });
      });
    }
  } else if (!tpl.low || !reel.place) {
    const pw = center ? 720 : SAFE.rail - SAFE.left;
    const ph = Math.min(room, 560);
    const x = lowX(center, pw);
    const y = tpl.low ? bottom - ph : top + (room - ph) / 2;
    const name = TOPIC[reel.topic] ?? 'calendar';
    nodes.push({ x, y, w: pw, h: ph, draw: (c) => hookPicture(c, reel, s, x, y, pw, ph, name) });
  }
  // All of it stands from the first frame; the pictures breathe with the beat.
  nodes.forEach((n) => { n.still = true; if (!w.nodes.includes(n)) { n.pulse = 0.018; n.push = 0.03; } });
  return nodes;
}

/** The place the event is at, with the topic's sign on its corner; without artwork the sign alone, large. */
function hookPicture(c, reel, s, x, y, w, h, name) {
  const { tpl, pal, env: { art } } = reel;
  const r = tpl.r * 1.3;
  const seen = [pal.primary, pal.secondary, pal.ink].find((color) => contrast(color, s.bg) >= 1.5) ?? s.fill;
  const on = surface(pal, seen);
  c.save();
  box(c, x, y, w, h, r);
  c.clip();
  fillBox(c, x, y, w, h, on.bg);
  if (reel.place) drawCover(c, reel.place, x, y, w, h, reel.placeFocus);
  else if (art.illustration) {
    halftone(c, { cx: x + w, cy: y, r: h * 1.1, step: 34, size: 16, color: on.text, strength: 0.24 });
    const { width, height } = art.illustration;
    const ih = Math.max(h * 0.62, (w * height) / width);
    const iw = (ih * width) / height;
    c.drawImage(tint(art.illustration, on.text), x + (w - iw) / 2, y + h - Math.min(ih, h * 0.9), iw, ih);
  } else {
    if (art.pattern) fillWithPattern(c, art.pattern, on.text, x, y, w, h, 190, 0.18);
    else halftone(c, { cx: x + w, cy: y + h, r: w * 0.9, step: 36, size: 18, color: on.text, strength: 0.28 });
    icon(c, name, x + w / 2, y + h / 2, h * 0.6, on.text, 1.3);
  }
  c.restore();
  if (!reel.place && !art.illustration) return;
  const d = 170;
  const [bx, by] = [x + w - d * 0.86, y - d * 0.3];
  const chip = surface(pal, [pal.secondary, pal.primary, '#ffffff'].find((color) => color !== seen && contrast(color, s.bg) >= 1.4) ?? '#ffffff');
  if (tpl.shape === 'circle') disc(c, bx + d / 2, by + d / 2, d / 2, chip.bg);
  else fillBox(c, bx, by, d, d, chip.bg, r * 0.8);
  icon(c, name, bx + d / 2, by + d / 2, d * 0.56, chip.text, 2);
}

/** A sponsor's logo on the ground it wants, its name when there is none. */
function plate(c, env, l, x, y, w, h, s, r) {
  const img = env.photos.get(l.logo) ?? null;
  const look = logoLook(img);
  shadowed(c, { y: 12, blur: 36, color: 'rgba(10,14,30,0.22)' }, () => fillBox(c, x, y, w, h, img ? logoGround(look, s.pal.ink, '#ffffff') : '#ffffff', r));
  if (look.img) {
    const pad = Math.min(w, h) * 0.15;
    drawContain(c, look.img, x + pad, y + pad, w - 2 * pad, h - 2 * pad);
  } else {
    const on = surface(s.pal, '#ffffff');
    const t = setText(c, l.name, { w: w * 0.84, h: h * 0.8, size: Math.min(84, h * 0.34), min: REEL_MIN, lines: 3, role: 'head', lh: 1.08, hl: false });
    paintText(c, t, x + w * 0.08, y + (h - t.h) / 2, { color: on.text, w: w * 0.84, align: 'center' });
  }
}

function personScene(ctx, reel, scene, s) {
  const { tpl, env } = reel;
  const center = tpl.align === 'center';
  const { person, index = 0 } = scene;
  const img = env.photos.get(person.photo) ?? null;
  const r = across(center, H);
  const name = setText(ctx, person.name, { w: r.w, h: 300, size: 112, min: 48, lines: 3, role: 'head', lh: 1.02, upper: tpl.wall, track: -0.012, balance: true, hl: false });
  const meta = person.meta ? setText(ctx, person.meta, { w: r.w, h: 250, size: 50, min: REEL_MIN, lines: 5, weight: 600, lh: 1.26, balance: center }) : null;
  const k = kickerNode(ctx, scene.kicker, r, 0, tpl, s, 0);
  const textH = k.h + 38 + name.h + (meta ? meta.h + 46 : 0);
  const nodes = [];
  let y = ROOM.bottom - textH;
  if (!(tpl.low && img)) {
    // As large as the words leave room for; every other one on the other side.
    const side = clamp(ROOM.bottom - textH - 80 - ROOM.top, 400, 700);
    const px = center ? (W - side) / 2 : (index % 2 ? SAFE.right - side - 20 : SAFE.left + 14);
    const py = ROOM.top + 10 + Math.max(0, (y - 70 - ROOM.top - side) / 2);
    nodes.push({ x: px, y: py, w: side, h: side, at: 0, from: index % 2 ? -1 : 1, push: 0.03, draw: (c) => { tpl.frame(c, px, py, side, side, s); portrait(c, img, person.name, tpl.shape, px, py, side, side, s, s.fill === s.deco2 ? s.deco : undefined); } });
    y = Math.min(y, py + side + 62);
  }
  nodes.push(kickerNode(ctx, scene.kicker, r, y, tpl, s, 1));
  y += k.h + 38;
  nodes.push({ set: name, x: r.x, y, w: r.w, h: name.h, at: 1.5, align: tpl.align, color: s.text });
  if (meta) nodes.push({ set: meta, x: r.x, y: y + name.h + 46, w: r.w, h: meta.h, at: 2.5, align: tpl.align, color: s.dark || tpl.wall ? s.text : s.accent });
  return nodes;
}

/** A talk on its card: its time, its title whole, who gives it. */
function talkNode(ctx, reel, r, s, w, most) {
  const { tpl } = reel;
  const ground = s.dark ? '#ffffff' : mix(s.bg, '#ffffff', 0.9);
  const cs = surface(s.pal, ground);
  const iw = w - 112;
  const time = r.time ? setText(ctx, r.time, { w: iw, size: 52, min: REEL_MIN, lines: 1, weight: 700 }) : null;
  const meta = r.meta ? setText(ctx, r.meta, { w: iw, size: 44, min: REEL_MIN, lines: 4, weight: 600, lh: 1.26 }) : null;
  const title = setText(ctx, r.title, { w: iw, h: most - 120 - (time ? 130 : 0) - (meta ? meta.h + 40 : 0), size: 82, min: REEL_MIN, lines: 8, role: 'head', lh: 1.1, balance: false, hl: false });
  const h = 112 + (time ? time.h + 44 + 40 : 0) + title.h + (meta ? meta.h + 40 : 0);
  return {
    w, h,
    draw(c, x, y) {
      shadowed(c, { y: 18, blur: 54, color: 'rgba(10,14,30,0.24)' }, () => fillBox(c, x, y, w, h, ground, tpl.r));
      if (!tpl.r) strokeBox(c, x, y, w, h, cs.text, 4);
      let ty = y + 56;
      if (time) {
        fillBox(c, x + 56, ty, time.w + 56, time.h + 44, cs.fill, tpl.r ? (time.h + 44) / 2 : 0);
        paintText(c, time, x + 84, ty + 22, { color: cs.onFill });
        ty += time.h + 84;
      }
      ty = paintText(c, title, x + 56, ty, { color: cs.text });
      if (meta) paintText(c, meta, x + 56, ty + 40, { color: cs.accent });
    },
  };
}

/** Something measured ({ w, h, draw(c, x, y, p) }) as a node, centred between `top` and `bottom`. */
function placed(item, center, top, bottom, at, live = false) {
  const x = lowX(center, item.w);
  const y = top + Math.max(0, (bottom - top - item.h) * 0.42);
  return { x, y, w: item.w, h: item.h, at, push: 0.02, ...(live ? { live: (c, p) => item.draw(c, x, y, p) } : { draw: (c) => item.draw(c, x, y, 1) }) };
}

function factScene(ctx, reel, scene, s) {
  const { tpl, env } = reel;
  const center = tpl.align === 'center';
  const wide = center ? 780 : SAFE.rail - SAFE.left;
  env.s = s;
  const nodes = [];
  let bottom = ROOM.bottom;
  if (scene.share) {
    const r = { x: lowX(center, wide), w: wide };
    const pill = sharePill(ctx, scene.share, r.w, s, tpl.align, tpl.r);
    const y = bottom - pill.h;
    // The nudge comes in halfway, once the date is read.
    nodes.push({ x: r.x, y, w: r.w, h: pill.h, at: Math.max(4, Math.round(scene.beats * 0.9)), draw: (c) => pill.draw(c, r.x, y) });
    bottom = y - 46;
  }
  if (scene.kind === 'person_b') return personScene(ctx, reel, scene, s);
  if (scene.prop && PROPS[scene.prop]) {
    const says = scene.prop === 'bubbles';
    // The bubbles say the headline themselves; the phone shows what the line tells.
    const told = { ...scene, ...(says ? { headline: null, line: null } : (scene.prop === 'phone' ? { line: null } : {})) };
    const head = words(ctx, reel, told, s, { most: scene.prop === 'phone' || (tpl.wall && scene.kind === 'when') ? 300 : 430, size: tpl.wall ? 150 : 104, lines: 4 });
    const item = PROPS[scene.prop](ctx, env, scene, wide, bottom - head.end - (scene.prop === 'clipboard' ? 96 : 56));
    const node = placed(item, center, head.end + (scene.prop === 'clipboard' ? 96 : 56), bottom, 2, true);
    // A list is ticked, and the app's screen filled, one line at a time for as long as the scene has.
    if (scene.prop === 'clipboard' || scene.prop === 'phone') {
      node.run = clamp(scene.dur - 2 * reel.beat - 1, MOTION.prop, 5);
      node.marks = [0.3, 0.55, 0.8];
    }
    return [...nodes, ...head.nodes, node];
  }
  if (scene.kind === 'volunteers_3') {
    const head = words(ctx, reel, scene, s, { most: 300, size: tpl.wall ? 120 : 92, lines: 2 });
    // One under the other: a face, the name large beside it, all names the same size.
    const n = scene.people.length;
    const x = lowX(center, wide);
    const room = ROOM.bottom - head.end - 60;
    const d = Math.min(n > 1 ? 300 : 380, (room - 40 * (n - 1)) / n);
    const set = (p, size) => setText(ctx, p.name, { w: wide - d - 48, h: d, size, min: REEL_MIN, lines: 4, role: 'head', lh: 1.08, upper: tpl.wall, balance: false, hl: false });
    const size = Math.min(...scene.people.map((p) => set(p, 84).size));
    const top = head.end + 50 + Math.max(0, (room - n * d - 40 * (n - 1)) / 2);
    // The next one comes in as the last one is read.
    const step = Math.max(1.5, scene.beats / n);
    scene.people.forEach((p, i) => {
      const y = top + i * (d + 40);
      const name = set(p, size);
      nodes.push({ x, y, w: d, h: d, at: 1 + i * step, push: 0.03, draw: (c) => portrait(c, env.photos.get(p.photo) ?? null, p.name, tpl.shape, x, y, d, d, s, s.fill === s.deco2 ? s.deco : undefined) });
      nodes.push({ set: name, x: x + d + 48, y: y + (d - name.h) / 2, w: wide - d - 48, h: name.h, at: 1.5 + i * step, align: 'left', color: s.text });
    });
    return [...head.nodes, ...nodes];
  }
  if (scene.kind === 'logos') {
    const head = words(ctx, reel, { kicker: scene.kicker }, s, {});
    const w = center ? 720 : wide;
    const x = lowX(center, w);
    const parts = scene.logos.map((l) => ({ l, name: setText(ctx, l.name, { w, size: 52, min: REEL_MIN, lines: 2, weight: 700, lh: 1.14, balance: true }), tier: l.tier ? setText(ctx, l.tier, { w, size: 40, min: LABEL_MIN, lines: 1, weight: 600 }) : null }));
    const under = (p) => 28 + p.name.h + (p.tier ? p.tier.h + 18 : 0);
    const ph = clamp((ROOM.bottom - 20 - head.end - 50 - 62 - parts.reduce((n, p) => n + under(p), 0)) / parts.length, 220, 360);
    const each = (p) => ph + under(p);
    const total = parts.reduce((n, p) => n + each(p), 0) + 62 * (parts.length - 1);
    let y = head.end + 50 + Math.max(0, (ROOM.bottom - head.end - 50 - total) / 2);
    parts.forEach((p, i) => {
      const top = y;
      nodes.push({ x, y: top, w, h: ph, at: 1 + i * 2, from: i % 2 ? -1 : 1, push: 0.02, draw: (c) => plate(c, env, p.l, x, top, w, ph, s, tpl.r) });
      nodes.push({ set: p.name, x, y: top + ph + 28, w, h: p.name.h, at: 1.5 + i * 2, align: tpl.align, color: s.text });
      if (p.tier) nodes.push({ set: p.tier, x, y: top + ph + 28 + p.name.h + 18, w, h: p.tier.h, at: 2 + i * 2, align: tpl.align, color: s.dark || tpl.wall ? s.text : s.accent });
      y += each(p) + 62;
    });
    return [...head.nodes, ...nodes];
  }
  if (scene.kind === 'rows') {
    const head = words(ctx, reel, scene, s, { most: 420, size: tpl.wall ? 150 : 100, lines: 3 });
    return [...nodes, ...head.nodes, placed(talkNode(ctx, reel, scene.rows[0], s, wide, bottom - head.end - 80), center, head.end + 60, bottom, 2)];
  }
  if (scene.kind === 'number' || scene.kind === 'point') {
    const giant = scene.kind === 'number';
    const n = setText(ctx, scene.number, { w: giant ? 900 : 610, size: giant ? 500 : 310, min: 90, lines: 1, role: 'head', hl: false });
    const target = giant ? Number(scene.number.replace(/\D/g, '')) : 0;
    const r = across(center, 0);
    const kick = kickerNode(ctx, scene.kicker, r, 0, tpl, s, 0);
    const most = ROOM.bottom - ROOM.top - kick.h - 60 - n.h - 64;
    const head = (y) => words(ctx, reel, scene, s, { y, most, size: tpl.wall ? 220 : tpl.head.size * 1.3, at: 1.5, kicker: false });
    const h = kick.h + 60 + n.h + 64 + head(1100).h;
    let y = ROOM.top + Math.max(0, (ROOM.bottom - ROOM.top - h) * (tpl.low ? 0.9 : 0.46));
    nodes.push(kickerNode(ctx, scene.kicker, r, y, tpl, s, 0));
    y += kick.h + 60;
    const ny = y;
    const nx = center ? (W - n.w) / 2 : SAFE.left;
    nodes.push({
      x: nx, y: ny, w: n.w, h: n.h, at: 0.5, anim: 'pop', always: scene.prop === 'radar', run: MOTION.count, marks: [1],
      live(c, p, t) {
        if (scene.prop === 'radar') radar(c, nx + n.w / 2, ny + n.h / 2, Math.max(n.w, n.h) * 0.62, s.accent, t, reel.beat);
        // A count runs up to its number.
        const now = giant && target > 3 && p < 1 ? setText(c, String(Math.max(1, Math.round(target * out(p)))), { w: 900, size: n.size, min: 90, lines: 1, role: 'head', hl: false }) : n;
        paintText(c, now, center ? nx + (n.w - now.w) / 2 : nx, ny, { color: s.accent });
      },
    });
    if (!giant) {
      const d = 210;
      const dx = center ? null : SAFE.left + Math.max(n.w + 60, 380);
      if (dx && dx + d < SAFE.right) nodes.push({ x: dx, y: ny + (n.h - d) / 2, w: d, h: d, at: 1, anim: 'pop', draw: (c) => { if (tpl.shape === 'circle') disc(c, dx + d / 2, ny + n.h / 2, d / 2, s.fill); else fillBox(c, dx, ny + (n.h - d) / 2, d, d, s.fill, tpl.r); icon(c, scene.icon ?? 'check', dx + d / 2, ny + n.h / 2, d * 0.54, s.onFill, 1.9); } });
    }
    return [...nodes, ...head(y + n.h + 64).nodes];
  }
  return [...nodes, ...words(ctx, reel, scene, s, { middle: tpl.low ? 1180 : (ROOM.top + bottom) / 2 - 60, most: bottom - ROOM.top }).nodes];
}

/** CampBuddy at the top, what it does for you, the QR, WPSimplified at the foot. */
function endScene(ctx, reel, scene, s) {
  const { kit, tpl } = reel;
  const nodes = [];
  const white = surface(s.pal, '#ffffff');
  const logo = (img, y, h, at) => {
    if (!img) return;
    const w = (img.width / img.height) * h;
    const [x, pw, ph] = [(W - w) / 2 - 44, w + 88, h + 48];
    nodes.push({ x, y, w: pw, h: ph, at, still: true, draw: (c) => { fillBox(c, x, y, pw, ph, '#ffffff', tpl.r ? 28 : 0); if (!s.dark) strokeBox(c, x, y, pw, ph, s.line, 2, tpl.r ? 28 : 0); drawContain(c, img, x + 44, y + 24, w, h); } });
  };
  logo(reel.campbuddy, SAFE.top, 104, 0);
  logo(reel.wps, SAFE.bottom - 116, 68, 0);
  const center = { ...reel, tpl: { ...tpl, align: 'center', kicker: 'caps' } };
  const head = words(ctx, center, { headline: scene.headline, line: scene.line }, s, { y: SAFE.top + 152 + 56, most: tpl.wall ? 400 : 470, size: tpl.wall ? 140 : 104, lines: 4, kicker: false });
  nodes.push(...head.nodes);
  const url = setText(ctx, 'campbuddy.club', { w: 600, size: 44, min: REEL_MIN, lines: 1, weight: 700 });
  const foot = SAFE.bottom - 116 - 36;
  const pillH = 92;
  // The code on its card (22 px round it), then the address, evenly between the words and the foot.
  const q = clamp(foot - head.end - pillH - 44 - 36 - 44, 260, 440);
  const gap = Math.max(26, (foot - head.end - q - 44 - pillH) / 3);
  const y = head.end + gap + 22 + 6;
  const x = (W - q) / 2;
  nodes.push({
    x: x - 26, y: y - 26, w: q + 52, h: q + 52, at: 1.5,
    draw(c) {
      shadowed(c, { y: 14, blur: 44, color: 'rgba(10,14,30,0.24)' }, () => fillBox(c, x - 22, y - 22, q + 44, q + 44, '#ffffff', tpl.r ? 34 : 0));
      strokeBox(c, x - 22, y - 22, q + 44, q + 44, s.line, 2, tpl.r ? 34 : 0);
      drawQr(c, cardQr(kit, `reel-${scene.utm}`), x, y, q, '#111827', '#ffffff');
    },
  });
  // Later in the scene a frame draws itself round the code: look here. The code itself holds still, so a phone can read it.
  const [fx, fy, side, fr] = [x - 22, y - 22, q + 44, tpl.r ? 34 : 0];
  nodes.push({
    x: fx - 10, y: fy - 10, w: side + 20, h: side + 20, at: Math.round(scene.beats * 1.15), anim: 'type', run: 0.6, marks: [],
    live(c, p) {
      c.save();
      box(c, fx, fy, side, side, fr);
      c.strokeStyle = s.fill;
      c.lineWidth = 10;
      c.setLineDash([side * 4 * out(p) + 1, side * 4]);
      c.stroke();
      c.restore();
    },
  });
  const pw = url.w + 150;
  const [px, py] = [(W - pw) / 2, Math.min(foot - pillH, y + q + 22 + gap)];
  nodes.push({ x: px, y: py, w: pw, h: pillH, at: Math.max(3, Math.round(scene.beats * 0.6)), draw: (c) => { fillBox(c, px, py, pw, pillH, '#ffffff', tpl.r ? pillH / 2 : 0); strokeBox(c, px, py, pw, pillH, s.line, 2, tpl.r ? pillH / 2 : 0); icon(c, 'globe', px + 58, py + pillH / 2, 44, white.accent, 2.2); paintText(c, url, px + 98, py + (pillH - url.h) / 2, { color: white.text }); } });
  return nodes;
}

// ---- The frame ---------------------------------------------------------------------------------------

/** The event's logo and the brands' lockup, drawn once per ground. */
function brand(c, reel, s) {
  const layer = still(reel, `brand:${s.bg}`, (k) => {
    const { env } = reel;
    const on = reel.template === 'photo' ? { plate: 18 } : {};
    eventLogo(k, env, 240, SAFE.top, W - 480, LOGO_H, s, { align: 'center', ...on });
    const h = plated(s) ? 124 : 90;
    lockup(k, env, W / 2, SAFE.bottom - 6 - h, h, s, { align: 'center', r: 14 });
  });
  for (const [y, h] of [[SAFE.top - 20, LOGO_H + 40], [SAFE.bottom - 150, 160]]) c.drawImage(layer, 0, y, W, h, 0, y, W, h);
}

/** The reel's progress as a border round the frame, from the top-left corner clockwise. */
let track = null;
function border(c, reel, time, s) {
  const [a, b, r] = [22, 22, 56];
  if (!track) {
    const path = new Path2D();
    path.moveTo(a + r, b);
    path.lineTo(W - a - r, b); path.arcTo(W - a, b, W - a, b + r, r);
    path.lineTo(W - a, H - b - r); path.arcTo(W - a, H - b, W - a - r, H - b, r);
    path.lineTo(a + r, H - b); path.arcTo(a, H - b, a, H - b - r, r);
    path.lineTo(a, b + r); path.arcTo(a, b, a + r, b, r);
    track = { path, length: 2 * (W - 2 * a - 2 * r) + 2 * (H - 2 * b - 2 * r) + 2 * Math.PI * r };
  }
  c.save();
  c.lineCap = 'round';
  c.lineWidth = reel.template === 'minimal' ? 7 : 15;
  c.strokeStyle = alpha(s.text, 0.16);
  c.stroke(track.path);
  const p = clamp(time / Math.max(0.001, reel.duration));
  if (p > 0) {
    c.setLineDash([track.length * p, track.length + 10]);
    c.strokeStyle = s.accent;
    c.stroke(track.path);
  }
  c.restore();
}

/** The template's own cut into a scene, on the beat: `q` 0 → 1 over its first quarter second. */
function cutOver(c, reel, s, q) {
  const { pal, tpl } = reel;
  const e = out(q);
  c.save();
  if (tpl.cut === 'curtain') {
    // A stage's curtain parts.
    for (const side of [0, 1]) {
      const x = side ? W / 2 + (W / 2) * e : -(W / 2) * e;
      fillBox(c, x, 0, W / 2, H, mix(pal.primary, '#000000', 0.45));
      fillBox(c, side ? x : x + W / 2 - 12, 0, 12, H, pal.secondary);
    }
  }
  else if (tpl.cut === 'fade') fillBox(c, 0, 0, W, H, alpha(s.bg, 0.85 * (1 - q)));
  else if (tpl.cut === 'wipe') {
    fillBox(c, W * e, 0, W, H, pal.secondary);
    fillBox(c, W * Math.min(1, e * 1.3), 0, W, H, pal.ink);
  } else if (tpl.cut === 'sweep') {
    fillBox(c, W * e, 0, W, H, mix(pal.primary, pal.ink, 0.3));
    fillBox(c, W * e - 10, 0, 10, H, pal.secondary);
  } else if (tpl.cut === 'iris') {
    // The new day opens from the sun.
    c.beginPath();
    c.rect(0, 0, W, H);
    c.arc(W - 70, 200, 40 + e * 2300, 0, Math.PI * 2, true);
    c.fillStyle = pal.secondary;
    c.fill('evenodd');
  } else if (tpl.cut === 'wave') {
    for (const [lead, color] of [[1.25, pal.secondary], [1, mix(pal.primary, pal.ink, 0.5)]]) {
      const x = W * 1.1 * Math.min(1.1, e * lead);
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(W + 10, 0);
      for (let y = 0; y <= H; y += 40) c.lineTo(x + Math.sin(y * 0.008 + e * 4) * 46, y);
      c.lineTo(W + 10, H);
      c.closePath();
      c.fill();
    }
  }
  c.restore();
}

/** One frame of a reel, at `time` seconds. Its last moment dissolves into its first frame, so it loops without a jump. */
export function drawFrame(ctx, reel, time) {
  paintFrame(ctx, reel, time);
  const q = clamp((time - (reel.duration - MOTION.loop)) / MOTION.loop);
  if (!q) return;
  ctx.save();
  ctx.globalAlpha = q;
  ctx.drawImage(still(reel, 'first', (k) => paintFrame(k, reel, 0)), 0, 0);
  ctx.restore();
}

function paintFrame(ctx, reel, time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingQuality = 'high';
  const index = Math.max(0, reel.scenes.findLastIndex((s) => s.start <= time + 1e-6));
  const scene = reel.scenes[index];
  const t = time - scene.start;
  const { tpl, fx } = reel;
  const s = scene.surface;
  tpl.ground(ctx, reel, s, time, scene);
  if (fx.motif) topicMotif(ctx, TOPIC[reel.topic] ?? 'calendar', W, H, s.text, time);
  if (fx.eq) equaliser(ctx, { x: 0, y: H, w: W, h: 250, colors: [s.deco, s.deco2], t: time, pulse: onBeat(reel, time), strength: s.dark ? 0.55 : 0.4 });
  if (fx.sparks) sparks(ctx, { W, H, colors: s.dark ? [s.deco, '#ffffff'] : [s.deco, s.deco2], t: time, seed: reel.seed, strength: 0.5 });
  const q = clamp(0.18 + t / 0.3);
  ctx.save();
  if (scene.cut && tpl.cut === 'slide' && q < 1) ctx.translate((1 - out(q)) * 160, 0);
  scene.nodes.forEach((n) => drawNode(ctx, n, t, reel, scene));
  ctx.restore();
  if (scene.cut && q < 1) cutOver(ctx, reel, s, q);
  if (!scene.end) brand(ctx, reel, s);
  border(ctx, reel, time, s);
}

// ---- Getting a reel ready ---------------------------------------------------------------------------------

let ruler = null;

/** A reel ready to draw: its scenes laid out, its pictures loaded, every scene whole beats long enough to read. */
export async function prepare(item, kit, colors) {
  const spec = item.build();
  const pal = designPalette(colors);
  const template = templateOf(item);
  const tpl = REEL_TEMPLATES[template];
  const variant = item.variant ?? 0;
  const seed = (kit.event.seed >>> 0) + variant * 7919;
  const [logo, brands, campbuddy, wps] = await Promise.all([loadRemote(kit, kit.event.logo || kit.event.mark), brandLockup(), loadImage('/media/logo-wordmark.png'), loadImage('/media/wpsimplified-logo.png')]);
  const art = artSet(variant);
  const photos = new Map();
  const env = { f: { u: 1.4, kind: 'story', W, H }, kit, pal, art, photos, logo, lockup: brands, scale: 1 };
  const mood = item.moodOverride || (item.mood === 'soft' ? 'soft' : tpl.mood ?? ['bright', 'drive', 'warm'][(variant + ((kit.event.seed >>> 0) % 3)) % 3]);
  const sound = { ...soundOf(variant, kit.event.seed), ...tpl.music };
  const bpm = reelBpm(MOODS[mood] ?? MOODS.bright, sound);
  const reel = {
    item, kit, pal, env, template, tpl, seed, mood, sound, bpm, photos,
    beat: 60 / bpm,
    topic: spec.content?.key ?? spec.utm,
    anim: REEL_ANIMS[item.anim] ? item.anim : tpl.anim,
    fx: { ...tpl.effects, ...(item.effects ?? {}) },
    campbuddy, wps, layers: new Map(),
    place: art.photo ? duotone(art.photo, mix(pal.primary, '#000000', 0.6), mix(pal.paper, '#ffffff', 0.2), 1.4) : null,
    placeFocus: art.photo ? focusOf(art.photo) : null,
  };
  reel.horizon = (c, color, strength) => {
    const key = `horizon:${color}`;
    if (!art.illustration) return;
    c.drawImage(still(reel, key, (k) => { const h = Math.min(420, W / (art.illustration.width / art.illustration.height)); const w = h * (art.illustration.width / art.illustration.height); k.globalAlpha = strength; k.drawImage(tint(art.illustration, color), (W - w) / 2, H - h, w, h); }), 0, 0);
  };
  reel.scenes = reelScenes(kit, spec, { hook: item.hook ?? '', variant });
  // "Photos and logos" off: faces become initials, logos their names.
  const wanted = item.noPictures ? [] : [...new Set(reel.scenes.flatMap((sc) => sc.pictures))];
  const loaded = await Promise.all(wanted.map((url) => loadRemote(kit, url)));
  wanted.forEach((url, i) => photos.set(url, loaded[i]));

  let start = 0;
  for (const sc of reel.scenes) {
    const need = Math.ceil((PACE.word * sc.count + PACE.scene) / reel.beat - 1e-6);
    sc.beats = sc.hook ? Math.min(Math.max(sc.beats, need), Math.floor(PACE.hook / reel.beat)) : Math.max(sc.beats, need);
    sc.start = start;
    sc.dur = sc.beats * reel.beat;
    start += sc.dur;
  }
  reel.duration = start;
  // The template's own cut opens the topic and the date slide; every other cut is a hard one.
  reel.scenes.forEach((sc, i) => { sc.cut = !sc.end && (i === 1 || (i > 1 && sc.kind === 'when')); });
  ruler ??= document.createElement('canvas').getContext('2d');
  const tones = tpl.tones(pal);
  for (const sc of reel.scenes) {
    const ground = surface(pal, tones[sc.tone]);
    // Over beams and photos the accent is lighter still.
    sc.surface = tpl.lit ? { ...ground, accent: toned(ground.accent, ground.bg, 8.5) } : ground;
    sc.nodes = (sc.hook ? hookScene : (sc.end ? endScene : factScene))(ruler, reel, sc, sc.surface);
    keepMoving(reel, sc);
  }
  return reel;
}

/** A cut-out drawing in one colour. */
function tint(img, color) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}
