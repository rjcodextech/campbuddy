// One card per person: nine designs, each with its own way to hold a portrait.
// The face is always the largest thing on the card and the name is always whole
// (it wraps or goes smaller, it is never cut). Their talk, table and the event's
// dates follow, as many as the card has room for.

import { MIN_TEXT, portrait, portraitPath } from './blocks.js';
import { alpha, mix, solid, surface } from './color.js';
import { personCta, personHeadline, personRows, roleColor } from './content.js';
import { contours, glow, groundEffects, halftone } from './effects.js';
import { fillWithPattern } from './images.js';
import { eventLogo, fitRows, footRow, lockup, qrTile, skyline, whenWhere } from './layout.js';
import { classicBands, classicFoot, cropMarks, envOf, floatingFoot, footHeight, framePlaque, hangingPlate, loadPictures, openCard, quietGround, sheetFrame, sheetGround, sheetPaper, sunGround, titleBlock } from './posts.js';
import { box, disc, fillBox, rule, shadowed, strokeBox } from './shapes.js';
import { paintText, setText } from './text.js';

export const PEOPLE_DESIGNS = ['blueprint', 'daylight', 'classic', 'polaroid', 'badge', 'split', 'minimal', 'spotlight', 'arch'];

// ---- The words about someone --------------------------------------------------------

/**
 * Role, whole name and rows in the box `b`, fitted together: the name gives way before the first row is lost,
 * the last rows go before anything gets small.
 *   o = { s, align, kicker: 'caps' | 'tag' | 'rules' | 'none', size, lines, upper, hl, gap, rows: look, most, anchor }
 */
function about(ctx, env, person, b, o) {
  const { f } = env;
  const { s, align = 'left' } = o;
  const gap = (o.gap ?? 22) * f.u;
  const tagged = o.kicker === 'tag';
  const ruled = o.kicker === 'rules';
  const label = o.kicker === 'none' ? '' : (o.label ?? personHeadline(person, env.kit));
  const kick = setText(ctx, label, { w: b.w - (tagged ? 40 * f.u : 0) - (ruled ? 170 * f.u : 0), size: Math.max(MIN_TEXT, 27 * f.u), min: MIN_TEXT, lines: 2, weight: 700, track: 0.06, upper: true, balance: true, lh: 1.24, hl: false });
  const kickH = kick.h ? kick.h + (tagged ? 24 * f.u : 0) + gap * 1.1 : 0;
  const all = o.rows ? personRows(person, env.kit).slice(0, o.most ?? 4) : [];
  const after = all.length ? gap * 1.35 + (o.under ? 22 * f.u : 0) : 0;
  let best = null;
  for (const k of [1, 0.88, 0.76, 0.64, 0.54]) {
    const name = setText(ctx, person.name, { w: b.w, h: b.h - kickH, size: (o.size ?? f.head) * k, min: Math.max(34, 38 * f.u), lines: o.lines ?? 3, role: 'head', lh: o.lh ?? 1.02, upper: o.upper, track: -0.012, balance: true, hl: false });
    const top = kickH + name.h + after;
    let rows = null;
    let n = all.length;
    for (; n > 0; n--) {
      const block = fitRows(ctx, all.slice(0, n), b.w, b.h - top, f, { most: 1.24, cols: 1, ...o.rows, align }, s);
      if (block.ok) { rows = block; break; }
    }
    // Their talk is worth a smaller name; the ticket price is not.
    const score = (rows ? 2 + (n - 1) * 0.8 : 0) + (name.over ? -9 : 0) + k * 3;
    if (!best || score > best.score) best = { name, top, rows, n, score };
    if (n === all.length && !name.over) break;
  }
  const { name, top, rows } = best;
  const used = rows ? top + rows.h : kickH + name.h;
  return {
    h: used, count: best.n, name,
    paint(anchor = o.anchor ?? 'share') {
      const spare = Math.max(0, b.h - used);
      let y = b.y + spare * ({ middle: 0.5, bottom: 1, share: 0.22 }[anchor] ?? 0);
      if (kick.h) {
        if (tagged) {
          const pw = kick.w + 40 * f.u;
          const x = align === 'center' ? b.x + (b.w - pw) / 2 : b.x;
          fillBox(ctx, x, y, pw, kick.h + 24 * f.u, s.fill, o.tagRadius ?? 0);
          paintText(ctx, kick, x + 20 * f.u, y + 12 * f.u, { color: s.onFill, w: kick.w, align });
        } else {
          paintText(ctx, kick, b.x, y, { color: o.kickColor ?? s.accent, w: b.w, align });
          if (ruled && kick.lines.length === 1) for (const side of [-1, 1]) fillBox(ctx, b.x + b.w / 2 + side * (kick.w / 2 + 50 * f.u) - 30 * f.u, y + kick.h / 2 - 1.5, 60 * f.u, 3, s.accent);
        }
      }
      y += kickH;
      o.under?.(b.x + (align === 'center' ? (b.w - name.w) / 2 : 0), y, name);
      paintText(ctx, name, b.x, y, { color: o.nameColor ?? s.text, w: b.w, align });
      y += name.h;
      if (rows) rows.nodes(b.x, y + after, anchor === 'share' ? spare * 0.6 : 0).forEach((n) => n.draw(ctx));
    },
  };
}

const photoOf = (env, person) => env.photos.get(person.photo) ?? null;

/** The wide sizes: the portrait's half on the left, then the logo, the words and the foot down the right. */
function wideZones(f, { part = 0.4, gutter = 56, foot = f.kind === 'link' ? 168 : 200, inset = 0 } = {}) {
  const m = f.m + inset;
  const top = f.top + inset * 0.6;
  const end = f.end - inset * 0.6;
  const pw = (f.W - 2 * m) * part;
  const x = m + pw + gutter * f.u;
  const w = f.W - m - x;
  const y = top + f.logo + 26 * f.u;
  return { photo: { x: m, y: top, w: pw, h: end - top }, logo: { x, y: top, w: w * 0.7, h: f.logo }, words: { x, y, w, h: end - foot - 30 * f.u - y }, foot: { x, y: end - foot, w, h: foot } };
}

// ---- Blueprint: a drawing of one person --------------------------------------------------

function blueprint(ctx, env, person) {
  const { f, pal } = env;
  const { W, H, u } = f;
  const s = sheetPaper(pal);
  const e = 24 * u;
  const tone = roleColor(person, pal);
  const look = { s, rows: { rows: 'table', lead: 'tile' } };
  const measure = (x, y, w, h) => {
    // The measuring lines a drawing has round its subject.
    ctx.save();
    for (const [x1, y1, x2, y2] of [[x, y + h + 30 * u, x + w, y + h + 30 * u], [x + w + 30 * u, y, x + w + 30 * u, y + h]]) {
      rule(ctx, x1, y1, x2, y2, s.accent, 2);
      for (const [px, py] of [[x1, y1], [x2, y2]]) rule(ctx, px - (x1 === x2 ? 9 : 0), py - (y1 === y2 ? 9 : 0), px + (x1 === x2 ? 9 : 0), py + (y1 === y2 ? 9 : 0), s.accent, 2);
    }
    ctx.restore();
  };
  sheetGround(ctx, env, s, f.wide ? 240 * u : 400 * u);
  if (f.wide) {
    const z = wideZones(f, { part: 0.38, gutter: 88, foot: f.kind === 'link' ? 170 : 206 });
    sheetFrame(ctx, env, s);
    const side = Math.min(z.photo.w, z.photo.h - 60 * u);
    const py = z.photo.y + 10 * u + (z.photo.h - 50 * u - side) / 2;
    portrait(ctx, photoOf(env, person), person.name, 'square', z.photo.x + 10 * u, py, side, side, s, tone);
    cropMarks(ctx, z.photo.x + 10 * u, py, side, side, s);
    measure(z.photo.x + 10 * u, py, side, side);
    eventLogo(ctx, env, z.logo.x, z.logo.y, z.logo.w, z.logo.h, s);
    about(ctx, env, person, z.words, { ...look, size: f.head * 0.96 }).paint();
    titleBlock(ctx, env, z.foot, s);
    return;
  }
  const fh = footHeight(f, 214, 196, 240);
  const foot = { x: e, w: W - 2 * e, h: fh + (f.kind === 'story' ? 0 : f.bottom - e), y: f.end - fh };
  skyline(ctx, env, e, foot.y - 6 * u, W - 2 * e, 250 * u, s.bg, 0.13, s.deco);
  sheetFrame(ctx, env, s);
  eventLogo(ctx, env, f.m, f.top, f.w * 0.56, f.logo, s);
  const y = f.top + f.logo + 46 * u;
  const side = { portrait: 470, square: 400, story: 520 }[f.kind];
  portrait(ctx, photoOf(env, person), person.name, 'square', f.m + 6, y, side, side, s, tone);
  cropMarks(ctx, f.m + 6, y, side, side, s);
  measure(f.m + 6, y, side, side);
  // The name stands beside the drawing, the rows under both.
  const nx = f.m + side + 84 * u;
  about(ctx, env, person, { x: nx, y, w: W - f.m - nx, h: side }, { s, size: f.head * 0.9, lines: 5, rows: null, anchor: 'middle' }).paint();
  const ry = y + side + 64 * u;
  const rows = rowsThatFit(ctx, env, person, f.w, foot.y - 34 * u - ry, look.rows, s);
  rows?.nodes(f.m, ry + rows.spare * 0.35, rows.spare * 0.5).forEach((n) => n.draw(ctx));
  titleBlock(ctx, env, foot, s);
}

/** As many of someone's rows as fit the box, the first ones first. */
function rowsThatFit(ctx, env, person, w, h, look, s, most = 4) {
  const all = personRows(person, env.kit).slice(0, most);
  for (let n = all.length; n > 0; n--) {
    const block = fitRows(ctx, all.slice(0, n), w, h, env.f, { most: 1.24, cols: 1, ...look }, s);
    if (block.ok) return { ...block, spare: h - block.h };
  }
  return null;
}

// ---- Daylight: the sun behind them ------------------------------------------------------------

function daylight(ctx, env, person) {
  const { f, pal } = env;
  const { W, H, u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.45));
  const tone = roleColor(person, pal);
  const look = { s, size: f.head * 1.04, rows: { rows: 'plain', lead: 'chip' } };
  const face = (cx, cy, r, sun) => {
    sunGround(ctx, env, [cx + r * 0.26, cy - r * 0.2, sun]);
    skyline(ctx, env, 0, H, W, f.wide ? H * 0.3 : 330 * u, s.bg, 0.18, pal.primary);
    disc(ctx, cx, cy, r + 14 * u, '#ffffff');
    portrait(ctx, photoOf(env, person), person.name, 'circle', cx - r, cy - r, 2 * r, 2 * r, s, tone);
  };
  if (f.wide) {
    const z = wideZones(f, { part: 0.4, gutter: 70, foot: f.kind === 'link' ? 172 : 214 });
    const r = Math.min(z.photo.w, z.photo.h) * 0.46;
    face(z.photo.x + z.photo.w * 0.48, H * 0.52, r, r * 1.14);
    eventLogo(ctx, env, z.logo.x, z.logo.y, z.logo.w, z.logo.h, s);
    about(ctx, env, person, z.words, look).paint();
    floatingFoot(ctx, env, z.foot);
    return;
  }
  const fh = footHeight(f, 226, 206, 250);
  const r = { portrait: 244, square: 176, story: 300 }[f.kind];
  const cy = { portrait: 300, square: 222, story: 560 }[f.kind];
  face(W - f.m - r + 10 * u, cy, r, r * 1.16);
  eventLogo(ctx, env, f.m, f.top, W - 2 * f.m - 2 * r - 30 * u, f.logo, s);
  const y = cy + r + 40 * u;
  about(ctx, env, person, { x: f.m, y, w: f.w, h: f.end - fh - 40 * u - y }, look).paint();
  floatingFoot(ctx, env, { x: f.m, y: f.end - fh, w: f.w, h: fh });
}

// ---- Classic: centred, formal ---------------------------------------------------------------------

function classic(ctx, env, person) {
  const { f, pal, fx } = env;
  const { W, H, u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.3));
  const band = solid(pal);
  const tone = roleColor(person, pal);
  const ringed = (cx, cy, r, on) => {
    disc(ctx, cx, cy, r + 20 * u, on.bg);
    ctx.strokeStyle = pal.secondary;
    for (const [d, w] of [[16, 5], [27, 2]]) { ctx.lineWidth = w * u; ctx.beginPath(); ctx.arc(cx, cy, r + d * u, 0, Math.PI * 2); ctx.stroke(); }
    portrait(ctx, photoOf(env, person), person.name, 'circle', cx - r, cy - r, 2 * r, 2 * r, s, tone);
  };
  const under = (x, y, name) => {
    ctx.strokeStyle = pal.secondary;
    ctx.lineWidth = 7 * u;
    ctx.lineCap = 'round';
    const uy = y + name.h + 16 * u;
    ctx.beginPath(); ctx.moveTo(W / 2 - 60 * u, uy); ctx.lineTo(W / 2 + 60 * u, uy); ctx.stroke();
  };
  const look = { s, align: 'center', kicker: 'rules', size: f.head * 0.94, gap: 24, rows: { rows: 'card', lead: 'none', most: 1.1 } };
  if (f.wide) {
    const lw = W * 0.44;
    const pad = f.m;
    fillBox(ctx, 0, 0, W, H, s.bg);
    groundEffects(ctx, s, fx, { glow: [[W, 0, H * 0.7]], dots: [W, H, H * 0.5], waves: { area: [lw, 0, W - lw, H], edge: 'bottom', depth: 130 * u } });
    fillBox(ctx, 0, 0, lw, H, band.bg);
    fillBox(ctx, lw, 0, 8 * u, H, pal.secondary);
    if (env.art.pattern) fillWithPattern(ctx, env.art.pattern, band.text, 0, 0, lw, H, 120 * u, 0.08);
    if (fx.glow) glow(ctx, lw / 2, H * 0.44, lw * 0.6, pal.secondary, 0.4, true);
    const r = Math.min(lw - 2 * pad, H - f.logo - f.top - f.bottom - 130 * u) / 2;
    const cy = f.top + r + 24 * u;
    ringed(lw / 2, cy, r, band);
    const ly = cy + r + 44 * u;
    eventLogo(ctx, env, pad, ly + (H - f.bottom - ly - f.logo) / 2, lw - 2 * pad, f.logo, band, { align: 'center' });
    const fh = f.kind === 'link' ? 172 : 206;
    const b = { x: lw + pad, y: f.top, w: W - lw - 2 * pad, h: H - f.top - f.bottom - fh - 30 * u };
    about(ctx, env, person, b, { ...look, align: 'left', kicker: 'caps', rows: { rows: 'card', lead: 'chip', most: 1.1 } }).paint();
    footRow(ctx, env, { x: b.x, y: H - f.bottom - fh, w: b.w, h: fh }, s);
    return;
  }
  const bandH = { portrait: 300, square: 214, story: 560 }[f.kind];
  const q = footHeight(f, 200, 180, 220);
  const base = f.kind === 'story' ? f.end : H - 30 * u;
  const footTop = base - q * 0.62 - 78 * u;
  const r = { portrait: 196, square: 136, story: 236 }[f.kind];
  fillBox(ctx, 0, 0, W, H, s.bg);
  groundEffects(ctx, s, fx, { glow: [[W * 0.5, H * 0.5, W * 0.7, 0.8]], dots: [W, footTop, 330 * u], waves: { area: [0, bandH, W, footTop - bandH], edge: 'bottom', depth: 140 * u } });
  skyline(ctx, env, 0, footTop + 1, W, 190 * u, s.bg, 0.18, s.deco);
  classicBands(ctx, env, band, bandH, footTop);
  if (f.kind === 'square') eventLogo(ctx, env, f.m, f.top - 8, 270, f.logo, band);
  else hangingPlate(ctx, env);
  const cy = { portrait: 408, square: 204, story: 640 }[f.kind];
  ringed(W / 2, cy, r, s);
  const y = cy + r + 50 * u;
  about(ctx, env, person, { x: f.m, y, w: f.w, h: footTop - q * 0.38 - 26 * u - y }, { ...look, under }).paint();
  classicFoot(ctx, env, band, footTop, q, base);
}

// ---- Polaroid: a photo pinned to the wall --------------------------------------------------------------

function polaroid(ctx, env, person) {
  const { f, pal, fx } = env;
  const { W, H, u } = f;
  const s = surface(pal, mix(pal.primary, pal.ink, 0.12));
  const white = surface(pal, '#ffffff');
  const note = surface(pal, mix('#ffffff', pal.secondary, 0.42));
  const tone = roleColor(person, pal);
  fillBox(ctx, 0, 0, W, H, s.bg);
  groundEffects(ctx, s, fx, { glow: [[W * 0.2, H * 0.1, W * 0.7], [W, H * 0.8, W * 0.6]], dots: [W, 0, 420 * u], waves: { area: [0, 0, W, H], edge: 'bottom', depth: 240 * u, colors: [mix(s.bg, '#000000', 0.4)] } });
  if (env.art.pattern) fillWithPattern(ctx, env.art.pattern, s.text, 0, 0, W, H, 130 * u, 0.06);

  /** The print: an even white border, a deep strip with the name and role written on it, a strip of tape. */
  const print = (cx, cy, w, strip, turn) => {
    const b = w * 0.055;
    const h = w - b + strip;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(turn);
    shadowed(ctx, { y: 22, blur: 60, color: 'rgba(0,0,0,0.42)' }, () => fillBox(ctx, -w / 2, -h / 2, w, h, '#ffffff', 5));
    const role = setText(ctx, personHeadline(person, env.kit), { w: w - 1.2 * b, size: 28 * u, min: MIN_TEXT - 2, lines: 1, weight: 600 });
    const name = setText(ctx, person.name, { w: w - 2.4 * b, h: strip - role.h - 48 * u, size: 88 * u, min: 34, lines: 2, role: 'head', lh: 1.02, balance: true, hl: false });
    // A long name over a long role: the strip takes what it needs from the photo.
    const more = Math.max(0, name.h + role.h + 52 * u - strip);
    portrait(ctx, photoOf(env, person), person.name, 'square', -w / 2 + b, -h / 2 + b, w - 2 * b, w - 2 * b - more, white, tone);
    const top = -h / 2 + w - b - more + (strip + more - name.h - role.h - 18 * u) / 2;
    paintText(ctx, name, -w / 2 + 1.2 * b, top, { color: white.text, w: w - 2.4 * b, align: 'center' });
    paintText(ctx, role, -w / 2 + 0.6 * b, top + name.h + 18 * u, { color: white.accent, w: w - 1.2 * b, align: 'center' });
    ctx.rotate(-turn * 2.2);
    ctx.globalAlpha = 0.9;
    fillBox(ctx, -w * 0.15, -h / 2 - 22 * u, w * 0.3, 52 * u, mix(pal.secondary, '#ffffff', 0.25));
    ctx.restore();
  };
  /** Their talk, or the dates, on a note. */
  const pinned = (b, turn) => {
    const rows = rowsThatFit(ctx, env, person, b.w - 56 * u, b.h - 44 * u, { rows: 'plain', lead: 'bare', most: 1.12 }, note, f.kind === 'story' ? 3 : 2);
    if (!rows) return;
    const h = rows.h + 52 * u;
    ctx.save();
    ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
    ctx.rotate(turn);
    shadowed(ctx, { y: 12, blur: 30, color: 'rgba(0,0,0,0.3)' }, () => fillBox(ctx, -b.w / 2, -h / 2, b.w, h, note.bg, 4));
    rows.nodes(-b.w / 2 + 28 * u, -h / 2 + 26 * u).forEach((n) => n.draw(ctx));
    ctx.restore();
  };
  if (f.wide) {
    const strip = f.kind === 'link' ? 132 : 180;
    const w = Math.min(W * 0.42, (H - 64 * u - strip) / 0.945);
    print(f.m + w / 2 + 10 * u, H / 2 + 8 * u, w, strip, -0.03);
    const x = f.m + w + 70 * u;
    const bw = W - f.m - x;
    const fh = f.kind === 'link' ? 176 : 210;
    eventLogo(ctx, env, x, f.top, bw, f.logo, s);
    const y = f.top + f.logo + 24 * u;
    pinned({ x, y, w: bw, h: f.end - fh - 24 * u - y }, 0.012);
    footRow(ctx, env, { x, y: f.end - fh, w: bw, h: fh }, s);
    return;
  }
  const fh = footHeight(f, 210, 190, 236);
  const strip = { portrait: 162, square: 148, story: 190 }[f.kind];
  eventLogo(ctx, env, f.m, f.top - 10 * u, f.w, f.logo, s, { align: f.kind === 'square' ? 'left' : 'center' });
  const top = f.top + (f.kind === 'square' ? 6 : f.logo + 34 * u);
  const w = { portrait: 524, square: 500, story: 600 }[f.kind];
  const h = w * 0.945 + strip;
  if (f.kind === 'square') {
    print(W - f.m - w / 2 + 6, top + h / 2 + 12, w, strip, 0.03);
    const b = { x: f.m, y: f.top + f.logo + 30, w: f.w - w - 34, h: h - f.logo - 30 };
    pinned(b, -0.02);
  } else {
    print(W / 2, top + h / 2, w, strip, -0.026);
    const y = top + h + 34 * u;
    pinned({ x: f.m, y, w: f.w, h: f.end - fh - 30 * u - y }, 0.01);
  }
  rule(ctx, f.m, f.end - fh, W - f.m, f.end - fh, s.line, 2);
  footRow(ctx, env, { x: f.m, y: f.end - fh + 18 * u, w: f.w, h: fh - 18 * u }, s);
}

// ---- Badge: what hangs round their neck ---------------------------------------------------------------------

function badge(ctx, env, person) {
  const { f, pal, fx } = env;
  const { W, H, u } = f;
  const ground = surface(pal, mix(pal.paper, pal.secondary, 0.16));
  const s = surface(pal, '#ffffff');
  const head = solid(pal);
  const tone = roleColor(person, pal);
  const tag = surface(pal, tone);
  fillBox(ctx, 0, 0, W, H, ground.bg);
  groundEffects(ctx, ground, fx, { glow: [[W * 0.5, H * 0.2, W * 0.8]], dots: [0, H, 460 * u], waves: { area: [0, 0, W, H], edge: 'bottom', depth: 260 * u } });
  skyline(ctx, env, 0, H, W, f.wide ? H * 0.3 : 300 * u, ground.bg, 0.16, pal.primary);
  const r = 34 * u;
  const bx = f.wide ? f.m : 88;
  const bw = W - 2 * bx;
  const by = { portrait: 150, square: 108, story: 330, wide: 120, link: 84 }[f.kind];
  const bh = f.kind === 'story' ? f.end - by + 40 : H - by - (f.wide ? 36 * u : 46);
  const cx = W / 2;
  // The lanyard: two straps down to the clip, the clip into the slot.
  const strap = (dir) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx + dir * 120 * u, -20); ctx.lineTo(cx + dir * 196 * u, -20); ctx.lineTo(cx + dir * 46 * u, by - 34 * u); ctx.lineTo(cx - dir * 22 * u, by - 34 * u);
    ctx.closePath();
    ctx.fillStyle = dir < 0 ? mix(pal.primary, pal.ink, 0.3) : pal.primary;
    ctx.fill();
    ctx.restore();
  };
  strap(-1);
  strap(1);
  shadowed(ctx, { y: 20, blur: 60, color: alpha(mix(pal.ink, pal.primary, 0.2), 0.3) }, () => fillBox(ctx, bx, by, bw, bh, '#ffffff', r));
  const headH = f.logo + (f.wide ? 34 : 70) * u;
  fillBox(ctx, bx, by, bw, headH, head.bg, [r, r, 0, 0]);
  if (env.art.pattern) { ctx.save(); box(ctx, bx, by, bw, headH, [r, r, 0, 0]); ctx.clip(); fillWithPattern(ctx, env.art.pattern, head.text, bx, by, bw, headH, 100 * u, 0.12); ctx.restore(); }
  // The slot and the clip that goes through it.
  fillBox(ctx, cx - 62 * u, by + 14 * u, 124 * u, 22 * u, ground.bg, 11 * u);
  fillBox(ctx, cx - 26 * u, by - 46 * u, 52 * u, 72 * u, mix(pal.ink, '#ffffff', 0.35), 10 * u);
  fillBox(ctx, cx - 16 * u, by - 34 * u, 32 * u, 16 * u, mix(pal.ink, '#ffffff', 0.75), 6 * u);
  const pad = 46 * u;
  eventLogo(ctx, env, bx + pad, by + headH - f.logo - 14 * u, bw * 0.36, f.logo, head);
  const when = setText(ctx, whenWhere(env.kit), { w: bw * 0.36 - pad, size: 27 * u, min: MIN_TEXT, lines: 2, weight: 600, lh: 1.24 });
  paintText(ctx, when, bx + bw - pad - bw * 0.36 + pad, by + headH - 14 * u - f.logo / 2 - when.h / 2, { color: head.text, w: bw * 0.36 - pad, align: 'right' });
  // The role, in a band across the foot of the badge, read from across the hall.
  const bandH = (f.wide ? 84 : { portrait: 104, square: 92, story: 120 }[f.kind]) * (f.kind === 'link' ? 0.8 : 1);
  const bandY = by + bh - bandH;
  fillBox(ctx, bx, bandY, bw, bandH, tag.bg, [0, 0, r, r]);
  const role = setText(ctx, person.role_labels?.[0] ?? 'Attendee', { w: bw - 2 * pad, h: bandH * 0.6, size: bandH * 0.6, min: 30, lines: 1, role: 'head', upper: true, track: 0.12, hl: false });
  paintText(ctx, role, bx + pad, bandY + (bandH - role.h) / 2, { color: tag.text, w: bw - 2 * pad, align: 'center' });
  const inner = { x: bx + pad, y: by + headH + 34 * u, w: bw - 2 * pad, b: bandY - 28 * u };
  const ih = inner.b - inner.y;
  const look = { s, kicker: 'none', rows: { rows: 'line', lead: f.kind === 'portrait' || f.kind === 'story' ? 'none' : 'bare', most: 1.1 } };
  if (f.wide) {
    const q = f.kind === 'link' ? 176 : 216;
    portrait(ctx, photoOf(env, person), person.name, 'soft', inner.x, inner.y, ih, ih, s, tone);
    const x = inner.x + ih + 44 * u;
    about(ctx, env, person, { x, y: inner.y, w: inner.x + inner.w - q - 40 * u - x, h: ih }, { ...look, size: f.head * 0.9 }).paint();
    const qx = inner.x + inner.w - q;
    qrTile(ctx, env, qx, inner.y, q);
    strokeBox(ctx, qx, inner.y, q, q, s.line, 2, 10);
    const lh = 42 * u;
    const cta = setText(ctx, env.cta, { w: q, h: ih - q - lh - 36 * u, size: 26 * u, min: 24, lines: 6, weight: 600, lh: 1.2 });
    if (!cta.over) paintText(ctx, cta, qx, inner.y + q + 18 * u, { color: s.text });
    lockup(ctx, env, qx + q, inner.b - lh, lh, s, { align: 'right', w: q });
    return;
  }
  const fh = { portrait: 190, square: 166, story: 220 }[f.kind];
  const ps = { portrait: 370, square: 390, story: 420 }[f.kind];
  if (f.kind === 'square') {
    portrait(ctx, photoOf(env, person), person.name, 'soft', inner.x, inner.y, ps, ps, s, tone);
    about(ctx, env, person, { x: inner.x + ps + 36, y: inner.y, w: inner.w - ps - 36, h: ps }, { ...look, size: f.head * 0.86, lines: 4, most: 2 }).paint('middle');
  } else {
    portrait(ctx, photoOf(env, person), person.name, 'soft', cx - ps / 2, inner.y, ps, ps, s, tone);
    strokeBox(ctx, cx - ps / 2, inner.y, ps, ps, s.line, 2, ps * 0.08);
    const y = inner.y + ps + 34 * u;
    about(ctx, env, person, { x: inner.x, y, w: inner.w, h: inner.b - fh - 26 * u - y }, { ...look, align: 'center', size: f.head * 0.98, lines: 2, most: f.kind === 'story' ? 3 : 2 }).paint();
  }
  rule(ctx, inner.x, inner.b - fh, inner.x + inner.w, inner.b - fh, s.line, 2, [4, 10]);
  footRow(ctx, env, { x: inner.x, y: inner.b - fh + 18 * u, w: inner.w, h: fh - 18 * u }, s, { when: false, size: 34 });
}

// ---- Split: half a portrait, half the words ------------------------------------------------------------------------

function split(ctx, env, person) {
  const { f, pal, fx } = env;
  const { W, H, u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.55));
  const c = solid(pal);
  const tone = roleColor(person, pal);
  const half = Math.round(W * (f.wide ? 0.42 : 0.5));
  const edge = 10 * u;
  fillBox(ctx, 0, 0, W, H, s.bg);
  groundEffects(ctx, s, fx, { glow: [[W, 0, W * 0.5]], dots: [W, H, 340 * u], waves: { area: [half, 0, W - half, H], edge: 'bottom', depth: 170 * u } });
  fillBox(ctx, 0, 0, half, H, c.bg);
  if (env.art.pattern) fillWithPattern(ctx, env.art.pattern, c.text, 0, 0, half, H, 130 * u, 0.12);
  // Nearly every photo is square, and a column much taller than wide cuts a face off at the side: the photo is at
  // most 1.2 times as tall as it is wide (1.4 on a story's long column), so it keeps over 70% of its width.
  const ph = f.wide ? H : Math.round(half * (f.kind === 'story' ? 1.4 : 1.2));
  portrait(ctx, photoOf(env, person), person.name, 'square', 0, 0, half, ph, s, tone === pal.primary ? mix(pal.primary, pal.ink, 0.3) : tone);
  fillBox(ctx, half, 0, edge, H, pal.secondary);
  const x = half + edge + 44 * u;
  const w = W - x - f.m * 0.75;
  const look = { s, kicker: 'tag', size: f.head * 0.8, lines: 4, rows: { rows: 'line', lead: 'bare', most: 1.1 } };
  if (f.wide) {
    const fh = f.kind === 'link' ? 168 : 206;
    eventLogo(ctx, env, x, f.top, w * 0.7, f.logo, s);
    const y = f.top + f.logo + 28 * u;
    about(ctx, env, person, { x, y, w, h: f.end - fh - 28 * u - y }, look).paint();
    rule(ctx, x, f.end - fh, x + w, f.end - fh, s.line, 2);
    footRow(ctx, env, { x, y: f.end - fh + 18 * u, w, h: fh - 18 * u }, s);
    return;
  }
  fillBox(ctx, 0, ph, half, edge, pal.secondary);
  // Under the portrait: what scanning gets you and the QR, side by side or stacked.
  const pad = 36 * u;
  const room = { x: pad, y: ph + edge + 30 * u, w: half - 2 * pad, h: f.end - ph - edge - 30 * u + (f.kind === 'story' ? 0 : 20) };
  const q = Math.min(room.w * 0.52, room.h, 250);
  const tall = room.h > q + 130 * u;
  const cta = setText(ctx, env.cta, tall ? { w: room.w, h: room.h - q - 26 * u, size: 34 * u, min: MIN_TEXT, lines: 6, weight: 700, lh: 1.18 } : { w: room.w - q - 22 * u, h: room.h, size: 30 * u, min: 22, lines: 8, weight: 700, lh: 1.18 });
  qrTile(ctx, env, room.x, tall ? room.y + room.h - q : room.y + (room.h - q) / 2, q);
  paintText(ctx, cta, tall ? room.x : room.x + q + 22 * u, tall ? room.y : room.y + (room.h - cta.h) / 2, { color: c.text });
  eventLogo(ctx, env, x, f.top, w, f.logo, s);
  const y = f.top + f.logo + 40 * u;
  about(ctx, env, person, { x, y, w, h: f.end - 74 * u - y }, look).paint();
  lockup(ctx, env, x, f.end - 46 * u, 46 * u, s, { w });
}

// ---- Minimal: a photo, a name, air --------------------------------------------------------------------------------------

function minimal(ctx, env, person) {
  const { f, pal } = env;
  const { W, u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.82));
  const tone = roleColor(person, pal);
  quietGround(ctx, env, s);
  const look = { s, gap: 26, size: f.head * 1.06, lh: 0.98, rows: { rows: 'line', lead: 'none', most: 1.1 }, most: 3 };
  if (f.wide) {
    const z = wideZones(f, { part: 0.36, gutter: 80 });
    const side = Math.min(z.photo.w, z.photo.h);
    portrait(ctx, photoOf(env, person), person.name, 'square', z.photo.x, z.photo.y + (z.photo.h - side) / 2, side, side, s, tone);
    eventLogo(ctx, env, z.logo.x, z.logo.y, z.logo.w, z.logo.h * 0.86, s);
    about(ctx, env, person, z.words, look).paint();
    rule(ctx, z.foot.x, z.foot.y, z.foot.x + z.foot.w, z.foot.y, s.text, 2);
    footRow(ctx, env, { x: z.foot.x, y: z.foot.y + 18 * u, w: z.foot.w, h: z.foot.h - 18 * u }, s, { size: 30 });
    return;
  }
  const m = f.m + 14 * u;
  const w = W - 2 * m;
  const fh = footHeight(f, 206, 188, 228);
  const side = { portrait: 430, square: 320, story: 540 }[f.kind];
  portrait(ctx, photoOf(env, person), person.name, 'square', m, f.top, side, side, s, tone);
  const lw = w - side - 40 * u;
  eventLogo(ctx, env, m + side + 40 * u, f.top, lw, f.logo * 0.86, s, { align: 'right' });
  const when = setText(ctx, whenWhere(env.kit), { w: lw, size: 26 * u, min: MIN_TEXT, lines: 3, weight: 500, lh: 1.3 });
  paintText(ctx, when, m + side + 40 * u, f.top + side - when.h, { color: s.muted, w: lw, align: 'right' });
  const y = f.top + side + 50 * u;
  about(ctx, env, person, { x: m, y, w, h: f.end - fh - 34 * u - y }, { ...look, lines: 2 }).paint();
  rule(ctx, m, f.end - fh, m + w, f.end - fh, s.text, 2);
  footRow(ctx, env, { x: m, y: f.end - fh + 20 * u, w, h: fh - 20 * u }, s, { size: 34, when: false });
}

// ---- Spotlight: a dark stage, one light -----------------------------------------------------------------------------------

function spotlight(ctx, env, person) {
  const { f, pal, fx } = env;
  const { W, H, u } = f;
  const s = surface(pal, mix(mix(pal.primary, pal.ink, 0.62), '#000000', 0.34));
  const tone = roleColor(person, pal);
  const light = mix(pal.secondary, '#ffffff', 0.4);
  const lit = (cx, cy, r, floor) => {
    fillBox(ctx, 0, 0, W, H, s.bg);
    // The radial highlight is the design itself; Glow adds the second light, from the side.
    glow(ctx, cx, cy, r * 2.5, pal.primary, 0.95, true);
    glow(ctx, cx, cy, r * 1.75, light, 0.62, true);
    if (fx.glow) glow(ctx, W, H, W * 0.6, pal.primary, 0.5, true);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const [from, spread, strength] of [[-0.5, 1.16, 0.2], [0.55, 1.0, 0.13]]) {
      const x0 = cx + from * r * 1.6;
      const g = ctx.createLinearGradient(x0, -40, cx, floor);
      g.addColorStop(0, alpha(light, strength * 1.6));
      g.addColorStop(1, alpha(light, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0 - 22 * u, -40); ctx.lineTo(x0 + 22 * u, -40); ctx.lineTo(cx + r * spread * 1.16, floor); ctx.lineTo(cx - r * spread * 1.16, floor);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    if (fx.dots) halftone(ctx, { cx: f.wide ? W : W / 2, cy: H, r: W * 0.6, step: 30 * u, size: 8 * u, color: light, strength: 0.1 });
    if (fx.waves) contours(ctx, { area: [0, 0, W, H], edge: 'bottom', depth: 170 * u, lines: 4, colors: [pal.primary, pal.secondary], strength: 0.3 });
    disc(ctx, cx, cy, r + 12 * u, light);
    portrait(ctx, photoOf(env, person), person.name, 'circle', cx - r, cy - r, 2 * r, 2 * r, s, tone);
  };
  const look = { s, align: 'center', size: f.head * 1.06, gap: 24, rows: { rows: 'plain', lead: 'none', most: 1.1 }, most: 2 };
  if (f.wide) {
    const z = wideZones(f, { part: 0.42, gutter: 70 });
    const r = Math.min(z.photo.w, z.photo.h) * 0.45;
    lit(z.photo.x + z.photo.w / 2, H * 0.5, r, H);
    eventLogo(ctx, env, z.logo.x, z.logo.y, z.logo.w, z.logo.h, s);
    about(ctx, env, person, z.words, { ...look, align: 'left', most: 3, rows: { rows: 'plain', lead: 'bare', most: 1.1 } }).paint();
    footRow(ctx, env, z.foot, s);
    return;
  }
  const fh = footHeight(f, 204, 186, 230);
  const r = { portrait: 236, square: 170, story: 300 }[f.kind];
  const cy = f.top + r + { portrait: f.logo + 50, square: 22, story: f.logo + 70 }[f.kind];
  lit(W / 2, cy, r, cy + r * 1.3);
  if (f.kind === 'square') eventLogo(ctx, env, f.m, f.top, 240, f.logo, s);
  else eventLogo(ctx, env, f.m, f.top - 6 * u, f.w, f.logo, s, { align: 'center' });
  const y = cy + r + 46 * u;
  about(ctx, env, person, { x: f.m, y, w: f.w, h: f.end - fh - 32 * u - y }, look).paint();
  rule(ctx, f.m, f.end - fh, W - f.m, f.end - fh, s.line, 2);
  footRow(ctx, env, { x: f.m, y: f.end - fh + 20 * u, w: f.w, h: fh - 20 * u }, s);
}

// ---- Arch: a doorway ------------------------------------------------------------------------------------------------------------

function arch(ctx, env, person) {
  const { f, pal, fx } = env;
  const { W, H, u } = f;
  const s = surface(pal, mix(pal.paper, '#ffffff', 0.3));
  const plaque = surface(pal, mix(pal.primary, pal.ink, 0.2));
  const tone = roleColor(person, pal);
  fillBox(ctx, 0, 0, W, H, s.bg);
  groundEffects(ctx, s, fx, { glow: [[W * 0.5, H * 0.3, W * 0.7]], dots: [W, H * 0.5, 330 * u], waves: { area: [0, 0, W, H], edge: 'bottom', depth: 300 * u } });
  /** The photo in its arch, two more arches round it: the event's pattern between them. */
  const door = (x, y, w, h) => {
    for (const [d, color] of [[58, pal.primary], [26, mix(pal.paper, '#ffffff', 0.4)]]) {
      ctx.save();
      portraitPath(ctx, 'arch', x - d * u, y - d * u, w + 2 * d * u, h + d * u);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.clip();
      if (d === 58 && env.art.pattern) fillWithPattern(ctx, env.art.pattern, pal.secondary, x - d * u, y - d * u, w + 2 * d * u, h + d * u, 74 * u, 0.6);
      ctx.restore();
    }
    ctx.strokeStyle = pal.secondary;
    ctx.lineWidth = 5 * u;
    portraitPath(ctx, 'arch', x - 13 * u, y - 13 * u, w + 26 * u, h + 13 * u);
    ctx.stroke();
    portrait(ctx, photoOf(env, person), person.name, 'arch', x, y, w, h, s, tone === pal.primary ? mix(pal.primary, pal.ink, 0.35) : tone);
  };
  const look = { s, align: 'center', size: f.head * 0.98, gap: 24, rows: { rows: 'line', lead: 'none', most: 1.1 }, most: 2 };
  if (f.wide) {
    const z = wideZones(f, { part: 0.36, gutter: 110, foot: f.kind === 'link' ? 178 : 214 });
    const w = z.photo.w * 0.94;
    skyline(ctx, env, 0, H, W, H * 0.28, s.bg, 0.16, s.deco);
    // No taller than 1.25 times its width (a square photo keeps its sides), standing on the card's foot.
    const tall = Math.min(H - f.top - 70 * u, Math.round(w * 1.25));
    door(z.photo.x + 50 * u, H - tall, w, tall);
    eventLogo(ctx, env, z.logo.x, z.logo.y, z.logo.w, z.logo.h, s);
    about(ctx, env, person, z.words, { ...look, align: 'left', most: 3, rows: { rows: 'line', lead: 'bare', most: 1.1 } }).paint();
    framePlaque(ctx, env, { x: z.foot.x - 10 * u, y: z.foot.y, w: z.foot.w + 10 * u, h: z.foot.h }, plaque);
    return;
  }
  const fh = footHeight(f, 226, 206, 246);
  const foot = f.kind === 'story' ? { x: f.m, y: f.end - fh, w: f.w, h: fh } : { x: 0, y: H - fh, w: W, h: fh };
  const w = { portrait: 430, square: 400, story: 480 }[f.kind];
  const h = { portrait: 490, square: 380, story: 540 }[f.kind];
  const lead = f.kind === 'square';
  const top = f.top + (lead ? 58 * u : f.logo + 92 * u);
  skyline(ctx, env, 0, foot.y, W, 240 * u, s.bg, 0.16, s.deco);
  eventLogo(ctx, env, f.m, f.top - (lead ? 0 : 8 * u), lead ? 250 : f.w, f.logo, s, { align: lead ? 'left' : 'center' });
  if (lead) {
    // No taller than 1.25 times its width, so a square photo keeps its sides; the doorway stands on the plaque.
    const tall = Math.min(foot.y - top, Math.round(w * 1.25));
    door(W - f.m - w - 50, foot.y - tall, w, tall);
    about(ctx, env, person, { x: f.m, y: f.top + f.logo + 40, w: f.w - w - 150, h: foot.y - f.top - f.logo - 74 }, { ...look, align: 'left', lines: 4, size: f.head * 0.92 }).paint();
  } else {
    door((W - w) / 2, top, w, h);
    rule(ctx, f.m, top + h, W - f.m, top + h, s.accent, 5 * u);
    const y = top + h + 38 * u;
    about(ctx, env, person, { x: f.m, y, w: f.w, h: foot.y - 26 * u - y }, { ...look, lines: 2 }).paint();
  }
  framePlaque(ctx, env, foot, plaque);
}

const DRAW = { blueprint, daylight, classic, polaroid, badge, split, minimal, spotlight, arch };

/** Draws someone's card at a size, design and export scale. `person` may carry artIndex, artAuto and effects. */
export async function drawPersonCard(canvas, size, design, person, kit, colors, scale = 1) {
  const qr = `people-${String(person.roles?.[0] ?? 'camp-card').replace(/_/g, '-')}`;
  const env = await loadPictures(envOf(size, kit, colors, { artIndex: person.artIndex, artAuto: person.artAuto, effects: person.effects, cta: personCta(person, kit), qr, scale }), [person.photo]);
  const ctx = openCard(canvas, env.f, scale);
  (DRAW[design] ?? DRAW.blueprint)(ctx, env, person);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
