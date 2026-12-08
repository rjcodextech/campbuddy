// What a card shows under its headline, as blocks that fit the box they are
// given: rows, people, logos, a big number, the venue's map, the app on a phone.
// A block is measured first (`fits` tells the pager how much goes on one card)
// and made of nodes ({ x, y, w, h, draw }), so the posts paint them at once and
// the reels bring the same nodes in one after the other.

import { iconFor } from '../social-icons.js';
import { contrast, mix, seeded, surface } from './color.js';
import { drawContain, drawCover, faceFocus, initials, logoGround, logoLook } from './images.js';
import { box, disc, fillBox, icon, rule, scaleOf, shadowed, strokeBox } from './shapes.js';
import { paintText, setText } from './text.js';

// No word on a post is smaller than this (docs: spec/09, the studio).
export const MIN_TEXT = 24;

const DATE = /\b(?:(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\s+)?(\d{1,2})(?:–(\d{1,2}))?\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*/;
const TEAM_ICONS = [[/core|test|perform/i, 'code'], [/design|photo/i, 'pen'], [/polyglot|translat/i, 'translate'], [/doc|training|learn/i, 'book'], [/support|forum/i, 'chat'], [/market/i, 'megaphone'], [/tv|video/i, 'video'], [/access/i, 'user'], [/plugin|theme|meta/i, 'laptop'], [/communit|diversity/i, 'users']];

/** A post's rows: its points, a day's talks, the Contributor Day tables; with nothing to list, the dates and the place. */
export function rowsOf(content, kit) {
  const body = content.body ?? { type: 'none' };
  const row = (it) => (typeof it === 'string' ? { icon: iconFor(it), title: it } : { icon: it.icon || iconFor(`${it.title} ${it.meta ?? ''}`), title: it.title, meta: (!body.bare && it.meta) || null });
  if (body.type === 'features') return (body.rows?.length ? body.rows : body.items ?? []).map(row).map((r) => (r.icon === 'calendar' || /^Day \d/.test(r.title) ? { ...r, date: dateTile(`${r.meta ?? ''} ${r.title}`) } : r));
  if (body.type === 'list') return (body.items ?? []).map((it) => ({ time: it.time, title: it.title, meta: it.meta || null }));
  if (body.type === 'tables') {
    return (body.tables ?? []).map((t) => ({
      icon: TEAM_ICONS.find(([re]) => re.test(t.name))?.[1] ?? 'laptop',
      title: t.name,
      meta: (body.shared ? String(t.place ?? '').replace(body.shared, '') : t.place) || (t.leads?.length ? `Led by ${t.leads.join(', ')}` : null),
    }));
  }
  if (body.type === 'none') {
    return [
      kit?.event?.dates ? { icon: 'calendar', title: kit.event.dates, date: dateTile(kit.event.dates) } : null,
      kit?.event?.place ? { icon: 'map-pin', title: kit.event.place } : null,
    ].filter(Boolean);
  }
  return [];
}

function dateTile(text) {
  const m = String(text).match(DATE);
  return m ? { day: m[3] ? `${m[2]}–${m[3]}` : m[2], month: m[4].toUpperCase() } : null;
}

/** What every table's place starts with ("Ground Floor · "), left out of the rows; the hall and the table stay. */
export function sharedPlace(tables) {
  const places = (tables ?? []).map((t) => String(t.place ?? '').split(' · '));
  if (places.length < 3) return '';
  const most = Math.min(...places.map((p) => p.length)) - 2;
  let n = 0;
  while (n < most && places.every((p) => p[n] === places[0][n])) n++;
  return n ? `${places[0].slice(0, n).join(' · ')} · ` : '';
}

// ---- Rows --------------------------------------------------------------------

/**
 * Rows at scale `u` in a box `w` wide. `look`:
 *   rows  'line' (hairlines between), 'card' (each on its box), 'plain' (nothing), 'table' (one ruled table), 'slab' (thick rules)
 *   lead  'chip' (round), 'tile' (square), 'bare' (the icon alone), 'number' (01, 02 …), 'none'
 *   cols, align ('center' only without a lead), titleRole ('head' | 'text'), upper
 */
export function rowsBlock(ctx, rows, w, u, look, s) {
  const { rows: style = 'line', lead = 'chip', cols = 1, upper = false, titleRole = 'text' } = look;
  const boxed = style === 'card' || style === 'table';
  const middle = look.align === 'center' && lead === 'none' && !rows.some((r) => r.time);
  const gap = style === 'card' ? 14 * u : (style === 'plain' ? 26 * u : 0);
  const colGap = cols > 1 ? (style === 'card' ? 14 * u : 36 * u) : 0;
  const cw = (w - colGap * (cols - 1)) / cols;
  const padX = boxed ? 22 * u : 0;
  const padY = boxed ? 17 * u : (style === 'plain' ? 0 : 19 * u);
  const tile = 66 * u;
  const titleSize = Math.max(MIN_TEXT, (titleRole === 'head' ? 40 : 33) * u);
  const metaSize = Math.max(MIN_TEXT, 25 * u);
  let over = false;
  const items = rows.map((r) => {
    let leadW = lead === 'none' && !r.time ? 0 : tile;
    let time = null;
    if (r.time) {
      time = setText(ctx, r.time, { w: 400, size: Math.max(MIN_TEXT, 27 * u), min: MIN_TEXT, lines: 1, weight: 700 });
      leadW = Math.max(tile, time.w + (lead === 'bare' || lead === 'none' ? 0 : 26 * u));
    }
    return { r, leadW, time };
  });
  // Times line up down the column.
  const timed = Math.max(0, ...items.filter((i) => i.time).map((i) => i.leadW));
  const cells = items.map(({ r, leadW, time }, i) => {
    const lw = time ? timed : leadW;
    // An odd one out at the end takes the whole width.
    const full = cols > 1 && i === items.length - 1 && i % cols === 0 ? w : cw;
    const tw = full - 2 * padX - lw - (lw ? 22 * u : 0);
    // A talk's title may be long; it is never cut.
    const title = setText(ctx, r.title, { w: tw, size: titleSize, min: MIN_TEXT, lines: r.talk ? 6 : 3, role: titleRole, weight: titleRole === 'head' ? 800 : 700, lh: 1.16, upper, balance: middle || titleRole === 'head' });
    const meta = r.meta ? setText(ctx, r.meta, { w: tw, size: metaSize, min: MIN_TEXT, lines: 3, weight: 500, lh: 1.26 }) : null;
    over ||= title.over || Boolean(meta?.over);
    const textH = title.h + (meta ? meta.h + 11 * u : 0);
    return { r, lw, tw, full, title, meta, time, textH, h: Math.max(lw && !time ? tile : 0, textH) + 2 * padY };
  });
  const bands = [];
  for (let i = 0; i < cells.length; i += cols) bands.push(Math.max(...cells.slice(i, i + cols).map((c) => c.h)));
  const h = bands.reduce((n, b) => n + b, 0) + gap * Math.max(0, bands.length - 1);

  return {
    h, over, u,
    /** The rows from (x, y); `extra` px of spare height are shared out between them. */
    nodes: (x, y, extra = 0) => {
      const each = bands.length ? Math.min(extra / bands.length, 46 * u) : 0;
      const nodes = [];
      const cs = style === 'card' ? surface(s.pal, s.card) : s;
      if (style === 'table') nodes.push({ x, y, w, h: h + each * bands.length, frame: true, draw: (c) => { fillBox(c, x, y, w, h + each * bands.length, s.card); strokeBox(c, x, y, w, h + each * bands.length, s.text, 2.5 * u); } });
      let top = y;
      bands.forEach((bandH, b) => {
        const rowH = bandH + each;
        cells.slice(b * cols, b * cols + cols).forEach((cell, k) => {
          const cx = x + k * (cw + colGap);
          const cellW = cell.full;
          const cy = top;
          const index = b * cols + k;
          nodes.push({
            x: cx, y: cy, w: cellW, h: rowH, index,
            draw: (c) => {
              if (style === 'card') {
                fillBox(c, cx, cy, cellW, rowH, s.card, 18 * u);
                strokeBox(c, cx, cy, cellW, rowH, s.line, 1.5, 18 * u);
              } else if (style === 'table' && (b > 0 || k > 0)) {
                if (b > 0) rule(c, cx, cy, cx + cellW, cy, s.line, 2);
              } else if (style === 'line') rule(c, cx, cy + (b ? 0 : 1), cx + cellW, cy + (b ? 0 : 1), s.line, 2);
              else if (style === 'slab') rule(c, cx, cy, cx + cellW, cy, s.text, 5 * u);
              const mid = cy + rowH / 2;
              const lx = cx + padX;
              if (cell.time) {
                if (lead === 'bare' || lead === 'none') paintText(c, cell.time, lx, mid - cell.time.h / 2, { color: cs.accent });
                else {
                  const th = 50 * u;
                  fillBox(c, lx, mid - th / 2, cell.lw, th, cs.fill, lead === 'chip' ? th / 2 : 4);
                  paintText(c, cell.time, lx, mid - cell.time.h / 2, { color: cs.onFill, w: cell.lw, align: 'center' });
                }
              } else if (cell.lw) leadMark(c, cell.r, lead, lx, mid - tile / 2, tile, cs, index);
              const tx = lx + cell.lw + (cell.lw ? 22 * u : 0);
              const ty = mid - cell.textH / 2;
              const set = { w: cell.tw, align: middle ? 'center' : 'left' };
              paintText(c, cell.title, tx, ty, { color: cs.text, ...set });
              if (cell.meta) paintText(c, cell.meta, tx, ty + cell.title.h + 11 * u, { color: cs.muted, ...set });
            },
          });
        });
        top += rowH + gap;
      });
      return nodes;
    },
  };
}

/** What stands before a row: a calendar leaf with its date, its icon on a chip, or its number. */
function leadMark(ctx, r, lead, x, y, t, s, index) {
  if (lead === 'number') {
    const n = setText(ctx, String(index + 1).padStart(2, '0'), { w: t * 1.2, size: t * 0.6, min: 20, lines: 1, role: 'head', hl: false });
    paintText(ctx, n, x, y + (t - n.h) / 2, { color: s.accent });
    return;
  }
  if (r.date && lead !== 'none') {
    const round = lead === 'chip' ? t * 0.2 : 4;
    fillBox(ctx, x, y, t, t, s.fill, round);
    const day = setText(ctx, r.date.day, { w: t * 0.86, size: t * 0.5, min: 12, lines: 1, role: 'head', hl: false });
    const month = setText(ctx, r.date.month, { w: t * 0.9, size: Math.max(t * 0.27, Math.min(20, t * 0.38)), min: 12, lines: 1, weight: 700, track: 0.04 });
    const gap = t * (t < 60 ? 0.09 : 0.12);
    const top = y + (t - day.h - gap - month.h) / 2;
    paintText(ctx, day, x, top, { color: s.onFill, w: t, align: 'center' });
    paintText(ctx, month, x, top + day.h + gap, { color: s.onFill, w: t, align: 'center' });
    return;
  }
  const c = [x + t / 2, y + t / 2];
  if (lead === 'chip') disc(ctx, ...c, t / 2, mix(s.bg, s.accent, s.dark ? 0.24 : 0.13));
  else if (lead === 'tile') {
    fillBox(ctx, x, y, t, t, s.fill);
    icon(ctx, r.icon, ...c, t * 0.54, s.onFill, 2);
    return;
  }
  icon(ctx, r.icon, ...c, t * (lead === 'bare' ? 0.7 : 0.5), s.accent, 2);
}

// ---- People ------------------------------------------------------------------

/** The outline a portrait is cut to: circle, square, soft, arch, petal (two round corners). */
export function portraitPath(ctx, shape, x, y, w, h) {
  if (shape === 'circle') {
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
    ctx.closePath();
  } else box(ctx, x, y, w, h, { square: 0, soft: w * 0.08, arch: [w / 2, w / 2, w * 0.04, w * 0.04], petal: [w * 0.34, 0, w * 0.34, 0] }[shape] ?? 0);
}

/** Someone's photo, cropped toward the face, or their initials on a brand colour. */
export function portrait(ctx, img, name, shape, x, y, w, h, s, tone = null) {
  ctx.save();
  portraitPath(ctx, shape, x, y, w, h);
  ctx.clip();
  const fill = tone ?? s.fill;
  if (img) {
    ctx.imageSmoothingQuality = 'high';
    fillBox(ctx, x, y, w, h, '#ffffff');
    drawCover(ctx, img, x, y, w, h, faceFocus(img, w, h));
  } else {
    fillBox(ctx, x, y, w, h, fill);
    const on = surface(s.pal, fill);
    halo(ctx, x + w / 2, y + h / 2, Math.max(w, h), on.text);
    const t = setText(ctx, initials(name), { w: w * 0.7, size: Math.min(w, h) * 0.4, min: 10, lines: 1, role: 'head', hl: false });
    paintText(ctx, t, x, y + (h - t.h) / 2, { color: on.text, w, align: 'center' });
  }
  ctx.restore();
}

function halo(ctx, cx, cy, d, color) {
  ctx.save();
  ctx.globalAlpha *= 0.12;
  ctx.strokeStyle = color;
  ctx.lineWidth = d * 0.02;
  for (const r of [0.34, 0.46, 0.58]) { ctx.beginPath(); ctx.arc(cx, cy, d * r, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}

/** One person in a low, wide box: the photo at its full height, the name large beside it. */
function soloBlock(ctx, person, w, h, f, look, s, photos) {
  const { shape = 'circle', ratio = 1 } = look;
  // The frame round a photo (crop marks, a ring) needs its own room.
  const edge = look.frame ? 14 * f.u : 0;
  const pw = Math.min(h / ratio - 2 * edge, w * 0.46, 460 * f.u);
  const gap = 40 * f.u + edge;
  const tw = w - pw - 2 * edge - gap;
  if (pw < 90 * f.u || tw < 200 * f.u) return null;
  const name = setText(ctx, person.name, { w: tw, h: h * 0.8, size: 62 * f.u, min: MIN_TEXT, lines: 4, role: 'head', lh: 1.08, balance: true, hl: false });
  const meta = person.meta ? setText(ctx, person.meta, { w: tw, size: Math.max(MIN_TEXT, 28 * f.u), min: MIN_TEXT, lines: 4, weight: 500, lh: 1.28, balance: true }) : null;
  const textH = name.h + (meta ? meta.h + 14 * f.u : 0);
  if (name.over || meta?.over || textH > h) return null;
  const ph = pw * ratio;
  return {
    h: ph + 2 * edge, over: false, face: pw,
    nodes: (x, y, extra = 0) => [{
      x, y, w, h: ph + 2 * edge, index: 0,
      draw: (c) => {
        const [px, py] = [x + edge, y + edge + extra * 0.4];
        look.frame?.(c, px, py, pw, ph, s, 0);
        portrait(c, photos.get(person.photo) ?? null, person.name, shape, px, py, pw, ph, s, s.fill);
        const ty = py + (ph - textH) / 2;
        paintText(c, name, px + pw + gap, ty, { color: s.text });
        if (meta) paintText(c, meta, px + pw + gap, ty + name.h + 14 * f.u, { color: s.dark ? s.text : s.muted });
      },
    }],
  };
}

/** People in the grid that gives them the largest faces; the last row is centred. `look.shape`, `look.ratio` (height / width of a photo). */
export function peopleBlock(ctx, people, w, h, f, look, s, photos) {
  const { shape = 'circle', ratio = 1, align = 'center' } = look;
  const n = people.length;
  if (n === 1 && look.solo !== false && w > h * 1.3) {
    const one = soloBlock(ctx, people[0], w, h, f, look, s, photos);
    if (one) return one;
  }
  const nameSize = Math.max(MIN_TEXT, (n <= 2 ? 40 : (n <= 4 ? 32 : 27)) * f.u);
  const gapY = 26 * f.u;
  let best = null;
  // Names under the smallest text only when no grid can do without (one very long word).
  const widths = Array.from({ length: Math.min(n, 7) }, (_, i) => i + 1);
  const grids = [MIN_TEXT - 0.5, MIN_TEXT - 4].flatMap((least) => widths.map((cols) => [least, cols]));
  for (const [least, cols] of grids) {
    if (best && least !== best.least) break;
    const rows = Math.ceil(n / cols);
    // A last row of one under full rows looks forgotten.
    const lonely = rows > 1 && n % cols === 1 && cols > 2;
    const gapX = 22 * f.u;
    const cw = (w - gapX * (cols - 1)) / cols;
    const named = (size, min) => people.map((p) => setText(ctx, p.name, { w: cw, size, min, lines: 3, weight: 700, lh: 1.14, balance: true, hl: false }));
    let names = named(nameSize, MIN_TEXT);
    // One long name sets the size of them all, so nobody's is smaller than the next.
    const even = Math.min(...names.map((t) => t.size));
    if (even < nameSize) names = named(even, even);
    const metas = people.map((p) => (p.meta && n <= 4 ? setText(ctx, p.meta, { w: cw, size: MIN_TEXT * Math.max(1, f.u), min: MIN_TEXT, lines: 3, weight: 500, lh: 1.24, balance: true }) : null));
    if (names.some((t) => t.over || t.size < least) || metas.some((t) => t && (t.over || t.size < MIN_TEXT - 1))) continue;
    const bands = Array.from({ length: rows }, (_, r) => Math.max(...names.slice(r * cols, r * cols + cols).map((t, i) => t.h + (metas[r * cols + i] ? metas[r * cols + i].h + 10 * f.u : 0))));
    const textH = bands.reduce((a, b) => a + b, 0) + rows * 16 * f.u;
    const ph = (h - textH - gapY * (rows - 1)) / rows;
    const pw = Math.min(cw * (cols === 1 ? 0.8 : 0.97), ph / ratio);
    if (pw < 60 * f.u) continue;
    const score = pw * (lonely ? 0.8 : 1) ;
    if (!best || score > best.score) best = { least, cols, rows, cw, gapX, names, metas, bands, pw, score, textH };
  }
  if (!best) return { h: h + 1, over: true, face: 0, nodes: () => [] };
  const { cols, rows, cw, gapX, names, metas, bands, pw, textH } = best;
  // Someone without a photo: their initials on a brand colour that stands out from the card.
  const tones = [s.fill, s.pal.ink, s.pal.secondary, s.pal.primary].filter((c) => contrast(c, s.bg) >= 1.6);
  const total = rows * pw * ratio + textH + gapY * (rows - 1);
  return {
    h: total, over: false, face: pw,
    nodes: (x, y, extra = 0) => {
      const spare = rows ? Math.min(extra / rows, 40 * f.u) : 0;
      let top = y;
      const nodes = [];
      for (let r = 0; r < rows; r++) {
        const row = people.slice(r * cols, r * cols + cols);
        const rowW = row.length * cw + (row.length - 1) * gapX;
        const x0 = align === 'left' ? x : x + (w - rowW) / 2;
        const ry = top;
        row.forEach((p, i) => {
          const k = r * cols + i;
          const cx = x0 + i * (cw + gapX);
          const px = align === 'left' ? cx : cx + (cw - pw) / 2;
          nodes.push({
            x: cx, y: ry, w: cw, h: pw * ratio + 16 * f.u + bands[r], index: k,
            draw: (c) => {
              look.frame?.(c, px, ry, pw, pw * ratio, s, k);
              portrait(c, photos.get(p.photo) ?? null, p.name, shape, px, ry, pw, pw * ratio, s, tones[k % tones.length]);
              const ty = ry + pw * ratio + 16 * f.u;
              paintText(c, names[k], cx, ty, { color: s.text, w: cw, align });
              if (metas[k]) paintText(c, metas[k], cx, ty + names[k].h + 10 * f.u, { color: s.muted, w: cw, align });
            },
          });
        });
        top += pw * ratio + 16 * f.u + bands[r] + gapY + spare;
      }
      return nodes;
    },
  };
}

// ---- Logos -------------------------------------------------------------------

/** One sponsor's logo on the ground it wants (or its name), `mono` = a plain near-white tile whatever the logo. */
export function logoPlate(ctx, img, name, x, y, w, h, s, { r = 14, line = true } = {}) {
  const look = logoLook(img);
  const light = '#ffffff';
  const ground = img ? logoGround(look, s.pal.ink, light) : light;
  fillBox(ctx, x, y, w, h, ground, r);
  if (line) strokeBox(ctx, x, y, w, h, s.dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)', 1.5, r);
  if (look.img) {
    const pad = Math.min(w, h) * (look.kind === 'solid' ? 0.1 : 0.16);
    ctx.save();
    ctx.imageSmoothingQuality = 'high';
    drawContain(ctx, look.img, x + pad, y + pad, w - 2 * pad, h - 2 * pad);
    ctx.restore();
  } else {
    const on = surface(s.pal, light);
    const t = setText(ctx, name, { w: w * 0.84, h: h * 0.8, size: Math.min(46, h * 0.3), min: 18, lines: 3, role: 'head', lh: 1.08, hl: false });
    paintText(ctx, t, x + w * 0.08, y + (h - t.h) / 2, { color: on.text, w: w * 0.84, align: 'center' });
  }
}

/** Sponsors in even tiles, as large as the box allows; the last row is centred. */
export function logosBlock(ctx, logos, w, h, f, look, s, photos) {
  const n = logos.length;
  const gap = (look.gap ?? 16) * f.u;
  let best = null;
  for (let cols = 1; cols <= Math.min(n, 6); cols++) {
    const rows = Math.ceil(n / cols);
    const tw = (w - gap * (cols - 1)) / cols;
    const th = Math.min((h - gap * (rows - 1)) / rows, tw * 0.62);
    if (th < 40) continue;
    const real = Math.min(tw, th * 2.6);
    // One logo alone under full rows looks forgotten.
    const last = n % cols;
    const score = real * th * (rows > 1 && last === 1 && cols > 2 ? 0.42 : (rows > 1 && last && last < cols / 2 ? 0.66 : 1));
    if (!best || score > best.score) best = { cols, rows, tw: real, th, score };
  }
  if (!best) return { h: h + 1, over: true, tile: 0, nodes: () => [] };
  const { cols, rows, tw, th } = best;
  return {
    h: rows * th + gap * (rows - 1), over: false, tile: th,
    nodes: (x, y, extra = 0) => logos.map((l, i) => {
      const r = Math.floor(i / cols);
      const inRow = Math.min(cols, n - r * cols);
      const rowW = inRow * tw + (inRow - 1) * gap;
      const lx = (look.align === 'left' ? x : x + (w - rowW) / 2) + (i % cols) * (tw + gap);
      const ly = y + r * (th + gap + Math.min(extra / Math.max(1, rows), 20 * f.u));
      return { x: lx, y: ly, w: tw, h: th, index: i, draw: (c) => logoPlate(c, photos.get(l.logo) ?? null, l.name, lx, ly, tw, th, s, { r: look.radius ?? 14 }) };
    }),
  };
}

// ---- Pictures of things --------------------------------------------------------

/** The venue's map: an abstract street plan (its own for every event) with the pin and the venue's name. */
export function drawMap(ctx, x, y, w, h, { s, seed = 1, label = '', r = 18, drop = 1 }) {
  const rnd = seeded(seed);
  const ground = s.dark ? mix(s.bg, '#ffffff', 0.1) : mix(s.bg, s.deco, 0.07);
  const road = s.dark ? mix(s.bg, '#ffffff', 0.26) : '#ffffff';
  ctx.save();
  box(ctx, x, y, w, h, r);
  ctx.clip();
  fillBox(ctx, x, y, w, h, ground);
  const u = Math.min(w, h) / 100;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(-0.2 + rnd() * 0.4);
  const R = Math.hypot(w, h) / 2 + 20;
  const step = 26 * u;
  // City blocks, a park among them.
  for (let i = -Math.ceil(R / step); i <= R / step; i++) {
    for (let j = -Math.ceil(R / step); j <= R / step; j++) {
      const k = rnd();
      fillBox(ctx, i * step + 2 * u, j * step + 2 * u, step - 4 * u, step - 4 * u, k < 0.12 ? mix(ground, s.deco2, 0.42) : mix(ground, s.deco, 0.06 + k * 0.1), 2 * u);
    }
  }
  ctx.strokeStyle = road;
  ctx.lineCap = 'butt';
  for (const [a, width] of [[0, 8], [-2, 5], [2, 5]]) {
    ctx.lineWidth = width * u;
    ctx.beginPath(); ctx.moveTo(a * step, -R); ctx.lineTo(a * step, R); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-R, a * step); ctx.lineTo(R, a * step); ctx.stroke();
  }
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.arc(step * 0.9, step * 0.6, step * 2.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // The pin, and the name on a plate beside it.
  const pin = Math.min(h * 0.4, 130);
  const cx = x + w / 2;
  const cy = y + h * (label ? 0.6 : 0.66) - (1 - drop) * 60;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, drop * 2);
  ctx.fillStyle = 'rgba(15,23,42,0.22)';
  ctx.beginPath(); ctx.ellipse(cx, y + h * (label ? 0.6 : 0.66), pin * 0.26, pin * 0.08, 0, 0, Math.PI * 2); ctx.fill();
  const pr = pin * 0.36;
  const fill = s.fill;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.bezierCurveTo(cx - pr * 0.5, cy - pr * 0.9, cx - pr, cy - pr * 1.2, cx - pr, cy - pin + pr);
  ctx.arc(cx, cy - pin + pr, pr, Math.PI, 0);
  ctx.bezierCurveTo(cx + pr, cy - pr * 1.2, cx + pr * 0.5, cy - pr * 0.9, cx, cy);
  ctx.fill();
  disc(ctx, cx, cy - pin + pr, pr * 0.42, '#ffffff');
  ctx.restore();
  if (label) {
    const t = setText(ctx, label, { w: w * 0.82, size: Math.max(MIN_TEXT, Math.min(34, h * 0.12)), min: MIN_TEXT, lines: 2, weight: 700, lh: 1.16, balance: true });
    const ph = t.h + 28;
    const py = Math.min(y + h - ph - 14, cy + pin * 0.16 + 12);
    fillBox(ctx, cx - t.w / 2 - 24, py, t.w + 48, ph, '#ffffff', 10);
    paintText(ctx, t, cx - t.w / 2, py + 14, { color: surface(s.pal, '#ffffff').text, w: t.w, align: 'center' });
  }
}

/** The event in CampBuddy, on a phone: its name, its first talks, the app's tabs. Drawn at any size (w, h is the phone). */
export function drawPhone(ctx, x, y, w, kit, s, { rows = null, shown = 1 } = {}) {
  const h = w * 2.02;
  const u = w / 100;
  const p = surface(s.pal, '#ffffff');
  const main = s.pal.primary;
  const on = surface(s.pal, main);
  shadowed(ctx, { y: 18, blur: 50, color: 'rgba(15,23,42,0.3)' }, () => fillBox(ctx, x, y, w, h, '#111827', 13 * u));
  ctx.save();
  box(ctx, x + 2.6 * u, y + 2.6 * u, w - 5.2 * u, h - 5.2 * u, 10.6 * u);
  ctx.clip();
  fillBox(ctx, x, y, w, h, '#ffffff');
  fillBox(ctx, x, y, w, 47 * u, main);
  fillBox(ctx, x + 36 * u, y + 6 * u, 28 * u, 6 * u, '#111827', 3 * u);
  const name = setText(ctx, kit.short ?? kit.event.name, { w: 80 * u, size: 9.5 * u, min: 5, lines: 2, role: 'head', lh: 1.04 });
  paintText(ctx, name, x + 10 * u, y + 18 * u, { color: on.text });
  const when = setText(ctx, kit.event.dates ?? '', { w: 80 * u, size: 5.6 * u, min: 4, lines: 1, weight: 600 });
  paintText(ctx, when, x + 10 * u, y + 18 * u + name.h + 4 * u, { color: on.text });
  const talks = (rows ?? (kit.schedule?.sessions ?? []).filter((t) => t.speakers?.length)).slice(0, 3);
  const list = talks.length ? talks : [{ title: 'Schedule' }, { title: 'Venue and Wi-Fi' }, { title: 'People to meet' }];
  let ty = y + 54 * u;
  list.forEach((t, i) => {
    const a = Math.max(0, Math.min(1, shown * list.length - i));
    if (!a) return;
    ctx.save();
    ctx.globalAlpha *= a;
    const title = setText(ctx, t.title, { w: 64 * u, size: 6.6 * u, min: 4.6 * u, lines: 3, weight: 700, lh: 1.16 });
    const rh = 37 * u;
    if (ty + rh < y + h - 24 * u) {
      fillBox(ctx, x + 8 * u, ty, w - 16 * u, rh, mix('#ffffff', main, 0.06), 4 * u);
      paintText(ctx, title, x + 13 * u, ty + 5 * u, { color: p.text });
      if (t.time) paintText(ctx, setText(ctx, t.time, { w: 60 * u, size: 5 * u, min: 4, lines: 1, weight: 600 }), x + 13 * u, ty + rh - 8.5 * u, { color: p.accent });
      icon(ctx, i === 0 ? 'star' : 'check', x + w - 16 * u, ty + rh / 2, 8 * u, i === 0 ? p.accent : mix('#ffffff', p.text, 0.45), 2.4);
    }
    ctx.restore();
    ty += rh + 4 * u;
  });
  fillBox(ctx, x, y + h - 21 * u, w, 21 * u, '#ffffff');
  rule(ctx, x, y + h - 21 * u, x + w, y + h - 21 * u, 'rgba(15,23,42,0.14)', Math.max(1, 0.5 * u));
  ['calendar', 'star', 'users', 'map-pin'].forEach((n, i) => icon(ctx, n, x + (17 + i * 22) * u, y + h - 12 * u, 8 * u, i === 0 ? p.accent : mix('#ffffff', p.text, 0.5), 2.2));
  ctx.restore();
  return h;
}

/** Rasterises a node once and draws that copy from then on (the reels: shadows, photos and text cost nothing per frame). */
export function cached(node, pad = 60) {
  let sprite = null;
  return {
    ...node,
    draw: (ctx) => {
      if (!sprite) {
        const k = Math.min(2, Math.max(1, scaleOf(ctx)));
        sprite = document.createElement('canvas');
        sprite.width = Math.max(1, Math.ceil((node.w + 2 * pad) * k));
        sprite.height = Math.max(1, Math.ceil((node.h + 2 * pad) * k));
        const c = sprite.getContext('2d');
        c.scale(k, k);
        c.translate(pad - node.x, pad - node.y);
        node.draw(c);
      }
      ctx.drawImage(sprite, node.x - pad, node.y - pad, node.w + 2 * pad, node.h + 2 * pad);
    },
  };
}
