// The event's posts: nine designs, each with its own geometry, all from the same
// parts (layout.js, blocks.js). A design is measured before it is painted:
// `ok` false means the body is too much for one card, and planPost() makes more.

import { alpha, designPalette, mix, seeded, solid, surface } from './color.js';
import { artSet } from './art.js';
import { rowsOf, sharedPlace } from './blocks.js';
import { contours, glow, graphPaper, groundEffects, halftone } from './effects.js';
import { brandLockup, duotone, drawCover, fillWithPattern, focusOf, loadRemote } from './images.js';
import { CROWD, CTA, SIZES, column, eventLogo, footRow, formatOf, iconLine, lockup, pageMark, qrTile, skyline, whenWhere } from './layout.js';
import { bars, cardQr, disc, fillBox, icon, rule, shadowed, strokeBox } from './shapes.js';
import { paintText, setText } from './text.js';

export { SIZES };
export const POST_DESIGNS = ['blueprint', 'daylight', 'classic', 'poster', 'frame', 'ticket', 'magazine', 'split', 'minimal'];

/** The icon a post's topic goes by. */
export const TOPIC = { 'save-the-date': 'calendar', countdown: 'calendar', venue: 'map-pin', organizers: 'users', tickets: 'ticket', speakers: 'mic', news: 'megaphone', sponsors: 'handshake', volunteers: 'heart', schedule: 'clock', today: 'clock', spotlight: 'mic', contributor: 'code', app: 'phone', 'thank-you': 'smile' };

/** The usual places: the logo, the words over the body (side by side on the wide sizes), the foot. */
export function zones(f, { foot, gap = 34, split = 0.47, gutter = 64, inset = 0 }) {
  const m = f.m + inset;
  const w = f.W - 2 * m;
  const top = f.top + inset * 0.6;
  const end = f.end - inset * 0.6;
  const g = gap * f.u;
  const logo = { x: m, y: top, h: f.logo };
  const y = top + f.logo + g;
  if (f.wide) {
    const lw = w * split;
    const fh = f.kind === 'link' ? 170 : 200;
    return {
      logo: { ...logo, w: lw * 0.7 }, words: { x: m, y, w: lw, h: end - fh - g - y }, foot: { x: m, y: end - fh, w: lw, h: fh },
      body: { x: m + lw + gutter * f.u, y: top, w: w - lw - gutter * f.u, h: end - top },
    };
  }
  return { logo: { ...logo, w: w * 0.6 }, words: { x: m, y, w, h: end - foot - g - y }, foot: { x: m, y: end - foot, w, h: foot }, body: null };
}

/** The columns of a design: one, or the words and the body side by side. `sb`: the surface under the body. */
function compose(ctx, env, content, z, o, sb = o.s) {
  if (!z.body) return column(ctx, env, content, z.words, o);
  const words = column(ctx, env, content, z.words, { ...o, parts: (o.parts ?? ['kicker', 'head', 'line']).filter((p) => p !== 'body'), body: null, anchor: o.wordsAnchor ?? 'top' });
  const body = column(ctx, env, content, z.body, { ...o, s: sb, parts: ['body'], anchor: 'middle' });
  return { ok: body.ok, paint() { words.paint(); body.paint(); } };
}

export const footHeight = (f, portrait, square, story) => ({ portrait, square, story }[f.kind] ?? portrait);

// ---- Blueprint: a drawing sheet ----------------------------------------------------

export function sheetGround(ctx, env, s, depth) {
  const { f, fx } = env;
  const { W, H, u } = f;
  const e = 24 * u;
  fillBox(ctx, 0, 0, W, H, s.bg);
  if (fx.glow) groundEffects(ctx, s, { glow: true }, { glow: [[W * 0.95, H * 0.08, W * 0.5], [0, H * 0.8, W * 0.45, 0.7]] });
  graphPaper(ctx, W, H, s.text, 27);
  if (fx.dots) halftone(ctx, { cx: W - e, cy: e, r: 300 * u, step: 27, size: 9, color: s.deco, strength: 0.24 });
  if (fx.waves) contours(ctx, { area: [e, e, W - 2 * e, H - 2 * e], edge: f.wide ? 'right' : 'bottom', depth, lines: 6, colors: [s.deco, s.deco2], strength: f.wide ? 0.18 : 0.3 });
}

/** The sheet's border and the ruler along its top and left edge. */
export function sheetFrame(ctx, env, s) {
  const { W, H, u } = env.f;
  const e = 24 * u;
  strokeBox(ctx, e, e, W - 2 * e, H - 2 * e, s.text, 3);
  ctx.fillStyle = s.text;
  const tick = (i) => (i % 10 === 0 ? 20 : (i % 5 === 0 ? 14 : 8)) * u;
  for (let i = 1, x = e + 13.5; x < W - e - 6; x += 13.5, i++) ctx.fillRect(x - 0.75, e, 1.5, tick(i));
  for (let i = 1, y = e + 13.5; y < H - e - 6; y += 13.5, i++) ctx.fillRect(e, y - 0.75, tick(i), 1.5);
}

/** The title block: what a drawing's corner says about it. */
export function titleBlock(ctx, env, b, s) {
  const { f, kit } = env;
  const u = f.u;
  const q = b.h;
  const cw = b.w - q;
  const strip = Math.max(58, 66 * u);
  fillBox(ctx, b.x, b.y, b.w, b.h, '#ffffff');
  const p = surface(env.pal, '#ffffff');
  qrTile(ctx, env, b.x + cw + 8, b.y + 8, q - 16, 0);
  const pad = 26 * u;
  const dates = (text) => setText(ctx, text, { w: cw - 2 * pad, size: Math.max(24, 25 * u), min: 24, lines: 1, weight: 600 });
  let when = dates(env.dated && f.kind === 'link' ? '' : whenWhere(kit));
  let gap = when.h ? 14 * u : 0;
  const say = () => setText(ctx, env.cta, { w: cw - 2 * pad, h: b.h - strip - when.h - gap - 34 * u, size: 38 * u, min: 24, lines: 3, weight: 700, lh: 1.14, balance: true });
  let cta = say();
  if (cta.over) { [when, gap] = [dates(''), 0]; cta = say(); }
  const top = b.y + (b.h - strip - cta.h - gap - when.h) / 2;
  paintText(ctx, cta, b.x + pad, top, { color: p.text });
  paintText(ctx, when, b.x + pad, top + cta.h + gap, { color: p.accent });
  lockup(ctx, env, b.x + pad, b.y + b.h - strip + 12 * u, strip - 24 * u, p, { w: cw - 2 * pad });
  strokeBox(ctx, b.x, b.y, b.w, b.h, s.text, 3);
  rule(ctx, b.x + cw, b.y, b.x + cw, b.y + b.h, s.text, 3);
  rule(ctx, b.x, b.y + b.h - strip, b.x + cw, b.y + b.h - strip, s.text, 2);
}

/** Crop marks round a photo. */
export function cropMarks(ctx, x, y, w, h, s) {
  const g = Math.max(6, w * 0.035);
  const l = w * 0.14;
  ctx.strokeStyle = s.text;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (const [cx, cy, dx, dy] of [[x - g, y - g, 1, 1], [x + w + g, y - g, -1, 1], [x - g, y + h + g, 1, -1], [x + w + g, y + h + g, -1, -1]]) {
    ctx.moveTo(cx + dx * l, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * l);
  }
  ctx.stroke();
}

export const sheetPaper = (pal) => surface(pal, mix(mix(pal.paper, '#ffffff', 0.62), pal.primary, 0.025));

function blueprint(ctx, env, content) {
  const { f, pal } = env;
  const { W, H, u } = f;
  const s = sheetPaper(pal);
  const e = 24 * u;
  const fh = footHeight(f, 214, 196, 240);
  const z = zones(f, { foot: fh, gap: 36 });
  const look = { rows: 'table', lead: 'tile', shape: 'square', radius: 0, frame: cropMarks };
  const body = compose(ctx, env, content, z, { s, body: look, kicker: { gap: 1.35 }, head: { hl: { mode: 'box', color: s.accent, fill: mix(s.bg, s.accent, 0.12) }, lh: 1.14 } });
  return {
    ok: body.ok,
    paint() {
      sheetGround(ctx, env, s, f.wide ? 240 * u : fh + 190 * u);
      skyline(ctx, env, e, f.wide ? H - e : z.foot.y - 10 * u, f.wide ? W * 0.5 : W - 2 * e, 260 * u, s.bg, 0.13, s.deco);
      sheetFrame(ctx, env, s);
      const l = z.logo;
      eventLogo(ctx, env, l.x, l.y, l.w, l.h, s);
      pageMark(ctx, env, f.wide ? z.words.x + z.words.w : W - f.m, l.y + l.h / 2 - 10 * u, s, { block: true });
      body.paint();
      titleBlock(ctx, env, f.wide ? z.foot : { x: e, w: W - 2 * e, h: fh + (f.kind === 'story' ? 0 : f.bottom - e), y: z.foot.y }, s);
    },
  };
}

// ---- Daylight: a sun, a big headline, air ----------------------------------------------

/** Morning light: white to warm paper, the sun in a corner with its rings. */
export function sunGround(ctx, env, sun) {
  const { f, pal, fx } = env;
  const { W, H, u } = f;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, mix(pal.paper, pal.secondary, 0.1));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (fx.glow) {
    glow(ctx, sun[0], sun[1], sun[2] * 2.5, pal.secondary, 0.5, false);
    glow(ctx, 0, H, W * 0.5, pal.primary, 0.14, false);
  }
  const sg = ctx.createLinearGradient(sun[0] - sun[2], sun[1] - sun[2], sun[0], sun[1] + sun[2]);
  sg.addColorStop(0, mix(pal.secondary, '#ffffff', 0.25));
  sg.addColorStop(1, pal.secondary);
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sun[0], sun[1], sun[2], 0, Math.PI * 2);
  ctx.fill();
  if (fx.waves) {
    ctx.strokeStyle = alpha(pal.secondary, 0.3);
    ctx.lineWidth = 3 * u;
    for (let i = 1; i <= 4; i++) { ctx.beginPath(); ctx.arc(sun[0], sun[1], sun[2] + i * 30 * u, 0, Math.PI * 2); ctx.stroke(); }
  }
  if (fx.dots) halftone(ctx, { cx: 0, cy: H * 0.98, r: 460 * u, step: 28 * u, size: 11 * u, color: pal.primary, strength: 0.16 });
}

/** The foot on a card of its own, floating over the ground. */
export function floatingFoot(ctx, env, b, r = 30) {
  const { f, pal } = env;
  const pad = 24 * f.u;
  shadowed(ctx, { y: 14 * f.u, blur: 46 * f.u, color: alpha(mix(pal.ink, pal.primary, 0.3), 0.2) }, () => fillBox(ctx, b.x, b.y, b.w, b.h, '#ffffff', r * f.u));
  footRow(ctx, env, { x: b.x + pad * 1.4, y: b.y + pad * 0.7, w: b.w - pad * 2.1, h: b.h - pad * 1.4 }, surface(pal, '#ffffff'), { r: 14 * f.u });
}

function daylight(ctx, env, content) {
  const { f, pal } = env;
  const { W, H, u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.45));
  const fh = footHeight(f, 226, 206, 250);
  const z = zones(f, { foot: fh, gap: 44 });
  const body = compose(ctx, env, content, z, { s, body: { rows: 'plain', lead: 'chip', shape: 'circle', radius: 28 }, head: { size: f.head * 1.08, hl: { mode: 'color', color: s.accent }, lh: 1.0 } });
  const sunS = surface(pal, pal.secondary);
  const sun = f.wide ? [W, 0, 190 * u] : [W * 0.97, f.kind === 'story' ? 120 : 10, (f.kind === 'story' ? 250 : 216) * u];
  return {
    ok: body.ok,
    paint() {
      sunGround(ctx, env, sun);
      skyline(ctx, env, 0, H, f.wide ? W * 0.5 : W, f.wide ? H * 0.34 : (H - z.foot.y) + 130 * u, s.bg, 0.2, pal.primary);
      eventLogo(ctx, env, z.logo.x, z.logo.y, z.logo.w, z.logo.h, s);
      body.paint();
      floatingFoot(ctx, env, z.foot);
      if (f.wide) pageMark(ctx, env, z.words.x + z.words.w, z.logo.y + z.logo.h / 2 - 10 * u, s);
      else pageMark(ctx, env, W - f.m * 0.6, z.logo.y + z.logo.h / 2 - 10 * u, sunS);
    },
  };
}

// ---- Classic: centred, a band above and below ---------------------------------------------

/** A ring round a portrait. */
export function ring(ctx, x, y, w, h, s) {
  ctx.strokeStyle = s.deco2;
  ctx.lineWidth = Math.min(6.5, Math.max(3, w * 0.022));
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, w / 2 + ctx.lineWidth * 1.4, 0, Math.PI * 2);
  ctx.stroke();
}

/** Three columns at the foot: what scanning gets you, the QR over the band's edge, the dates; the brands under them. */
export function classicFoot(ctx, env, band, footTop, q, base) {
  const { f, pal, kit } = env;
  const { W, u } = f;
  const qx = (W - q) / 2;
  fillBox(ctx, qx - 10, footTop - q * 0.38 - 10, q + 20, q + 20, pal.secondary, 14);
  qrTile(ctx, env, qx, footTop - q * 0.38, q, 6);
  const m = f.m * 0.6;
  const side = qx - m - 34 * u;
  const mid = footTop + q * 0.31 + 8 * u;
  const cta = setText(ctx, env.cta, { w: side, h: q * 0.62, size: 34 * u, min: 24, lines: 4, weight: 700, lh: 1.18, balance: true });
  paintText(ctx, cta, m, mid - cta.h / 2, { color: band.text, w: side, align: 'center' });
  const rx = qx + q + 34 * u;
  const dates = setText(ctx, kit.event.dates ?? kit.event.name, { w: side, size: 40 * u, min: 24, lines: 2, role: 'head', balance: true, lh: 1.1 });
  const city = setText(ctx, kit.promo?.city ?? kit.short ?? '', { w: side, size: 27 * u, min: 24, lines: 2, weight: 600, balance: true });
  const ty = mid - (dates.h + city.h + 12 * u) / 2;
  paintText(ctx, dates, rx, ty, { color: band.text, w: side, align: 'center' });
  paintText(ctx, city, rx, ty + dates.h + 12 * u, { color: band.muted, w: side, align: 'center' });
  lockup(ctx, env, W / 2, base - 58 * u, 62 * u, band, { align: 'center' });
}

/** The two bands, the accent line along each, the site's pattern in them. */
export function classicBands(ctx, env, band, bandH, footTop) {
  const { f, pal } = env;
  const { W, H, u } = f;
  fillBox(ctx, 0, 0, W, bandH, band.bg);
  fillBox(ctx, 0, bandH, W, 8 * u, pal.secondary);
  fillBox(ctx, 0, footTop, W, H - footTop, band.bg);
  fillBox(ctx, 0, footTop - 8 * u, W, 8 * u, pal.secondary);
  if (env.art.pattern) {
    fillWithPattern(ctx, env.art.pattern, band.text, 0, 0, W, bandH, 110 * u, 0.12);
    fillWithPattern(ctx, env.art.pattern, band.text, 0, footTop, W, H - footTop, 110 * u, 0.08);
  }
}

/** The event's logo on a plate that hangs over the band's edge. */
export function hangingPlate(ctx, env) {
  const { f, pal } = env;
  const { W, u } = f;
  const lh = f.logo + 22 * u;
  const lw = Math.min(W * 0.46, lh * 2.5);
  shadowed(ctx, { y: 8, blur: 28, color: 'rgba(15,23,42,0.18)' }, () => fillBox(ctx, (W - lw) / 2, f.top - 12 * u, lw, lh, '#ffffff', 16 * u));
  eventLogo(ctx, env, (W - lw) / 2 + 18 * u, f.top - 2 * u, lw - 36 * u, lh - 20 * u, surface(pal, '#ffffff'), { align: 'center' });
}

function classic(ctx, env, content) {
  const { f, pal, fx, kit } = env;
  const { W, H, u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.3));
  const band = solid(pal);
  const look = { rows: 'card', lead: 'chip', shape: 'circle', align: 'center', radius: 18, frame: ring, small: 0.86, solo: false };
  const o = { s, align: 'center', kicker: { mode: 'rules' }, body: look, head: { hl: { mode: 'underline', fill: pal.secondary, color: s.accent }, lh: 1.14 } };
  if (f.wide) {
    const lw = W * 0.44;
    const q = f.kind === 'link' ? 176 : 210;
    const pad = f.m * 0.9;
    const wy = f.top + f.logo + 26 * u;
    const cta = setText(ctx, env.cta, { w: lw - pad, size: 26 * u, min: 24, lines: 2, weight: 700, lh: 1.16, balance: true });
    const foot = H - f.bottom - cta.h - 24 * u - q;
    const words = column(ctx, env, content, { x: pad, y: wy, w: lw - 2 * pad, h: foot - 26 * u - wy }, { ...o, s: band, parts: ['kicker', 'head', 'line'], body: null, anchor: 'middle', head: { ...o.head, hl: { mode: 'color', color: band.accent }, lh: 1.06 } });
    const right = { x: lw + pad, y: f.top, w: W - lw - 2 * pad, h: H - f.top - f.bottom - 74 * u };
    const body = column(ctx, env, content, right, { ...o, parts: ['body'], anchor: 'middle' });
    return {
      ok: body.ok,
      paint() {
        fillBox(ctx, 0, 0, W, H, s.bg);
        groundEffects(ctx, s, fx, { glow: [[W, 0, H * 0.7]], dots: [W, H, H * 0.5], waves: { area: [lw, 0, W - lw, H], edge: 'bottom', depth: 150 * u } });
        fillBox(ctx, 0, 0, lw, H, band.bg);
        fillBox(ctx, lw, 0, 8 * u, H, pal.secondary);
        if (env.art.pattern) fillWithPattern(ctx, env.art.pattern, band.text, 0, 0, lw, H, 120 * u, 0.07);
        eventLogo(ctx, env, pad, f.top, lw - 2 * pad, f.logo, band, { align: 'center' });
        words.paint();
        qrTile(ctx, env, (lw - q) / 2, foot, q);
        paintText(ctx, cta, 0, H - f.bottom - cta.h, { color: band.text, w: lw, align: 'center' });
        body.paint();
        lockup(ctx, env, right.x, H - f.bottom - 48 * u, 48 * u, s);
        if (!pageMark(ctx, env, right.x + right.w, H - f.bottom - 34 * u, s)) iconLine(ctx, 'calendar', whenWhere(kit), right.x + right.w * 0.46, H - f.bottom - 36 * u, right.w * 0.54, s, f, { align: 'right' });
      },
    };
  }
  const bandH = f.top + f.logo * 0.62;
  const q = footHeight(f, 222, 206, 240);
  const base = f.kind === 'story' ? f.end : H - 30 * u;
  const footTop = base - q * 0.62 - 78 * u;
  const y = f.top + f.logo + 40 * u;
  const col = column(ctx, env, content, { x: f.m, y, w: f.w, h: footTop - q * 0.38 - 30 * u - y }, o);
  return {
    ok: col.ok,
    paint() {
      fillBox(ctx, 0, 0, W, H, s.bg);
      groundEffects(ctx, s, fx, { glow: [[W * 0.5, H * 0.36, W * 0.7, 0.8]], dots: [W, footTop, 330 * u], waves: { area: [0, bandH, W, footTop - bandH], edge: 'bottom', depth: 150 * u } });
      skyline(ctx, env, 0, footTop + 1, W, 190 * u, s.bg, 0.2, s.deco);
      classicBands(ctx, env, band, bandH, footTop);
      hangingPlate(ctx, env);
      col.paint();
      classicFoot(ctx, env, band, footTop, q, base);
      pageMark(ctx, env, W - f.m, bandH + 34 * u, s);
    },
  };
}

// ---- Poster: full colour, type as big as the sheet --------------------------------------------

/** A headline in capitals whose every line fills the width (capped at `most`, so a short line isn't a wall). */
export function wallOfType(ctx, text, w, h, most, auto = true) {
  let best = null;
  for (let n = 1; n <= 6; n++) {
    const base = setText(ctx, text, { w, size: 400, min: 10, lines: n, role: 'head', upper: true, auto, track: -0.01, balance: true });
    if (!base.lines.length || base.lines.length > n) continue;
    const lines = base.lines.map((line) => {
      const k = Math.min(w / line.w, most / base.size);
      const scaled = { w: line.w * k, words: line.words.map((x) => ({ ...x, x: x.x * k, w: x.w * k, parts: x.parts.map((p) => ({ ...p, x: p.x * k, w: p.w * k })) })) };
      return { ...base, size: base.size * k, up: base.up * k, down: 0, w: line.w * k, h: base.up * k, lines: [scaled] };
    });
    // The space over a line, from its own size and the one above it.
    lines.forEach((l, i) => { l.gap = i ? (l.size + lines[i - 1].size) * 0.1 : 0; });
    const total = lines.reduce((sum, l) => sum + l.h + l.gap, 0);
    const k = Math.min(1, h / total);
    const area = lines.reduce((sum, l) => sum + l.w * l.h, 0) * k * k;
    if (!best || area > best.area) best = { lines, total: total * k, k, area, smallest: Math.min(...lines.map((l) => l.size)) * k };
    if (base.lines.length < n) break;
  }
  return best && {
    ...best,
    paint(c, x, y, s) {
      c.save();
      c.translate(x, y);
      c.scale(best.k, best.k);
      let ly = 0;
      best.lines.forEach((l) => {
        ly += l.gap;
        paintText(c, l, 0, ly, { color: s.text, hl: { mode: 'color', color: s.accent } });
        ly += l.h;
      });
      c.restore();
    },
  };
}

function poster(ctx, env, content) {
  const { f, pal, fx } = env;
  const { W, H, u } = f;
  const s = solid(pal);
  const slab = surface(pal, pal.secondary);
  const fh = f.wide ? (f.kind === 'link' ? 196 : 226) : footHeight(f, 236, 218, 250);
  const m = f.m * 0.86;
  const footTop = f.kind === 'story' ? f.end - fh + 30 : H - fh;
  const top = f.top;
  const lw = f.wide ? W * 0.5 - m * 1.5 : W - 2 * m;
  const look = { rows: 'slab', lead: f.kind === 'link' ? 'none' : 'bare', shape: 'square', titleRole: 'head', radius: 0, gap: 12 };
  const bodyS = { ...s, accent: s.text, muted: s.text };
  const kw = lw * (f.wide ? 0.6 : 0.5);
  const kick = setText(ctx, content.kicker ?? '', { w: kw, size: 28 * u, min: 24, lines: 2, weight: 700, upper: true, track: 0.04, lh: 1.2, balance: true, hl: false });
  const line = content.line ? setText(ctx, content.line, { w: lw, size: 32 * u, min: 24, lines: 3, weight: 600, lh: 1.3, balance: true }) : null;
  const y0 = top + f.logo + 38 * u;
  const lineH = line ? line.h + 34 * u : 0;
  const room = footTop - 36 * u - y0 - lineH;
  let set = null;
  let body = null;
  for (const part of f.wide ? [1] : [0.54, 0.46, 0.38, 0.3, 0.24].filter((p) => p <= (content.headMost ?? 1))) {
    env.give = Math.min(env.give ?? 1, part);
    set = wallOfType(ctx, content.headline, lw, room * part, (f.kind === 'story' ? 240 : (f.wide ? 160 : 200)) * u);
    const by = f.wide ? top : y0 + (set?.total ?? 0) + lineH + 40 * u;
    body = column(ctx, env, content, { x: f.wide ? W * 0.5 + m * 0.5 : m, y: by, w: f.wide ? W * 0.5 - m * 1.5 : lw, h: (f.wide ? H - f.bottom - (env.page?.total > 1 ? 50 * u : 0) : footTop - 34 * u - (env.page?.total > 1 ? 34 * u : 0)) - by }, { s: bodyS, parts: ['body'], body: look, anchor: f.wide ? 'middle' : 'share' });
    if (body.ok) break;
  }
  return {
    ok: body.ok,
    paint() {
      fillBox(ctx, 0, 0, W, H, s.bg);
      groundEffects(ctx, s, fx, { glow: [[W * 0.9, H * 0.1, W * 0.6, f.wide ? 0.45 : 0.8], [0, footTop, W * 0.5, f.wide ? 0.2 : 0.5]], dots: [W, f.wide ? 0 : H * 0.42, 420 * u], waves: { area: [0, 0, W, f.wide ? H : footTop], edge: 'bottom', depth: 220 * u, colors: [mix(s.bg, s.dark ? '#000000' : '#ffffff', 0.4)] } });
      skyline(ctx, env, f.wide ? W * 0.5 : 0, f.wide ? H : footTop, f.wide ? W * 0.5 : W, 320 * u, s.bg, 0.3, mix(pal.primary, '#000000', 0.45));
      eventLogo(ctx, env, m, top, lw - kw - 14 * u, f.logo, s, { plate: 0 });
      paintText(ctx, kick, m + lw - kw, top + (f.logo - kick.h) / 2, { color: s.text, w: kw, align: 'right' });
      set?.paint(ctx, m, y0, s);
      if (line) paintText(ctx, line, m, y0 + (set?.total ?? 0) + 34 * u, { color: s.text, hl: { mode: 'color', color: s.accent } });
      body.paint();
      fillBox(ctx, 0, footTop, f.wide ? W * 0.5 - m * 0.5 : W, f.kind === 'story' ? fh : H - footTop, slab.bg);
      footRow(ctx, env, { x: m, y: footTop + 20 * u, w: lw - (f.wide ? m * 0.25 : 0), h: fh - 40 * u }, slab, { r: 0, role: 'head', size: 40 });
      if (f.wide) pageMark(ctx, env, W - m, H - f.bottom - 24 * u, s);
      else pageMark(ctx, env, W - m, footTop - 42 * u, s);
    },
  };
}

// ---- Frame: a mat, a double border, a plaque -----------------------------------------------------

/** The mat with the site's pattern, the paper on it, and the double line with its corners turned in. Returns the inner box. */
export function matAndBorder(ctx, env, s, footY, kickerSet) {
  const { f, pal, fx } = env;
  const { W, H, u } = f;
  const m = framePaper(f);
  fillBox(ctx, 0, 0, W, H, mix(pal.primary, pal.ink, 0.35));
  if (env.art.pattern) fillWithPattern(ctx, env.art.pattern, pal.secondary, 0, 0, W, H, 96 * u, 0.5);
  else if (fx.dots) halftone(ctx, { cx: W / 2, cy: H / 2, r: Math.hypot(W, H) * 0.9, step: 22 * u, size: 8 * u, color: pal.secondary, strength: 0.5 });
  shadowed(ctx, { y: 10, blur: 40, color: 'rgba(0,0,0,0.35)' }, () => fillBox(ctx, m.x, m.y, m.w, m.h, s.bg));
  ctx.save();
  ctx.beginPath();
  ctx.rect(m.x, m.y, m.w, m.h);
  ctx.clip();
  groundEffects(ctx, s, fx, { glow: [[m.x, m.y, m.w * 0.5], [m.x + m.w, m.y + m.h, m.w * 0.5]], dots: env.art.pattern ? [m.x + m.w, m.y + m.h * 0.55, 300 * u] : null, waves: { area: [m.x, m.y, m.w, footY - m.y], edge: 'bottom', depth: 104 * u } });
  skyline(ctx, env, m.x, footY, m.w, 150 * u, s.bg, 0.08, s.deco);
  ctx.restore();
  const i = 22 * u;
  const c = 30 * u;
  for (const [d, width] of [[0, 4 * u], [10 * u, 1.5 * u]]) {
    const [x, y, w, h] = [m.x + i + d, m.y + i + d, m.w - 2 * (i + d), m.h - 2 * (i + d)];
    ctx.strokeStyle = s.accent;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x + c, y); ctx.lineTo(x + w - c, y); ctx.arc(x + w, y, c, Math.PI, Math.PI / 2, true);
    ctx.lineTo(x + w, y + h - c); ctx.arc(x + w, y + h, c, -Math.PI / 2, Math.PI, true);
    ctx.lineTo(x + c, y + h); ctx.arc(x, y + h, c, 0, -Math.PI / 2, true);
    ctx.lineTo(x, y + c); ctx.arc(x, y, c, Math.PI / 2, 0, true);
    ctx.closePath();
    ctx.stroke();
  }
  for (const [x, y] of [[m.x + i, m.y + i], [m.x + m.w - i, m.y + i], [m.x + i, m.y + m.h - i], [m.x + m.w - i, m.y + m.h - i]]) disc(ctx, x, y, 7 * u, pal.secondary);
  if (kickerSet?.lines.length) {
    const kw = kickerSet.w + 52 * u;
    fillBox(ctx, (W - kw) / 2, m.y + i - 20 * u, kw, 50 * u, s.bg);
    paintText(ctx, kickerSet, (W - kickerSet.w) / 2, m.y + i + 5 * u - kickerSet.h / 2, { color: s.accent });
  }
}

export function framePaper(f) {
  const o = 46 * f.u;
  return f.kind === 'story' ? { x: o, y: 190, w: f.W - 2 * o, h: f.H - 400 } : { x: o, y: o, w: f.W - 2 * o, h: f.H - 2 * o };
}

function frame(ctx, env, content) {
  const { f, pal } = env;
  const { u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.35));
  const plaque = surface(pal, mix(pal.primary, pal.ink, 0.35));
  const p = framePaper(f);
  const i = 22 * u;
  const pad = (f.kind === 'link' ? 40 : 56) * u;
  const fh = f.wide ? (f.kind === 'link' ? 196 : 212) : footHeight(f, 216, 206, 234);
  const kicker = setText(ctx, content.kicker ?? '', { w: p.w * (f.wide ? 0.5 : 0.7), size: 26 * u, min: 24, lines: 1, weight: 700, upper: true, track: 0.08, hl: false });
  const inner = { x: p.x + i + pad, y: p.y + i + 46 * u, w: p.w - 2 * (i + pad), b: p.y + p.h - i - 24 * u };
  const lh = f.logo * 0.94;
  const opts = {
    s, align: 'center', parts: ['head', 'line', 'body'], wordsAnchor: 'middle',
    body: { rows: 'line', lead: 'bare', shape: 'arch', ratio: 1.16, align: 'center', radius: 0, small: 0.92, solo: false },
    head: { hl: { mode: 'color', color: s.accent }, lh: 1.06 },
  };
  const gx = 56 * u;
  const lw = f.wide ? (inner.w - gx) * 0.48 : inner.w;
  const wy = inner.y + lh + 28 * u;
  const foot = { x: f.wide ? inner.x - 20 * u : p.x + i + 16 * u, y: inner.b - fh, w: f.wide ? lw + 20 * u : p.w - 2 * i - 32 * u, h: fh };
  const words = { x: inner.x, y: wy, w: lw, h: foot.y - 28 * u - wy };
  const col = compose(ctx, env, content, { words, body: f.wide ? { x: inner.x + lw + gx, y: inner.y, w: inner.w - lw - gx, h: inner.b - inner.y } : null }, opts);
  return {
    ok: col.ok,
    paint() {
      matAndBorder(ctx, env, s, f.wide ? p.y + p.h : foot.y, kicker);
      eventLogo(ctx, env, words.x, inner.y, lw, lh, s, { align: 'center' });
      col.paint();
      framePlaque(ctx, env, foot, plaque);
      pageMark(ctx, env, f.wide ? inner.x + lw : p.x + p.w - i - 46 * u, p.y + i + 44 * u, s);
    },
  };
}

export function framePlaque(ctx, env, b, plaque) {
  const u = env.f.u;
  fillBox(ctx, b.x, b.y, b.w, b.h, plaque.bg);
  strokeBox(ctx, b.x + 8 * u, b.y + 8 * u, b.w - 16 * u, b.h - 16 * u, alpha(env.pal.secondary, 0.8), 2);
  const p = 20 * u;
  footRow(ctx, env, { x: b.x + p * 1.8, y: b.y + p, w: b.w - p * 3, h: b.h - 2 * p }, plaque, { r: 4 });
}

// ---- Ticket: notches, a tear line, a stub ------------------------------------------------------------

function ticket(ctx, env, content) {
  const { f, pal, fx, kit } = env;
  const { W, H, u } = f;
  const ground = surface(pal, mix(pal.primary, pal.ink, 0.18));
  const s = surface(pal, '#ffffff');
  const head = solid(pal);
  const stubColor = mix('#ffffff', pal.secondary, 0.16);
  const st = surface(pal, stubColor);
  const o = (f.kind === 'link' ? 36 : 48) * u;
  const [x, y, w, h] = [o, f.kind === 'story' ? 200 : o, W - 2 * o, H - (f.kind === 'story' ? 420 : 2 * o)];
  const notch = 26 * u;
  const pad = 44 * u;
  const stub = f.wide ? (f.kind === 'link' ? 270 : 350) : footHeight(f, 250, 240, 280);
  const headH = f.logo + 32 * u;
  const meta = [['Date', kit.event.dates], ['Place', kit.promo?.city || kit.event.place], kit.promo?.ticket ? ['From', kit.promo.ticket] : (kit.promo?.sessions ? ['Sessions', String(kit.promo.sessions)] : null)].filter((m) => m?.[1]);
  const metaH = 92 * u;
  const bw = f.wide ? w - stub : w;
  const top = y + headH + 32 * u;
  const bottom = (f.wide ? y + h : y + h - stub) - metaH - 24 * u;
  const opts = {
    s, parts: ['head', 'line', 'body'], wordsAnchor: 'middle',
    body: { rows: 'line', lead: 'tile', shape: 'soft', radius: 10, small: 0.8 },
    head: { hl: { mode: 'marker', fill: mix('#ffffff', pal.secondary, 0.55), on: s.text }, lh: 1.08 },
  };
  const words = { x: x + pad, y: top, w: f.wide ? (bw - 2 * pad) * 0.47 : bw - 2 * pad, h: bottom - top };
  const col = compose(ctx, env, content, { words, body: f.wide ? { x: words.x + words.w + 40 * u, y: top, w: bw - 2 * pad - words.w - 40 * u, h: bottom - top } : null }, opts);
  return {
    ok: col.ok,
    paint() {
      const rnd = seeded(kit.event.seed ?? 7);
      fillBox(ctx, 0, 0, W, H, ground.bg);
      groundEffects(ctx, ground, fx, { glow: [[W, 0, W * 0.7], [0, H, W * 0.6]], dots: [W * 0.5, 0, W * 0.7], waves: { area: [0, 0, W, H], edge: 'bottom', depth: 190 * u } });
      if (env.art.pattern) fillWithPattern(ctx, env.art.pattern, ground.text, 0, 0, W, H, 120 * u, 0.07);
      // The notches are cut out of the ticket, so the ground shows through them.
      const holes = f.wide ? [[x + bw, y], [x + bw, y + h]] : [[x, y + h - stub], [x + w, y + h - stub]];
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      holes.forEach(([hx, hy]) => { ctx.moveTo(hx + notch, hy); ctx.arc(hx, hy, notch, 0, Math.PI * 2); });
      ctx.clip('evenodd');
      shadowed(ctx, { y: 16, blur: 50, color: 'rgba(0,0,0,0.34)' }, () => fillBox(ctx, x, y, w, h, '#ffffff', 24 * u));
      if (f.wide) fillBox(ctx, x + bw, y, stub, h, stubColor, [0, 24 * u, 24 * u, 0]);
      else fillBox(ctx, x, y + h - stub, w, stub, stubColor, [0, 0, 24 * u, 24 * u]);
      fillBox(ctx, x, y, bw, headH, head.bg, f.wide ? [24 * u, 0, 0, 0] : [24 * u, 24 * u, 0, 0]);
      ctx.restore();
      eventLogo(ctx, env, x + pad, y + 16 * u, bw * 0.4, f.logo, head);
      const k = setText(ctx, content.kicker ?? '', { w: bw * 0.5 - pad, size: 28 * u, min: 24, lines: 2, weight: 700, upper: true, track: 0.06, lh: 1.2, balance: true, hl: false });
      paintText(ctx, k, x + bw * 0.5, y + (headH - k.h) / 2, { color: head.text, w: bw * 0.5 - pad, align: 'right' });
      col.paint();
      // The printed strip: date, place, price.
      const my = bottom + 24 * u;
      rule(ctx, x + pad, my, x + bw - pad, my, s.text, 2.5);
      const cw = (bw - 2 * pad - (env.page?.total > 1 ? 110 * u : 0)) / Math.max(1, meta.length);
      meta.forEach(([label, value], i) => {
        const cx = x + pad + i * cw;
        if (i) rule(ctx, cx - 14 * u, my + 16 * u, cx - 14 * u, my + metaH - 14 * u, s.line, 2);
        const l = setText(ctx, label, { w: cw - 24 * u, size: 24, min: 20, lines: 1, weight: 600, upper: true, track: 0.08 });
        const v = setText(ctx, value, { w: cw - 28 * u, size: 31 * u, min: 20, lines: 1, weight: 700 });
        const ty = my + (metaH - l.h - v.h - 11 * u) / 2;
        paintText(ctx, l, cx, ty, { color: s.accent });
        paintText(ctx, v, cx, ty + l.h + 11 * u, { color: s.text });
      });
      if (f.wide) {
        const tx = x + bw;
        rule(ctx, tx, y + notch * 1.5, tx, y + h - notch * 1.5, s.text, 3 * u, [3 * u, 13 * u]);
        const q = Math.min(stub - 60 * u, 230);
        const barsY = y + h - 146 * u;
        const cta = setText(ctx, env.cta, { w: stub - 52 * u, h: barsY - y - q - 80 * u, size: 33 * u, min: 24, lines: 6, weight: 700, lh: 1.18, balance: true });
        qrTile(ctx, env, tx + (stub - q) / 2, y + 34 * u, q);
        paintText(ctx, cta, tx + 26 * u, y + 34 * u + q + Math.max(20 * u, (barsY - y - 34 * u - q - cta.h) / 2), { color: st.text, w: stub - 52 * u, align: 'center' });
        bars(ctx, tx + 34 * u, barsY, stub - 68 * u, 48 * u, st.text, rnd);
        lockup(ctx, env, tx + stub / 2, y + h - 76 * u, 44 * u, st, { align: 'center', w: stub - 40 * u });
        pageMark(ctx, env, x + bw - pad, my + metaH / 2 - 10 * u, s);
      } else {
        const ty = y + h - stub;
        rule(ctx, x + notch * 1.5, ty, x + w - notch * 1.5, ty, s.text, 3 * u, [3 * u, 13 * u]);
        ctx.save();
        ctx.translate(x + w - 30 * u, ty + 34 * u);
        ctx.rotate(Math.PI / 2);
        bars(ctx, 0, 0, stub - 68 * u, 44 * u, st.text, rnd);
        ctx.restore();
        footRow(ctx, env, { x: x + pad, y: ty + 26 * u, w: w - pad - 104 * u, h: stub - 52 * u }, st, { r: 6, when: false });
        pageMark(ctx, env, x + w - pad, my + metaH / 2 - 10 * u, s);
      }
    },
  };
}

// ---- Magazine: a masthead, two uneven columns ------------------------------------------------------------

/** A tall picture: the site's photo in the brand's two tones, else its pattern and the topic's icon on colour. */
export function tallPicture(ctx, env, b, name) {
  if (b.h < 60) return;
  const { art, pal, f } = env;
  const s = solid(pal);
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x, b.y, b.w, b.h);
  ctx.clip();
  fillBox(ctx, b.x, b.y, b.w, b.h, s.bg);
  const photo = art.photo && duotone(art.photo, mix(pal.primary, '#000000', 0.55), mix(pal.paper, '#ffffff', 0.3), env.scale);
  if (photo) drawCover(ctx, photo, b.x, b.y, b.w, b.h, focusOf(art.photo));
  else {
    if (art.pattern) fillWithPattern(ctx, art.pattern, s.text, b.x, b.y, b.w, b.h, Math.min(150 * f.u, b.w / 2), 0.2);
    else halftone(ctx, { cx: b.x + b.w, cy: b.y + b.h, r: Math.hypot(b.w, b.h) * 0.9, step: 26 * f.u, size: 14 * f.u, color: s.deco, strength: 0.6 });
    icon(ctx, name, b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w * 0.62, b.h * 0.5), s.text, 1.3);
  }
  ctx.restore();
}

function magazine(ctx, env, content) {
  const { f, pal, fx, kit } = env;
  const { W, H, u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.5));
  const m = f.m * 0.86;
  const w = W - 2 * m;
  const mast = setText(ctx, kit.short ?? kit.event.name ?? 'WordCamp', { w: f.wide ? w * 0.66 : w, size: 400, min: 40, lines: 1, role: 'head', upper: true, track: -0.015, hl: false, h: f.wide ? 104 * u : 190 * u });
  const mastY = f.top - 4 * u;
  const issueY = mastY + mast.h + 24 * u;
  const issueH = 54 * u;
  const y0 = issueY + issueH + 34 * u;
  const end = f.end - (f.wide ? 0 : 64 * u);
  const nw = w * (f.wide ? 0.22 : 0.3);
  const gx = 40 * u;
  const main = { x: m + nw + gx, y: y0, w: w - nw - gx, h: end - y0 - (f.wide ? 0 : 26 * u) };
  const look = { rows: 'line', lead: 'number', shape: 'square', ratio: 1.12, align: 'left', small: 0.74, radius: 0 };
  const opts = { s, body: look, parts: ['head', 'line', 'body'], head: { size: f.head * 0.92, hl: { mode: 'color', color: s.accent }, lh: 1.02 } };
  const col = compose(ctx, env, content, f.wide ? { words: { ...main, w: main.w * 0.46 }, body: { ...main, x: main.x + main.w * 0.5, w: main.w * 0.5 } } : { words: main, body: null }, opts);
  const q = Math.min(nw, 250);
  return {
    ok: col.ok,
    paint() {
      fillBox(ctx, 0, 0, W, H, s.bg);
      groundEffects(ctx, s, fx, { glow: [[W, H * 0.3, W * 0.5, 0.7]], dots: [W, H, 380 * u], waves: { area: [0, y0, W, H - y0], edge: 'bottom', depth: (f.wide ? 84 : 140) * u, lines: 4 } });
      paintText(ctx, mast, m, mastY, { color: s.accent });
      rule(ctx, m, issueY, W - m, issueY, s.text, 5 * u);
      const issue = setText(ctx, whenWhere(kit), { w: w * 0.5, size: 25 * u, min: 24, lines: 1, weight: 600 });
      paintText(ctx, issue, m, issueY + 4 * u + (issueH - issue.h) / 2, { color: s.text });
      // The date twice in a row says nothing new.
      if (!kit.event.dates || !String(content.kicker ?? '').includes(kit.event.dates)) {
        const kick = setText(ctx, content.kicker ?? '', { w: w * 0.48, size: 25 * u, min: 24, lines: 1, weight: 700, upper: true, track: 0.06, hl: false });
        paintText(ctx, kick, m + w * 0.52, issueY + 4 * u + (issueH - kick.h) / 2, { color: s.accent, w: w * 0.48, align: 'right' });
      }
      rule(ctx, m, issueY + issueH, W - m, issueY + issueH, s.text, 1.5);
      col.paint();
      // The narrow column: a picture cut tall, then what scanning gets you.
      const qy = end - (f.wide ? 62 * u : 26 * u) - q;
      const cta = setText(ctx, env.cta, { w: nw, size: 30 * u, min: 24, lines: 5, weight: 700, lh: 1.2, h: 190 * u });
      const ty = qy - cta.h - 20 * u;
      tallPicture(ctx, env, { x: m, y: y0, w: nw, h: ty - 28 * u - y0 }, TOPIC[content.key] ?? 'calendar');
      paintText(ctx, cta, m, ty, { color: s.text });
      qrTile(ctx, env, m, qy, q, 0);
      strokeBox(ctx, m, qy, q, q, s.text, 2.5);
      rule(ctx, m + nw + gx / 2, y0, m + nw + gx / 2, end - (f.wide ? 0 : 26 * u), s.line, 1.5);
      if (f.wide) {
        lockup(ctx, env, m, end - 40 * u, 40 * u, s, { w: nw });
        if (!pageMark(ctx, env, W - m, mastY + mast.h / 2 - 10 * u, s)) eventLogo(ctx, env, W - m - w * 0.28, mastY, w * 0.28, mast.h, s, { align: 'right' });
      } else {
        rule(ctx, m, end, W - m, end, s.text, 1.5);
        lockup(ctx, env, m, end + 16 * u, 46 * u, s);
        if (!pageMark(ctx, env, W - m, end + 30 * u, s)) eventLogo(ctx, env, W - m - 260 * u, end + 8 * u, 260 * u, 62 * u, s, { align: 'right' });
      }
    },
  };
}

// ---- Split: colour or picture on one side, words on the other -----------------------------------------------

function split(ctx, env, content) {
  const { f, pal, fx, kit } = env;
  const { W, H, u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.6));
  const c = solid(pal);
  const cw = Math.round(W * (f.wide ? 0.34 : 0.36));
  const pad = 40 * u;
  const edge = 10 * u;
  const x = cw + pad * 1.1;
  const right = f.m * 0.8;
  const opts = {
    s, kicker: { mode: 'tag' },
    body: { rows: 'line', lead: 'bare', shape: 'petal', ratio: 1, small: 0.86, most: 1.2, radius: 0, align: 'center' },
    head: { size: f.head * (f.wide ? 0.9 : 0.76), hl: { mode: 'color', color: s.accent }, lh: 1.02, lines: 5 },
  };
  const col = column(ctx, env, content, { x, y: f.top, w: W - x - right, h: f.end - f.top - 78 * u }, opts);
  return {
    ok: col.ok,
    paint() {
      fillBox(ctx, 0, 0, W, H, s.bg);
      groundEffects(ctx, s, fx, { glow: [[W, 0, W * 0.4]], dots: [W, H, 330 * u], waves: { area: [cw, 0, W - cw, H], edge: 'right', depth: 120 * u } });
      const iw = cw - 2 * pad - edge;
      const q = Math.min(iw, f.kind === 'link' ? 190 : 250 * u);
      const qy = f.end - q;
      const when = setText(ctx, whenWhere(kit), { w: iw, size: 25 * u, min: 24, lines: 2, weight: 600, lh: 1.24 });
      const cta = setText(ctx, env.cta, { w: iw, size: 38 * u, min: 24, lines: 4, role: 'head', lh: 1.1 });
      const ty = qy - when.h - cta.h - 40 * u;
      colourColumn(ctx, env, cw, ty - 30 * u, TOPIC[content.key] ?? 'calendar');
      fillBox(ctx, cw - edge, 0, edge, H, pal.secondary);
      eventLogo(ctx, env, pad, f.top, iw, f.logo, c, env.art.photo ? { plate: 10 } : {});
      paintText(ctx, cta, pad, ty, { color: c.text });
      paintText(ctx, when, pad, qy - when.h - 24 * u, { color: c.text });
      qrTile(ctx, env, pad, qy, q);
      col.paint();
      lockup(ctx, env, x, f.end - 48 * u, 48 * u, s);
      pageMark(ctx, env, W - right, f.end - 34 * u, s);
    },
  };
}

/** A column of the main colour: the site's photo fills it down to `until` and melts into it; without one, its pattern and an icon. */
export function colourColumn(ctx, env, cw, until, name) {
  const { f, pal } = env;
  const { H, u } = f;
  const c = solid(pal);
  fillBox(ctx, 0, 0, cw, H, c.bg);
  const photo = env.art.photo && duotone(env.art.photo, mix(pal.primary, '#000000', 0.6), mix(pal.primary, '#ffffff', 0.85), env.scale);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, cw, H);
  ctx.clip();
  if (photo) {
    drawCover(ctx, photo, 0, 0, cw, until, focusOf(env.art.photo));
    const g = ctx.createLinearGradient(0, until * 0.55, 0, until);
    g.addColorStop(0, alpha(pal.primary, 0));
    g.addColorStop(1, pal.primary);
    ctx.fillStyle = g;
    ctx.fillRect(0, until * 0.55, cw, until * 0.45 + 2);
  } else {
    if (env.art.pattern) fillWithPattern(ctx, env.art.pattern, c.text, 0, 0, cw, H, 150 * u, 0.1);
    if (env.fx.glow) glow(ctx, cw * 0.8, H * 0.2, cw, pal.secondary, 0.5, true);
    if (name) icon(ctx, name, cw * 0.48, (f.top + f.logo + until) / 2, Math.min(cw * 0.56, (until - f.top - f.logo) * 0.7), c.accent, 1.2);
  }
  ctx.restore();
}

// ---- Minimal: type, hairlines, one accent ------------------------------------------------------------------------

function minimal(ctx, env, content) {
  const { f, pal } = env;
  const { u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.82));
  const z = zones(f, { foot: footHeight(f, 212, 210, 232), gap: 58, inset: f.kind === 'link' ? 0 : 18 * u });
  const body = compose(ctx, env, content, z, {
    s, gap: 30,
    body: { rows: 'line', lead: 'none', shape: 'square', most: 1.2, radius: 0, align: 'left', gap: 20, small: 0.85 },
    head: { size: f.head * 1.04, weight: 700, hl: { mode: 'color', color: s.accent }, lh: 1.0, track: -0.02 },
  });
  return {
    ok: body.ok,
    paint() {
      quietGround(ctx, env, s);
      eventLogo(ctx, env, z.logo.x, z.logo.y, z.logo.w, z.logo.h * 0.86, s);
      pageMark(ctx, env, z.foot.x + z.foot.w, z.logo.y + z.logo.h / 2 - 14 * u, s);
      body.paint();
      const b = z.foot;
      rule(ctx, b.x, b.y, b.x + b.w, b.y, s.text, 2);
      footRow(ctx, env, { x: b.x, y: b.y + 20 * u, w: b.w, h: b.h - 20 * u }, s, { size: 32 });
    },
  };
}

/** The effects at a whisper: a wash in one corner, a thread of dots down the edge, a single contour. */
export function quietGround(ctx, env, s) {
  const { f, pal, fx } = env;
  const { W, H, u } = f;
  fillBox(ctx, 0, 0, W, H, s.bg);
  if (fx.glow) glow(ctx, W, 0, W * 0.42, pal.secondary, 0.16, false);
  if (fx.dots) for (let i = 0; i < 7; i++) disc(ctx, W - 26 * u, H / 2 + (i - 3) * 26 * u, 4.5 * u, i === 3 ? s.accent : alpha(s.text, 0.2));
  if (fx.waves) contours(ctx, { area: [0, 0, W, H], edge: 'bottom', depth: 34 * u, lines: 1, colors: [pal.secondary], strength: 0.8, width: 3 * u });
}

const DRAW = { blueprint, daylight, classic, poster, frame, ticket, magazine, split, minimal };

// ---- Cards -------------------------------------------------------------------------------------------------------

const ITEMS = { photos: 'people', logos: 'logos', list: 'items', tables: 'tables', features: 'rows' };
// More than this on one card is a list, not a post.
const MOST = {
  photos: { portrait: 9, square: 8, story: 12, wide: 8, link: 5 },
  logos: { portrait: 15, square: 12, story: 18, wide: 12, link: 9 },
  list: { portrait: 6, square: 5, story: 8, wide: 5, link: 3 },
  tables: { portrait: 8, square: 8, story: 10, wide: 8, link: 6 },
  features: { portrait: 6, square: 6, story: 6, wide: 6, link: 5 },
};

/** What a card is drawn with: its format, the event, the readable palette, its artwork, effects, QR and pictures. */
export function envOf(size, kit, colors, { artIndex = 0, artAuto = true, effects = {}, cta = 'Scan to open CampBuddy', qr = 'post', page = null, scale = 1, dated = false } = {}) {
  return { f: formatOf(size), kit, dated: Boolean(dated), pal: designPalette(colors), page, scale, cta, art: artSet(artIndex, artAuto), fx: { glow: true, dots: true, waves: true, ...effects }, qr: kit?.event?.qr || kit?.event?.qrShort ? cardQr(kit, qr) : 'https://campbuddy.club', photos: new Map(), logo: null, lockup: null };
}

/** Loads the pictures a card needs into its env: the event's logo, the brands, people's photos or logos. */
export async function loadPictures(env, urls) {
  const wanted = [...new Set(urls.filter(Boolean))];
  const [logo, brands, ...pictures] = await Promise.all([loadRemote(env.kit, env.kit.event.logo || env.kit.event.mark), brandLockup(), ...wanted.map((url) => loadRemote(env.kit, url))]);
  Object.assign(env, { logo, lockup: brands });
  wanted.forEach((url, i) => env.photos.set(url, pictures[i]));
  return env;
}

/** A canvas at a card's size and export scale, its context in card units. */
export function openCard(canvas, f, scale) {
  canvas.width = f.W * scale;
  canvas.height = f.H * scale;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

const postEnv = (content, size, kit, colors, page, scale) => envOf(size, kit, colors, { ...content, page, scale, cta: CTA[content.key], qr: content.key ?? 'post', dated: Boolean(kit?.event?.dates) && String(content.kicker ?? '').includes(kit.event.dates) });

/** The body as the blocks want it: points as rows, the tables' shared place taken out. */
function settled(content) {
  const body = content.body ?? { type: 'none' };
  if (body.type === 'features' && !body.rows?.length) return { ...content, body: { ...body, rows: (body.items ?? []).map((t) => (typeof t === 'string' ? { title: t } : t)) } };
  if (body.type === 'tables' && body.shared === undefined) return { ...content, body: { ...body, shared: sharedPlace(body.tables) } };
  return { ...content, body };
}

/** `items` in `n` runs as even as they can be (7 + 6, never 12 + 1). */
export function evenly(items, n) {
  const out = [];
  for (let i = 0, at = 0; i < n; i++) {
    const size = Math.ceil((items.length - at) / (n - i));
    out.push(items.slice(at, at + size));
    at += size;
  }
  return out;
}

let ruler = null;

/** A post's cards at a size: one, or as many as its people, logos or rows need, shared out evenly. */
export function planPost(content, size, design, colors, kit) {
  const whole = settled(content);
  const { body } = whole;
  const key = ITEMS[body.type];
  if (!key) return [whole];
  const all = body[key] ?? [];
  if (!all.length) return [{ ...whole, body: { type: 'none' } }];
  ruler ??= document.createElement('canvas').getContext('2d');
  const draw = DRAW[design] ?? DRAW.blueprint;
  const env = postEnv(content, size, kit ?? { event: {} }, colors, null, 1);
  // Points too long for one card keep only their titles before they make a second card (a date's details always stay).
  const ways = body.type === 'features' && all.length > 2 && !rowsOf(whole, kit).some((r) => r.date) ? [false, true] : [false];
  const most = (MOST[body.type]?.[env.f.kind] ?? 99) * (body.type === 'photos' && all.length > CROWD ? 4 / 3 : 1);
  for (let n = Math.max(1, Math.ceil(all.length / most)); n <= all.length; n++) {
    env.page = { index: 1, total: n };
    for (const bare of ways) {
      const pages = evenly(all, n).map((items) => ({ ...whole, body: { ...body, bare, of: all.length, [key]: items } }));
      env.give = 1;
      if (pages.every((p) => draw(ruler, env, p).ok) || n === all.length) return pages.map((p) => ({ ...p, headMost: env.give }));
    }
  }
  return [whole];
}

/** Draws one card of a post (planPost) at a size, design and export scale. */
export async function drawEventPost(canvas, size, design, content, kit, colors, page = { index: 1, total: 1 }, scale = 1) {
  const card = settled(content);
  const { body } = card;
  const env = await loadPictures(postEnv(content, size, kit, colors, page, scale), [...(body.people ?? []).map((p) => p.photo), ...(body.photos ?? []), ...(body.logos ?? []).map((l) => l.logo)]);
  const ctx = openCard(canvas, env.f, scale);
  (DRAW[design] ?? DRAW.blueprint)(ctx, env, card).paint();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
