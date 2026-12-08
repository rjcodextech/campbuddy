// The studio's procedural effects, the same switches for every template: Glow,
// Dots and Waves (posts, people cards, reels), and Topic motif, Equaliser and
// Sparks (reels). All are drawn under the words, from the card's own colours, at
// a strength that never costs a word its contrast. `t` (seconds) makes them drift.

import { alpha, hexToRgb, luminance, mix, seeded } from './color.js';
import { icon, scaleOf } from './shapes.js';

const glows = new Map();

/** A soft round light as a small sprite, scaled up when drawn (a gradient per frame is what makes a preview stutter). */
function glowSprite(color) {
  let c = glows.get(color);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    // An eased falloff: a straight one shows its edge on a flat ground.
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, alpha(color, (1 - i / 8) ** 2.2));
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    if (glows.size > 40) glows.clear();
    glows.set(color, c);
  }
  return c;
}

export function glow(ctx, x, y, r, color, strength, dark) {
  // A dark colour on paper is a smudge, not a light: its paler tone glows.
  if (!dark && luminance(hexToRgb(color)) < 0.14) color = mix(color, '#ffffff', 0.5);
  ctx.save();
  ctx.globalAlpha *= strength;
  if (dark) ctx.globalCompositeOperation = 'screen';
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** Halftone: a dot grid whose dots shrink to nothing away from (cx, cy). */
export function halftone(ctx, { cx, cy, r, step = 30, size = 8, color, strength = 0.2, clip = null, t = 0 }) {
  ctx.save();
  if (clip) { ctx.beginPath(); ctx.rect(...clip); ctx.clip(); }
  ctx.globalAlpha *= strength;
  ctx.fillStyle = color;
  ctx.beginPath();
  const n = Math.ceil(r / step);
  const breathe = 1 + Math.sin(t * 0.9) * 0.05;
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = cx + (i + (j % 2 ? 0.5 : 0)) * step;
      const y = cy + j * step * 0.87;
      const k = 1 - Math.hypot(x - cx, y - cy) / (r * breathe);
      const q = size * Math.min(1, k * 1.5) * 0.5;
      if (q < 0.6) continue;
      ctx.moveTo(x + q, y);
      ctx.arc(x, y, q, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.restore();
}

/**
 * Waves along an edge ('bottom', 'top', 'left', 'right') of the box [x, y, w, h]: layers of colour, each a little
 * shallower, so they deepen toward the edge. Filled, never lines: a line through words reads as a strike.
 */
export function contours(ctx, { area, edge = 'bottom', depth = 160, lines = 4, colors, strength = 0.35, t = 0, seed = 1 }) {
  const [x, y, w, h] = area;
  const flat = edge === 'bottom' || edge === 'top';
  const len = flat ? w : h;
  const phase = seeded(seed)() * 6;
  const at = (d, off) => (flat ? [x + d, edge === 'bottom' ? y + h - off : y + off] : [edge === 'right' ? x + w - off : x + off, y + d]);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha *= strength * 0.34;
  for (let i = 0; i < lines; i++) {
    const base = depth * (1 - i / lines);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(...at(0, 0));
    for (let d = 0; d <= len + 24; d += 24) ctx.lineTo(...at(d, base + Math.sin((d / len) * Math.PI * 2.2 + phase + i * 0.9 + t * 0.6) * depth * 0.16 + Math.sin((d / len) * Math.PI * 4.6 + i * 0.6 - t * 0.35) * depth * 0.05));
    ctx.lineTo(...at(len + 24, 0));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * A ground's three effects at once. `fx` = the switches; `at` says where this template wants them:
 * { glow: [[x, y, r, strength?], …], dots: [cx, cy, r], waves: { area, edge, depth } } (a part left out isn't drawn).
 */
export function groundEffects(ctx, s, fx, at, { t = 0, seed = 1 } = {}) {
  const colors = [s.deco, s.deco2];
  if (fx.glow !== false && at.glow) {
    at.glow.forEach(([x, y, r, strength = 1], i) => glow(ctx, x + Math.sin(t * 0.35 + i * 2) * r * 0.07, y + Math.cos(t * 0.28 + i) * r * 0.06, r, colors[(i + 1) % 2], (s.dark ? 0.42 : 0.26) * strength, s.dark));
  }
  if (fx.dots !== false && at.dots) {
    const [cx, cy, r, strength = 1] = at.dots;
    halftone(ctx, { cx, cy, r, step: Math.max(22, r / 15), size: Math.max(9, r / 34), color: s.dark ? s.text : s.deco, strength: (s.dark ? 0.16 : 0.2) * strength, t });
  }
  if (fx.waves !== false && at.waves) contours(ctx, { colors: s.dark ? [s.deco, s.text] : colors, strength: s.dark ? 0.4 : 0.34, ...at.waves, t, seed });
}

/** The reel's topic as one large, faint line icon, drifting behind the words. */
export function topicMotif(ctx, name, W, H, color, t) {
  ctx.save();
  ctx.globalAlpha *= 0.09;
  ctx.translate(W * 0.7 + Math.sin(t * 0.35) * 30, H * 0.3 + Math.cos(t * 0.28) * 26);
  ctx.rotate(-0.16 + Math.sin(t * 0.2) * 0.04);
  icon(ctx, name, 0, 0, 720, color, 1.1);
  ctx.restore();
}

/** Bars along the foot that jump on the beat: `pulse` is 1 on the beat, 0 by the next. */
export function equaliser(ctx, { x, y, w, h, colors, t, pulse, seed = 3, strength = 0.5 }) {
  const rnd = seeded(seed);
  const n = 28;
  const bw = w / n;
  ctx.save();
  ctx.globalAlpha *= strength;
  for (let i = 0; i < n; i++) {
    const r = rnd();
    const level = 0.16 + 0.34 * (0.5 + 0.5 * Math.sin(t * (2.2 + r * 3) + r * 9)) + 0.5 * pulse * (0.35 + 0.65 * r);
    ctx.fillStyle = colors[i % colors.length];
    const bh = h * Math.min(1, level);
    ctx.fillRect(x + i * bw + bw * 0.18, y - bh, bw * 0.64, bh);
  }
  ctx.restore();
}

/** Small lights drifting up the frame. */
export function sparks(ctx, { W, H, colors, t, seed = 5, count = 26, strength = 0.6 }) {
  const rnd = seeded(seed);
  ctx.save();
  const a = ctx.globalAlpha;
  for (let i = 0; i < count; i++) {
    const [x0, y0, r, v, p] = [rnd() * W, rnd() * H, 3 + rnd() * 8, 30 + rnd() * 70, rnd() * 6];
    const y = (((y0 - t * v) % H) + H) % H;
    ctx.globalAlpha = a * strength * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + p)));
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(x0 + Math.sin(t * 0.8 + p) * 22, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Graph paper: fine lines, a stronger one every fifth. Hairlines stay on whole pixels, so they are crisp. */
export function graphPaper(ctx, W, H, color, step = 27, t = 0) {
  const k = scaleOf(ctx);
  const snap = (v) => Math.round(v * k) / k;
  const off = (t * 6) % (step * 5);
  ctx.save();
  for (const [major, strength, width] of [[false, 0.07, 1], [true, 0.15, 1.5]]) {
    ctx.strokeStyle = alpha(color, strength);
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = -5, x = -5 * step - off + step * 5; x <= W + step; i++, x = i * step - off + step * 5) {
      if ((((i % 5) + 5) % 5 === 0) !== major || x < 0) continue;
      ctx.moveTo(snap(x), 0); ctx.lineTo(snap(x), H);
    }
    for (let j = 0; j * step <= H; j++) {
      if ((j % 5 === 0) !== major) continue;
      ctx.moveTo(0, snap(j * step)); ctx.lineTo(W, snap(j * step));
    }
    ctx.stroke();
  }
  ctx.restore();
}
