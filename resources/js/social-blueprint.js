// Blueprint (1 Dec 2026, owner's pick, the default): the look of WPSimplified Studio's CampBuddy reels
// and covers (Studio/CampBuddy/Covers) for the posts and people cards — a light blueprint grid tinted by
// the event's colours, the event's logo on a white plate at the top centre, the date in a pill, one big
// centred headline with a hand-drawn underline, an info card (a colour bar with its title, then icon
// rows), and at the foot the QR card and CampBuddy × WPSimplified on a white pill.
//
// social-kit.js hands its drawing tools in (`T`, see blueprintTools there) so this file keeps none of
// its own state: the same fonts, artwork, colours and QR as every other design.

import { iconFor, strokeIcon } from './social-icons.js';

// ---- Colours ----------------------------------------------------------------

/** Every colour a Blueprint card uses: the event's four, tones between them and near-white paper. */
export function blueprintColors(pal, T) {
  const white = T.mix(pal.paper, '#ffffff', 0.85);
  const strong = (col) => T.readableOn([col, T.mix(col, pal.ink, 0.25), T.mix(col, pal.ink, 0.45), T.mix(col, pal.ink, 0.65), pal.ink, T.mix(col, '#000000', 0.6), '#000000'], [white]);
  const ink = T.readableOn([pal.ink, T.mix(pal.ink, '#000000', 0.5), '#000000'], [white]);
  const tones = [pal.primary, pal.secondary, ...(pal.extras ?? [])].filter(Boolean).map(strong);
  return {
    white,
    ink,
    paper: pal.paper,
    muted: T.readableOn([T.mix(ink, white, 0.22), T.mix(ink, white, 0.12), ink], [white, T.mix(white, pal.secondary, 0.18)]),
    accent: strong(pal.primary),
    from: strong(pal.primary),
    to: tones[1] ?? strong(pal.secondary),
    tones: tones.length >= 3 ? tones : [...tones, T.mix(tones[0], tones[1] ?? tones[0], 0.5)],
    glowA: pal.primary,
    glowB: pal.secondary,
  };
}

// ---- The grid every size shares ------------------------------------------------

/** Where things go on a W × H card (W without the landscape side panel). */
export function blueprintGrid(W, H, side = 0) {
  const tall = H >= 1900;
  const square = !tall && H >= 1000 && H < 1200;
  const short = H < 1000;
  const k = tall ? 1.18 : (square ? 0.86 : (short ? (H < 700 ? 0.6 : 0.76) : 1));
  const x = Math.round(side ? 56 : 72);
  const plate = { y: Math.round(52 * k), h: Math.max(72, Math.round(116 * k)) };
  const pill = { y: plate.y + plate.h + Math.round(22 * k), h: Math.max(44, Math.round(50 * k)) };
  // The foot is one card: why scan, the event and CampBuddy x WPSimplified on the left, the QR on the right,
  // at least 200 px (a phone reads it off another phone's screen); the two addresses under it.
  const foot = side ? null : { card: Math.max(236, Math.round(256 * k)), url: Math.round(Math.max(24, 25 * k)) };
  const margin = Math.max(48, Math.round(50 * k));
  const footTop = foot ? H - margin - foot.url - Math.round(12 * k) - foot.card : H;
  return {
    W, H, side, tall, square, short, k, x, w: W - 2 * x, plate, pill, foot, footTop, margin,
    top: pill.y + pill.h + Math.round(30 * k),
    bottom: (foot ? footTop : H - margin) - Math.round(24 * k),
    text: { head: Math.round(96 * k), headMin: Math.round(50 * k), line: Math.max(24, Math.round(32 * k)), row: Math.max(24, Math.round(32 * k)), meta: Math.max(24, Math.round(24 * k)), bar: Math.max(24, Math.round(34 * k)) },
  };
}

// ---- Pieces ------------------------------------------------------------------

function glow(ctx, W, H, x, y, r, color, a, T) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, T.alpha(color, a));
  g.addColorStop(1, T.alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

const bpGroundCache = new Map();
function bpStaticLayers(W, H, c, effects, T) {
  const dots = effects.dots !== false;
  const waves = effects.waves !== false;
  const key = `${W}x${H}|${c.white}|${c.paper}|${c.from}|${c.to}|${c.ink}|${dots ? 1 : 0}|${waves ? 1 : 0}`;
  let cached = bpGroundCache.get(key);
  if (cached) return cached;
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = W;
  baseCanvas.height = H;
  const bctx = baseCanvas.getContext('2d');
  const base = bctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, c.white);
  base.addColorStop(1, T.mix(c.paper, c.white, 0.35));
  bctx.fillStyle = base;
  bctx.fillRect(0, 0, W, H);

  const overCanvas = document.createElement('canvas');
  overCanvas.width = W;
  overCanvas.height = H;
  const octx = overCanvas.getContext('2d');
  if (dots) {
    const cell = 36;
    for (let x = cell; x < W; x += cell) {
      const major = Math.round(x / cell) % 5 === 0;
      octx.fillStyle = T.alpha(major ? c.from : c.ink, major ? 0.08 : 0.04);
      octx.fillRect(x, 0, major ? 1.5 : 1, H);
    }
  }
  if (waves) {
    octx.lineCap = 'round';
    [[c.from, 0.16, 0.74], [c.to, 0.14, 0.78]].forEach(([col, a, at], i) => {
      octx.strokeStyle = T.alpha(col, a);
      octx.lineWidth = 10 - i * 3;
      octx.beginPath();
      octx.moveTo(-20, H * at + 40);
      octx.lineTo(W * 0.16, H * at);
      octx.moveTo(W * 0.84, H * (at - 0.1) + 40);
      octx.lineTo(W + 20, H * (at - 0.1));
      octx.stroke();
    });
  }
  if (bpGroundCache.size >= 16) bpGroundCache.delete(bpGroundCache.keys().next().value);
  cached = { baseCanvas, overCanvas };
  bpGroundCache.set(key, cached);
  return cached;
}

/** The ground: near-white to a hint of the event's paper, two glows, the blueprint grid, a few tinted cells, two light streaks. */
export function paintBlueprintGround(ctx, W, H, c, seed, T, effects = {}, time = 0) {
  const { baseCanvas, overCanvas } = bpStaticLayers(W, H, c, effects, T);
  ctx.drawImage(baseCanvas, 0, 0, W, H);
  // In a reel the glows drift and the grid slides slowly upward; a post is the frame at time 0.
  if (effects.glow !== false) {
    glow(ctx, W, H, W * 0.88 + Math.sin(time * 0.3) * 50, H * 0.14 + Math.cos(time * 0.25) * 40, W * 0.62, c.glowA, 0.14, T);
    glow(ctx, W, H, W * 0.08 + Math.cos(time * 0.27) * 50, H * 0.8 + Math.sin(time * 0.2) * 40, W * 0.62, c.glowB, 0.13, T);
  }
  if (effects.dots !== false || effects.waves !== false) {
    ctx.drawImage(overCanvas, 0, 0, W, H);
  }
  if (effects.dots !== false) {
    const cell = 36;
    const pan = (time * 6) % (cell * 5);
    ctx.save();
    for (let y = cell - pan; y < H; y += cell) {
      const major = Math.round((y + pan) / cell) % 5 === 0;
      ctx.fillStyle = T.alpha(major ? c.from : c.ink, major ? 0.08 : 0.04);
      ctx.fillRect(0, y, W, major ? 1.5 : 1);
    }
    // A few cells filled in down the two edges (never behind the words), the same ones for the same event.
    const rnd = T.seeded(seed);
    const cols = Math.floor(W / cell);
    for (let i = 0; i < 8; i++) {
      const edge = rnd() < 0.5 ? Math.floor(rnd() * 2) : cols - 1 - Math.floor(rnd() * 2);
      const cx = edge * cell;
      const cy = Math.floor(rnd() * (H / cell)) * cell - pan;
      const size = rnd() < 0.4 ? cell * 2 : cell;
      ctx.fillStyle = T.alpha(c.tones[i % c.tones.length], 0.06);
      ctx.fillRect(cx, cy, size, size);
    }
    ctx.restore();
  }
}

/** A white rounded card with a soft shadow and the event's two-colour edge. */
function plateCard(ctx, x, y, w, h, r, c, T, { edge = 3, shadow = 0.12, fill = null } = {}) {
  ctx.save();
  ctx.shadowColor = T.alpha('#000000', shadow);
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = fill ?? c.white;
  T.roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
  if (edge) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, c.from);
    g.addColorStop(1, c.to);
    ctx.strokeStyle = g;
    ctx.lineWidth = edge;
    T.roundRect(ctx, x + edge / 2, y + edge / 2, w - edge, h - edge, Math.max(0, r - edge / 2));
    ctx.stroke();
  }
}

/** The event's logo on a white plate at the top centre; a square mark gets the event's name beside it. */
export function paintPlate(ctx, g, logo, c, kit, T) {
  const { h, y } = g.plate;
  const pad = Math.round(h * 0.2);
  // The logo as it wants to sit (logoLook): on its own background colour, or dark under a light cut-out.
  const look = T.logoLook(logo);
  const img = look.img;
  const fill = T.logoGround(look, c.ink, c.white);
  const aspect = img ? img.width / img.height : 1;
  const lh = h - 2 * pad;
  const lw = img ? Math.min(lh * aspect, g.w * 0.62) : 0;
  const withName = !img || aspect < 2.2;
  const fonts = T.fonts();
  let nameFit = null;
  let nameW = 0;
  if (withName) {
    nameFit = T.fitText(ctx, kit.event.name, Math.min(g.w * 0.56, 460), Math.round(h * 0.27), 24, 2, 700, fonts.head);
    ctx.font = `700 ${nameFit.size}px ${fonts.head}`;
    nameW = Math.max(...nameFit.lines.map((l) => ctx.measureText(l).width));
  }
  const gap = img && withName ? Math.round(h * 0.16) : 0;
  const w = Math.min(g.W - 2 * g.x, Math.max(Math.round(g.W * 0.4), Math.round(pad * 2.2 + lw + gap + nameW)));
  const x = Math.round((g.W - w) / 2);
  plateCard(ctx, x, y, w, h, Math.round(h * 0.22), c, T, { fill });
  let cx = x + (w - (lw + gap + nameW)) / 2;
  if (img) {
    T.drawContain(ctx, img, cx, y + pad, lw, lh);
    cx += lw + gap;
  }
  if (nameFit) {
    ctx.fillStyle = T.readableOn([c.ink, '#ffffff', '#000000'], [fill]);
    ctx.textAlign = 'left';
    ctx.font = `700 ${nameFit.size}px ${fonts.head}`;
    const block = nameFit.lines.length * nameFit.size * 1.02;
    nameFit.lines.forEach((l, i) => ctx.fillText(l, cx, y + (h - block) / 2 + nameFit.size * (0.82 + i * 1.02)));
  }
}

/** The date pill: UPPERCASE, tracked, in the event's colour, on white with a colour edge. */
export function paintPill(ctx, text, cx, y, h, maxW, c, T, shorter = []) {
  const fonts = T.fonts();
  ctx.save();
  try { ctx.letterSpacing = '0.12em'; } catch { /* older browsers: no tracking */ }
  const pad = Math.round(h * 0.6);
  // The words at 24 px or more: else the first shorter form that fits (the page count left out, a role alone).
  ctx.font = `600 24px ${fonts.text}`;
  const forms = [text, ...shorter].map((t) => String(t ?? '').toUpperCase().trim()).filter(Boolean);
  const words = forms.find((t) => ctx.measureText(t).width <= maxW - 2 * pad) ?? forms[forms.length - 1];
  if (!words) {
    ctx.restore();
    return 0;
  }
  const size = T.fitOneLine(ctx, words, maxW - 2 * pad, Math.max(24, Math.round(h * 0.44)), 600, fonts.text, 18);
  const tw = ctx.measureText(words).width;
  const w = tw + 2 * pad;
  const x = cx - w / 2;
  ctx.fillStyle = c.white;
  T.roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 2.5;
  T.roundRect(ctx, x + 1.25, y + 1.25, w - 2.5, h - 2.5, h / 2);
  ctx.stroke();
  ctx.fillStyle = c.accent;
  ctx.textAlign = 'left';
  ctx.font = `600 ${size}px ${fonts.text}`;
  ctx.fillText(words, x + pad, y + h / 2 + size * 0.36);
  ctx.restore();
  return h;
}

/** The hand-drawn underline: a slight curve, thick in the middle, in the event's two colours. */
function paintSwash(ctx, x0, x1, y, weight, c) {
  const g = ctx.createLinearGradient(x0, y, x1, y);
  g.addColorStop(0, c.from);
  g.addColorStop(1, c.to);
  ctx.save();
  ctx.strokeStyle = g;
  ctx.lineCap = 'round';
  ctx.lineWidth = weight;
  ctx.beginPath();
  ctx.moveTo(x0, y + weight * 0.5);
  ctx.quadraticCurveTo((x0 + x1) / 2, y - weight * 0.9, x1, y - weight * 0.2);
  ctx.stroke();
  ctx.restore();
}

/** The headline's fit (marked words highlighted), measured before it is painted. */
export function measureHeadline(ctx, text, w, max, min, lines, T) {
  const marks = T.headlineMarks(text);
  if (!marks.plain) return { h: 0, fit: null, marks };
  const fit = T.fitText(ctx, marks.plain, w, max, min, lines, 800, T.fonts().head);
  return { h: fit.lines.length * fit.size * 1.04 + fit.size * 0.34, fit, marks };
}

/** The headline, centred, its marked words in the event's colour, the underline under its last line. */
export function paintHeadline(ctx, m, cx, y, c, T) {
  if (!m.fit) return 0;
  const { fit, marks } = m;
  const head = T.fonts().head;
  ctx.font = `800 ${fit.size}px ${head}`;
  ctx.textAlign = 'left';
  const space = ctx.measureText(' ').width;
  let k = 0;
  let last = null;
  fit.lines.forEach((line, i) => {
    const ly = y + fit.size * (0.84 + i * 1.04);
    const width = ctx.measureText(line).width;
    let x = cx - width / 2;
    last = { x0: x, x1: x + width, y: ly };
    for (const word of line.split(' ').filter(Boolean)) {
      ctx.fillStyle = marks.hl[k] ? c.accent : c.ink;
      ctx.fillText(word, x, ly);
      x += ctx.measureText(word).width + space;
      k++;
    }
  });
  if (last) paintSwash(ctx, last.x0 - 6, last.x1 + 6, last.y + fit.size * 0.2, Math.max(6, fit.size * 0.075), c);
  return m.h;
}

// ---- The info card --------------------------------------------------------------

/** The card's title (on its colour bar), by post. */
const CARD_TITLES = {
  'save-the-date': 'Save the date',
  countdown: 'Countdown',
  schedule: 'In the schedule',
  app: 'In CampBuddy',
  speakers: 'On stage',
  sponsors: 'Made possible by',
  today: 'On the schedule',
  spotlight: 'Up next',
  contributor: 'Contributor Day',
  meet: 'Meet your people',
  'thank-you': "That's a wrap",
  venue: 'Getting there',
  'first-timer': 'First-timer guide',
  wpsimplified: 'Learn before you go',
  moments: 'Share your day',
};

export function cardTitle(content) {
  return content.card || CARD_TITLES[content.key] || content.kicker || '';
}

/** A post's rows: its points, a day's talks, the Contributor Day tables; with nothing to list, the dates and the place. */
export function cardRows(content, kit) {
  const body = content.body ?? { type: 'none' };
  const row = (it) => (typeof it === 'string' ? { icon: iconFor(it), title: it } : { icon: it.icon || iconFor(`${it.title} ${it.meta ?? ''}`), title: it.title, meta: it.meta || null });
  // The post's own rows (an icon, the words, a line under them), else its points.
  if (body.type === 'features') return (body.rows?.length ? body.rows : body.items ?? []).map(row);
  if (body.type === 'list') return (body.items ?? []).map((it) => ({ time: it.time, title: it.title, meta: it.meta || null }));
  if (body.type === 'tables') {
    return (body.tables ?? []).map((t) => ({ icon: 'laptop', title: t.name, meta: t.place || (t.leads?.length ? `Led by ${t.leads.join(', ')}` : null) }));
  }
  if (body.type === 'none') {
    return [
      kit?.event?.dates ? { icon: 'calendar', title: kit.event.dates } : null,
      kit?.event?.place ? { icon: 'map-pin', title: kit.event.place } : null,
    ].filter(Boolean);
  }
  return [];
}

function cardMetrics(g) {
  return {
    pad: Math.round(22 * g.k),
    bar: Math.round(72 * g.k),
    gap: Math.round(12 * g.k),
    rowPad: Math.round(18 * g.k),
    radius: Math.round(32 * g.k),
  };
}

/** Each row's height at this width (its words fitted, never cut). */
function measureRows(ctx, rows, w, g, T) {
  const M = cardMetrics(g);
  const fonts = T.fonts();
  const icon = Math.round(g.text.row * 1.9);
  return rows.map((r) => {
    let lead = icon;
    if (r.time) {
      ctx.font = `700 ${g.text.meta}px ${fonts.text}`;
      lead = Math.max(icon, ctx.measureText(r.time).width + 28);
    }
    const tw = w - 2 * M.pad - 2 * M.rowPad - lead - Math.round(18 * g.k);
    const title = T.fitText(ctx, r.title, tw, g.text.row, 24, 3, 700, fonts.text);
    const meta = r.meta ? T.fitText(ctx, r.meta, tw, g.text.meta, 24, 4, 500, fonts.text) : null;
    const textH = title.lines.length * title.size * 1.14 + (meta ? meta.size * (1.3 + (meta.lines.length - 1) * 1.2) : 0);
    return { ...r, lead, tw, titleFit: title, metaFit: meta, h: Math.round(Math.max(icon, textH) + 2 * M.rowPad * 0.75) };
  });
}

/** The card's height for these measured rows. */
function cardHeight(measured, g, title) {
  const M = cardMetrics(g);
  const rows = measured.reduce((s, r) => s + r.h, 0) + M.gap * Math.max(0, measured.length - 1);
  return M.pad + (title ? M.bar + M.gap : 0) + rows + M.pad;
}

/** The card itself, its colour bar and title: returns where its body starts. */
function paintCardFrame(ctx, x, y, w, h, title, g, c, T) {
  const M = cardMetrics(g);
  plateCard(ctx, x, y, w, h, M.radius, c, T, { edge: 3, shadow: 0.1 });
  if (!title) return y + M.pad;
  const bx = x + M.pad;
  const bw = w - 2 * M.pad;
  const by = y + M.pad;
  const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
  grad.addColorStop(0, c.from);
  grad.addColorStop(1, c.to);
  ctx.fillStyle = grad;
  T.roundRect(ctx, bx, by, bw, M.bar, Math.round(M.bar * 0.3));
  ctx.fill();
  const words = String(title).toUpperCase();
  ctx.save();
  try { ctx.letterSpacing = '0.04em'; } catch { /* no tracking */ }
  const size = T.fitOneLine(ctx, words, bw - 2 * M.pad, g.text.bar, 800, T.fonts().head, 24);
  ctx.fillStyle = c.white;
  ctx.textAlign = 'left';
  const tw = ctx.measureText(words).width;
  ctx.fillText(words, bx + (bw - tw) / 2, by + M.bar / 2 + size * 0.36);
  ctx.restore();
  return by + M.bar + M.gap;
}

function paintRows(ctx, measured, x, y, w, g, c, T) {
  const M = cardMetrics(g);
  const fonts = T.fonts();
  measured.forEach((r, i) => {
    const tone = c.tones[i % c.tones.length];
    const rx = x + M.pad;
    const rw = w - 2 * M.pad;
    ctx.fillStyle = T.mix(tone, c.white, 0.88);
    T.roundRect(ctx, rx, y, rw, r.h, Math.round(22 * g.k));
    ctx.fill();
    ctx.strokeStyle = T.alpha(tone, 0.14);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const mid = y + r.h / 2;
    const lx = rx + M.rowPad;
    if (r.time) {
      // A talk's time on its own chip in the row's colour.
      const ch = Math.round(g.text.row * 1.5);
      ctx.fillStyle = tone;
      T.roundRect(ctx, lx, mid - ch / 2, r.lead, ch, ch / 2);
      ctx.fill();
      ctx.fillStyle = T.readableOn([c.white, '#ffffff', c.ink, '#000000'], [tone]);
      ctx.font = `700 ${g.text.meta}px ${fonts.text}`;
      const tw = ctx.measureText(r.time).width;
      ctx.fillText(r.time, lx + (r.lead - tw) / 2, mid + g.text.meta * 0.36);
    } else {
      const d = r.lead;
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.arc(lx + d / 2, mid, d / 2, 0, Math.PI * 2);
      ctx.fill();
      strokeIcon(ctx, r.icon, lx + d / 2, mid, d * 0.5, c.white, 2.2);
    }
    const tx = lx + r.lead + Math.round(18 * g.k);
    const block = r.titleFit.lines.length * r.titleFit.size * 1.14 + (r.metaFit ? r.metaFit.size * (1.3 + (r.metaFit.lines.length - 1) * 1.2) : 0);
    let ty = mid - block / 2;
    const tint = T.mix(tone, c.white, 0.88);
    ctx.fillStyle = T.readableOn([c.ink, '#000000'], [tint]);
    ctx.font = `700 ${r.titleFit.size}px ${fonts.text}`;
    r.titleFit.lines.forEach((l, k) => ctx.fillText(l, tx, ty + r.titleFit.size * (0.86 + k * 1.14)));
    ty += r.titleFit.lines.length * r.titleFit.size * 1.14;
    if (r.metaFit) {
      ctx.fillStyle = T.readableOn([T.mix(c.muted, c.ink, 0.5), c.ink, '#000000'], [tint]);
      ctx.font = `500 ${r.metaFit.size}px ${fonts.text}`;
      r.metaFit.lines.forEach((l, k) => ctx.fillText(l, tx, ty + r.metaFit.size * (1.02 + k * 1.2)));
    }
    y += r.h + M.gap;
  });
}

// ---- Faces, logos, the big number --------------------------------------------------

/** A round photo with the event's two-colour ring; initials when there is no photo. */
function face(ctx, img, cx, cy, r, c, T, name) {
  const ring = Math.max(4, r * 0.07);
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, c.from);
  g.addColorStop(1, c.to);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r + ring * 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.white;
  ctx.beginPath(); ctx.arc(cx, cy, r + ring, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  if (img) T.drawCover(ctx, img, cx - r, cy - r, 2 * r, 2 * r, 0.3);
  else {
    ctx.fillStyle = T.mix(c.from, c.white, 0.8);
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    ctx.fillStyle = c.from;
    ctx.font = `800 ${Math.round(r * 0.78)}px ${T.fonts().head}`;
    const t = T.initials(name);
    ctx.fillText(t, cx - ctx.measureText(t).width / 2, cy + r * 0.28);
  }
  ctx.restore();
}

/** How many faces a card holds, by size. */
export function facesPerCard(H) {
  return H >= 1900 ? 6 : (H < 700 ? 2 : (H < 1200 ? 3 : 6));
}

function facesLayout(n, w, h) {
  const cols = n <= 3 ? Math.max(1, n) : 3;
  const rows = Math.ceil(n / cols);
  return { cols, rows, cellW: w / cols, cellH: h / rows };
}

async function paintFaces(ctx, people, x, y, w, h, g, c, kit, T) {
  const imgs = await Promise.all(people.map((p) => T.loadRemote(kit, p.photo)));
  const { cols, cellW, cellH } = facesLayout(people.length, w, h);
  const fonts = T.fonts();
  people.forEach((p, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const nameSize = g.text.meta;
    const nameRoom = nameSize * 1.1 * Math.min(4, T.fitText(ctx, p.name, cellW - 18, nameSize, 24, 4, 700, fonts.text).lines.length) + nameSize * 0.2;
    const r = Math.max(34, Math.min(cellW * 0.34, (cellH - nameRoom - 34) / 2 - 8));
    const cx = x + cellW * (col + 0.5);
    const cy = y + cellH * row + (cellH - (2 * r + 16 + nameRoom)) / 2 + r + 8;
    face(ctx, imgs[i], cx, cy, r, c, T, p.name);
    // The whole name, on two lines when it needs them.
    const fit = T.fitText(ctx, p.name, cellW - 18, nameSize, 24, 4, 700, fonts.text);
    ctx.fillStyle = c.ink;
    ctx.font = `700 ${fit.size}px ${fonts.text}`;
    fit.lines.forEach((l, k) => ctx.fillText(l, cx - ctx.measureText(l).width / 2, cy + r + 14 + fit.size * (1.1 + k * 1.1)));
  });
}

async function paintLogos(ctx, logos, x, y, w, h, g, c, kit, T) {
  const cols = logos.length <= 2 ? logos.length : 3;
  const rows = Math.ceil(logos.length / cols);
  const gap = Math.round(14 * g.k);
  const cw = (w - gap * (cols - 1)) / cols;
  const ch = Math.min((h - gap * (rows - 1)) / rows, cw * 0.72);
  const top = y + Math.max(0, (h - (rows * (ch + gap) - gap)) / 2);
  const imgs = await Promise.all(logos.map((l) => T.loadRemote(kit, l.logo)));
  logos.forEach((l, i) => {
    const bx = x + (cw + gap) * (i % cols);
    const by = top + (ch + gap) * Math.floor(i / cols);
    // The sponsor's logo on its own ground (logoLook), a hairline round it; no colour tint behind a logo.
    const look = T.logoLook(imgs[i]);
    const ground = T.logoGround(look, c.ink, '#ffffff');
    ctx.save();
    ctx.shadowColor = T.alpha('#000000', 0.08);
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = ground;
    T.roundRect(ctx, bx, by, cw, ch, Math.round(18 * g.k));
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = T.alpha(c.ink, 0.1);
    ctx.lineWidth = 1.5;
    T.roundRect(ctx, bx + 0.75, by + 0.75, cw - 1.5, ch - 1.5, Math.round(18 * g.k));
    ctx.stroke();
    if (look.img) T.drawContain(ctx, look.img, bx + cw * 0.1, by + ch * 0.16, cw * 0.8, ch * 0.68);
    else {
      const fit = T.fitText(ctx, l.name, cw - 24, g.text.meta, 24, 4, 700, T.fonts().text);
      ctx.fillStyle = c.ink;
      ctx.font = `700 ${fit.size}px ${T.fonts().text}`;
      fit.lines.forEach((t, k) => ctx.fillText(t, bx + (cw - ctx.measureText(t).width) / 2, by + ch / 2 + (k - (fit.lines.length - 1) / 2) * fit.size * 1.1 + fit.size * 0.36));
    }
  });
  return Math.ceil(logos.length / cols) * (ch + gap) - gap;
}

function paintBigNumber(ctx, value, label, x, y, w, h, c, g, T) {
  const head = T.fonts().head;
  const labelSize = g.text.bar;
  let size = Math.min(h - labelSize * 2, Math.round(260 * g.k));
  ctx.font = `800 ${size}px ${head}`;
  while (size > 60 && ctx.measureText(value).width > w * 0.8) ctx.font = `800 ${(size -= 4)}px ${head}`;
  const mt = ctx.measureText(value);
  const asc = mt.actualBoundingBoxAscent || size * 0.72;
  const top = y + (h - asc - labelSize * 1.6) / 2;
  ctx.fillStyle = c.accent;
  ctx.fillText(value, x + (w - mt.width) / 2, top + asc);
  ctx.save();
  try { ctx.letterSpacing = '0.14em'; } catch { /* no tracking */ }
  const words = String(label).toUpperCase();
  const ls = T.fitOneLine(ctx, words, w - 40, labelSize, 700, T.fonts().text, 24);
  ctx.fillStyle = c.ink;
  ctx.fillText(words, x + (w - ctx.measureText(words).width) / 2, top + asc + ls * 1.6);
  ctx.restore();
}

// ---- The foot ----------------------------------------------------------------------

function host(url) {
  try { return new URL(url).host.replace(/^www\./, ''); } catch { return ''; }
}

/** The QR card (why scan, the event, the QR), then CampBuddy × WPSimplified on its pill, then the two addresses. */
export function paintFoot(ctx, g, c, kit, qrContent, cta, brand, T) {
  const f = g.foot;
  const fonts = T.fonts();
  const y = g.footTop;
  plateCard(ctx, g.x, y, g.w, f.card, Math.round(30 * g.k), c, T, { edge: 3 });
  const pad = Math.round(16 * g.k);
  const qs = f.card - 2 * pad;
  const qx = g.x + g.w - pad - qs;
  T.drawQr(ctx, T.cardQr(kit, qrContent), qx, y + pad, qs, c.ink, c.white);
  // A thin rule between the words and the code.
  ctx.fillStyle = T.alpha(c.ink, 0.1);
  ctx.fillRect(qx - Math.round(14 * g.k), y + pad * 1.5, 2, f.card - pad * 3);
  const tx = g.x + Math.round(30 * g.k);
  const tw = qx - Math.round(30 * g.k) - tx;
  const top = y + Math.round(24 * g.k);
  const bottom = y + f.card - Math.round(22 * g.k);
  // CampBuddy x WPSimplified at the foot of the card's left side.
  let lockTop = bottom;
  if (brand) {
    const mh = Math.max(40, Math.round(50 * g.k));
    const mw = Math.min(tw, mh * (brand.width / brand.height));
    const h = mw / (brand.width / brand.height);
    lockTop = bottom - h;
    ctx.drawImage(brand, tx, lockTop, mw, h);
  }
  const evSize = 24;
  ctx.font = `600 ${evSize}px ${fonts.text}`;
  const evText = [[kit.event.name, kit.event.dates].filter(Boolean).join(' · '), [kit.short, kit.event.dates].filter(Boolean).join(' · ')].find((t) => ctx.measureText(t).width <= tw);
  const evLines = evText ? [evText] : [kit.event.name, kit.event.dates].filter(Boolean);
  // The lockup keeps its clear space: the words end well above it.
  const room = lockTop - Math.max(30, Math.round(32 * g.k)) - top;
  // Why scan, on up to three lines at 24 px or more (a long name in a people card's call), never smaller.
  let ctaFit = T.fitText(ctx, cta, tw, Math.max(28, Math.round(34 * g.k)), 24, 3, 700, fonts.text);
  const stack = () => ctaFit.lines.length * ctaFit.size * 1.14 + 6 + evLines.length * evSize * 1.2;
  if (stack() > room && evLines.length > 1) evLines.splice(1);
  if (stack() > room) ctaFit = T.fitText(ctx, cta, tw, 26, 24, 2, 700, fonts.text);
  let ty = top + Math.max(0, (room - stack()) / 2);
  ctx.fillStyle = c.ink;
  ctx.font = `700 ${ctaFit.size}px ${fonts.text}`;
  ctaFit.lines.forEach((l, i) => ctx.fillText(l, tx, ty + ctaFit.size * (0.88 + i * 1.14)));
  ty += ctaFit.lines.length * ctaFit.size * 1.14 + 6;
  ctx.fillStyle = c.muted;
  evLines.forEach((l, i) => {
    T.fitOneLine(ctx, l, tw, evSize, 600, fonts.text, 24);
    ctx.fillText(l, tx, ty + evSize * (1 + i * 1.2));
  });
  ctx.font = `600 ${f.url}px ${fonts.text}`;
  const both = [host(kit.event.site), 'campbuddy.club'].filter(Boolean).join('  ·  ');
  const line = ctx.measureText(both).width <= g.w - 40 ? both : 'campbuddy.club';
  ctx.fillStyle = c.muted;
  ctx.fillText(line, (g.W - ctx.measureText(line).width) / 2, y + f.card + Math.round(12 * g.k) + f.url * 0.9);
}

/** Landscape: the foot stood up in the panel on the right (why scan, the event, the QR, the lockup). */
export function paintSide(ctx, g, c, kit, qrContent, cta, brand, T) {
  const fonts = T.fonts();
  const big = g.side >= 500;
  const m = big ? 56 : 40;
  const x = g.W;
  const w = g.side - m;
  const top = g.plate.y;
  const pillH = big ? 64 : 50;
  const h = g.H - m - pillH - 18 - top;
  plateCard(ctx, x, top, w, h, 30, c, T, { edge: 3 });
  const pad = big ? 30 : 22;
  const tw = w - 2 * pad;
  let y = top + pad;
  const ctaFit = T.fitText(ctx, cta, tw, big ? 34 : 28, 24, 4, 700, fonts.text);
  ctx.fillStyle = c.ink;
  ctx.font = `700 ${ctaFit.size}px ${fonts.text}`;
  ctaFit.lines.forEach((l, i) => ctx.fillText(l, x + pad, y + ctaFit.size * (0.88 + i * 1.14)));
  y += ctaFit.lines.length * ctaFit.size * 1.14 + 10;
  const ev = T.fitText(ctx, [kit.event.name, kit.event.dates].filter(Boolean).join(' · '), tw, 24, 24, 4, 600, fonts.text);
  ctx.fillStyle = c.muted;
  ctx.font = `600 ${ev.size}px ${fonts.text}`;
  ev.lines.forEach((l, i) => ctx.fillText(l, x + pad, y + ev.size * (0.9 + i * 1.25)));
  y += ev.lines.length * ev.size * 1.25 + 14;
  const url = 'campbuddy.club';
  ctx.font = `600 24px ${fonts.text}`;
  const uy = top + h - pad;
  ctx.fillStyle = c.ink;
  ctx.fillText(url, x + (w - ctx.measureText(url).width) / 2, uy);
  const qs = Math.max(110, Math.min(tw, uy - 34 - y));
  T.drawQr(ctx, T.cardQr(kit, qrContent), x + (w - qs) / 2, y, qs, c.ink, c.white);
  if (brand) {
    const mh = pillH * 0.58;
    const mw = mh * (brand.width / brand.height);
    const pw = Math.min(w, mw + pillH);
    const px = x + (w - pw) / 2;
    const py = g.H - m - pillH;
    ctx.save();
    ctx.shadowColor = T.alpha('#000000', 0.12); ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
    ctx.fillStyle = c.white;
    T.roundRect(ctx, px, py, pw, pillH, pillH / 2);
    ctx.fill();
    ctx.restore();
    T.drawContain(ctx, brand, px + pillH / 2, py + (pillH - mh) / 2, pw - pillH, mh);
  }
}

// ---- A post --------------------------------------------------------------------------

/** The headline's size and lines, by grid. */
function headSpec(g) {
  return { max: g.text.head, min: g.text.headMin, lines: g.short ? 2 : 3 };
}

/** Everything above the card, measured: the headline (at `scale` of its size) and, when kept, the line under it. */
function measureWords(ctx, content, g, T, scale = 1, withLine = true) {
  const hs = headSpec(g);
  const w = g.W - 2 * Math.max(g.x, 80);
  const head = measureHeadline(ctx, content.headline, w, Math.round(hs.max * scale), Math.max(40, Math.round(hs.min * scale)), hs.lines, T);
  const line = withLine && content.line ? T.fitText(ctx, content.line, w, g.text.line, 24, 2, 600, T.fonts().text) : null;
  const gap = Math.round(16 * g.k);
  const h = head.h + (line ? gap + line.lines.length * line.size * 1.25 : 0);
  return { head, line, gap, h };
}

/**
 * The words above the card, as big as the card's body (`need` px under its colour bar) allows: the headline
 * steps down, then the line under it gives way. Returns the words, where the card starts and the room it has.
 */
function bodyRoom(ctx, content, g, T, need = 0) {
  const M = cardMetrics(g);
  const over = 2 * M.pad + M.bar + M.gap;
  let best = null;
  for (const withLine of [true, false]) {
    if (!withLine && !content.line) break;
    for (const scale of [1, 0.9, 0.8, 0.72, 0.64]) {
      const words = measureWords(ctx, content, g, T, scale, withLine);
      const cardTop = g.top + words.h + Math.round(30 * g.k);
      best = { words, cardTop, room: g.bottom - cardTop - over };
      if (best.room >= need) return best;
    }
  }
  return best;
}

/** Rows a card holds at most, by size and kind. */
function rowsPerCard(g, type) {
  if (g.short) return 2;
  if (g.square) return 4;
  if (g.tall) return type === 'features' ? 5 : 6;
  return 4;
}

/** The body a card of faces needs: rows of round photos with a whole name (two lines) under each. */
function facesNeed(n, g) {
  const rows = n <= 3 ? 1 : Math.ceil(n / 3);
  const r = Math.round((n <= 3 ? 92 : 62) * g.k);
  return rows * (2 * r + 16 + 2 * g.text.meta * 1.1 + 34);
}

function logosNeed(n, g) {
  const cols = n <= 2 ? Math.max(1, n) : 3;
  return Math.ceil(n / cols) * Math.round(150 * g.k);
}

/** The cards one post becomes at this size: a list too long for one card is split (1/3, 2/3…). */
export function planBlueprint(ctx, content, W, H, side, kit, T) {
  const g = blueprintGrid(W, H, side);
  const type = content.body?.type;
  if (type === 'photos') {
    const all = content.body.people ?? [];
    if (!all.length) return [{ ...content, body: { type: 'none' } }];
    const most = facesPerCard(H);
    const per = Math.ceil(all.length / Math.ceil(all.length / most));
    const pages = [];
    for (let i = 0; i < all.length; i += per) pages.push({ ...content, body: { ...content.body, people: all.slice(i, i + per) } });
    return pages;
  }
  if (type === 'logos') {
    const all = content.body.logos ?? [];
    if (!all.length) return [{ ...content, body: { type: 'none' } }];
    const most = H >= 1900 ? 9 : (H < 1200 ? 3 : 6);
    const per = Math.ceil(all.length / Math.ceil(all.length / most));
    const pages = [];
    for (let i = 0; i < all.length; i += per) pages.push({ ...content, body: { ...content.body, logos: all.slice(i, i + per) } });
    return pages;
  }
  if (!['features', 'list', 'tables'].includes(type)) return [content];
  const key = { features: 'items', list: 'items', tables: 'tables' }[type];
  const measured = measureRows(ctx, cardRows(content, kit), g.w, g, T);
  if (!measured.length) return [{ ...content, body: { type: 'none' } }];
  const gap = cardMetrics(g).gap;
  // The most rows one card holds with the words still readable above them.
  let per = Math.min(rowsPerCard(g, type), measured.length);
  while (per > 1) {
    const chunks = Array.from({ length: Math.ceil(measured.length / per) }, (_, i) => measured.slice(i * per, (i + 1) * per));
    const need = Math.max(...chunks.map((rows) => rows.reduce((sum, r) => sum + r.h + gap, -gap)));
    if (bodyRoom(ctx, content, g, T, need).room >= need) break;
    per--;
  }
  // As even as the pages allow, so the last card is never one lonely row.
  const count = Math.ceil(measured.length / per);
  const even = Math.ceil(measured.length / count);
  const pages = [];
  for (let i = 0; i < measured.length; i += even) pages.push({ ...content, body: { ...content.body, [key]: content.body[key].slice(i, i + even) } });
  return pages;
}

/** One Blueprint post card. */
export async function drawBlueprintPost(ctx, W, H, content, kit, pal, page, side, T) {
  const g = blueprintGrid(W, H, side);
  const c = blueprintColors(pal, T);
  const [logo, brand] = await Promise.all([T.loadRemote(kit, kit.event.logo || kit.event.mark), T.brandLockup()]);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  paintBlueprintGround(ctx, W + side, H, c, kit.event.seed, T, content.effects ?? {});
  paintPlate(ctx, g, logo, c, kit, T);
  const pill = page.total > 1 ? `${content.kicker ? `${content.kicker} · ` : ''}${page.index}/${page.total}` : content.kicker;
  paintPill(ctx, pill, W / 2, g.pill.y, g.pill.h, g.w, c, T, [content.kicker, page.total > 1 ? `${page.index}/${page.total}` : null]);

  const type = content.body?.type;
  const M = cardMetrics(g);
  const people = type === 'photos'
    ? (content.body.people ?? []).slice(0, facesPerCard(H))
    : (type === 'session' ? (content.body.speakers ?? []).map((name, i) => ({ name, photo: content.body.photos?.[i] ?? null })).slice(0, facesPerCard(H)) : []);
  const measured = ['features', 'list', 'tables', 'none'].includes(type) ? measureRows(ctx, cardRows(content, kit).slice(0, rowsPerCard(g, type)), g.w, g, T) : [];
  const need = people.length ? facesNeed(people.length, g)
    : (type === 'logos' ? logosNeed(content.body.logos?.length ?? 0, g)
      : (type === 'countdown' ? Math.round(280 * g.k) : measured.reduce((sum, r) => sum + r.h + M.gap, -M.gap)));
  const { words, cardTop: top0, room } = bodyRoom(ctx, content, g, T, need);
  const title = cardTitle(content);
  // A card no taller than its body needs, never past the foot.
  const sized = (body) => Math.min(g.bottom - top0, 2 * M.pad + M.bar + M.gap + body);
  const fit = [];
  let cardH = 0;
  const grow = g.short ? 9 : 1.25;
  if (people.length) cardH = sized(Math.max(need, Math.min(room, need * grow)));
  else if (type === 'logos' && content.body.logos?.length) cardH = sized(Math.max(need, Math.min(room, need * grow)));
  else if (type === 'countdown' && content.body.days) cardH = sized(Math.max(need, g.short ? room : Math.min(room, Math.round(340 * g.k))));
  else {
    let used = 0;
    for (const r of measured) {
      if (used + r.h > room && fit.length) break;
      fit.push(r);
      used += r.h + M.gap;
    }
    if (fit.length) cardH = cardHeight(fit, g, title);
  }
  // The words and the card as one block, a little above the middle of the room between the pill and the foot.
  const shift = Math.max(0, Math.round((g.bottom - top0 - cardH) * 0.4));
  const cardTop = top0 + shift;
  let y = g.top + shift;
  y += paintHeadline(ctx, words.head, W / 2, y, c, T);
  if (words.line) {
    y += words.gap;
    ctx.fillStyle = c.muted;
    ctx.font = `600 ${words.line.size}px ${T.fonts().text}`;
    words.line.lines.forEach((l, i) => ctx.fillText(l, (W - ctx.measureText(l).width) / 2, y + words.line.size * (0.9 + i * 1.25)));
  }

  const cx = g.x;
  const cw = g.w;
  if (cardH) {
    const bodyTop = paintCardFrame(ctx, cx, cardTop, cw, cardH, title, g, c, T);
    const bodyH = cardTop + cardH - M.pad - bodyTop;
    if (people.length) await paintFaces(ctx, people, cx + M.pad, bodyTop, cw - 2 * M.pad, bodyH, g, c, kit, T);
    else if (type === 'logos') await paintLogos(ctx, content.body.logos, cx + M.pad, bodyTop, cw - 2 * M.pad, bodyH, g, c, kit, T);
    else if (type === 'countdown') paintBigNumber(ctx, String(content.body.days), content.body.days === 1 ? 'day to go' : 'days to go', cx, bodyTop, cw, bodyH, c, g, T);
    else paintRows(ctx, fit, cx, bodyTop, cw, g, c, T);
  }

  const cta = T.cta(content.key);
  if (side) paintSide(ctx, g, c, kit, content.key, cta, brand, T);
  else paintFoot(ctx, g, c, kit, content.key, cta, brand, T);
}

// ---- A person ------------------------------------------------------------------------

/** A people card's rows: their talk (and when it is), their table, what to ask them; then the event's dates and place. */
export function personRows(person, kit) {
  const rows = [];
  const talk = String(person.talk ?? '').trim();
  if (talk) {
    const s = (kit.schedule?.sessions ?? []).find((x) => String(x.title).trim().toLowerCase() === talk.toLowerCase());
    const day = s ? kit.schedule.days?.find((d) => d.key === s.day)?.label : null;
    rows.push({ icon: 'mic', title: `“${talk}”`, meta: s ? [day, s.time, s.track].filter(Boolean).join(' · ') : null });
  }
  const table = (kit.tables ?? []).find((tb) => (tb.leads ?? []).some((l) => String(l).trim().toLowerCase() === String(person.name ?? '').trim().toLowerCase()));
  if (table) rows.push({ icon: 'laptop', title: `${table.name} table`, meta: 'Contributor Day' });
  if (person.card?.askMeAbout) rows.push({ icon: 'chat', title: `Ask me about ${person.card.askMeAbout}` });
  // Then the event, to promote it: when and where on one row, and the ticket (the event's own data only). A
  // speaker's talk already says its day, so their ticket comes first; for anyone else, the dates.
  const when = kit.event.dates ? { icon: 'calendar', title: kit.event.dates, meta: kit.promo?.venue || kit.event.place || null } : (kit.event.place ? { icon: 'map-pin', title: kit.event.place } : null);
  const ticket = kit.promo?.ticket ? { icon: 'ticket', title: `Tickets from ${kit.promo.ticket}`, meta: kit.promo.tickets || null } : null;
  rows.push(...(talk ? [ticket, when] : [when, ticket]).filter(Boolean));
  return rows;
}

export async function drawBlueprintPerson(ctx, W, H, person, kit, pal, side, T) {
  const g = blueprintGrid(W, H, side);
  const c = blueprintColors(pal, T);
  const [photo, brand, logo] = await Promise.all([T.loadRemote(kit, person.photo), T.brandLockup(), T.loadRemote(kit, kit.event.logo || kit.event.mark)]);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  paintBlueprintGround(ctx, W + side, H, c, kit.event.seed, T, person.effects ?? {});
  paintPlate(ctx, g, logo, c, kit, T);
  paintPill(ctx, T.personHeadline(person, kit), W / 2, g.pill.y, g.pill.h, g.w, c, T, [person.role_labels?.[0]]);

  // The whole name, first name highlighted, on two lines when it needs them (never cut).
  const [first = '', ...rest] = String(person.name ?? '').trim().split(/\s+/);
  const nameText = `*${first}* ${rest.join(' ')}`.trim();
  const name = measureHeadline(ctx, nameText, g.W - 2 * Math.max(g.x, 80), Math.round(g.text.head * 0.92), 24, 1, T);
  const M = cardMetrics(g);
  const title = (person.role_labels?.length ? person.role_labels.join(' · ') : 'Camp Card');
  const all = measureRows(ctx, personRows(person, kit), g.w, g, T);
  // The portrait takes what the name and at least two rows leave.
  const rowsFor = (n) => all.slice(0, n);
  const want = g.short ? 1 : (g.square ? 2 : 3);
  let rows = rowsFor(Math.min(want, all.length));
  let cardH = rows.length ? cardHeight(rows, g, title) : 0;
  const gap = Math.round(30 * g.k);
  let r = (g.bottom - g.top - name.h - cardH - 2 * gap) / 2 - 14;
  while (r < 76 * g.k && rows.length > 1) {
    rows = rowsFor(rows.length - 1);
    cardH = cardHeight(rows, g, title);
    r = (g.bottom - g.top - name.h - cardH - 2 * gap) / 2 - 14;
  }
  r = Math.max(56 * g.k, Math.min(r, g.w * 0.3));
  let y = g.top + 14 + r;
  face(ctx, photo, W / 2, y, r, c, T, person.name);
  y += r + 14 + gap;
  y += paintHeadline(ctx, name, W / 2, y, c, T);
  if (rows.length) {
    const top = Math.max(y + gap, g.bottom - cardH);
    const bodyTop = paintCardFrame(ctx, g.x, top, g.w, cardH, title, g, c, T);
    paintRows(ctx, rows, g.x, bodyTop, g.w, g, c, T);
  }
  const qrContent = `people-${String(person.roles?.[0] ?? 'camp-card').replace(/_/g, '-')}`;
  if (side) paintSide(ctx, g, c, kit, qrContent, T.personCta(person, kit), brand, T);
  else paintFoot(ctx, g, c, kit, qrContent, T.personCta(person, kit), brand, T);
}
