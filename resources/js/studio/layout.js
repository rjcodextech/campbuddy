// The studio's sizes, and the pieces every post and people card is put together
// from: the words' column (kicker, headline, line, body, fitted together), the
// event's logo, and the foot (what scanning gets you, the QR, the brands).

import { MIN_TEXT, drawMap, drawPhone, logosBlock, peopleBlock, rowsBlock, rowsOf } from './blocks.js';
import { contrast } from './color.js';
import { artFor, artInfo, logoGround, logoLook, recolour } from './images.js';
import { drawQr, fillBox, icon } from './shapes.js';
import { paintText, setText } from './text.js';

// Instagram portrait, square (Instagram, LinkedIn), story / reel cover, X (16:9) and LinkedIn / blog link (1.91:1).
export const SIZES = { '1080x1350': [1080, 1350], '1080x1080': [1080, 1080], '1080x1920': [1080, 1920], '1600x900': [1600, 900], '1200x627': [1200, 627] };

// u: the size of everything; m: the side margin; top / bottom: where words may start and end (a story keeps
// Instagram's own buttons clear: 250 px at the top, 270 at the foot); head: the headline's starting size.
const FORMATS = {
  '1080x1350': { kind: 'portrait', u: 1, m: 72, top: 64, bottom: 64, head: 112, logo: 104 },
  '1080x1080': { kind: 'square', u: 0.92, m: 60, top: 50, bottom: 50, head: 88, logo: 84 },
  '1080x1920': { kind: 'story', u: 1.14, m: 76, top: 250, bottom: 270, head: 124, logo: 122 },
  '1600x900': { kind: 'wide', wide: true, u: 1, m: 72, top: 64, bottom: 64, head: 92, logo: 96 },
  '1200x627': { kind: 'link', wide: true, u: 0.8, m: 46, top: 38, bottom: 38, head: 62, logo: 62 },
};

export function formatOf(size) {
  const key = SIZES[size] ? size : '1080x1350';
  const [W, H] = SIZES[key];
  const f = FORMATS[key];
  return { ...f, W, H, size: key, end: H - f.bottom, w: W - 2 * f.m };
}

/** What scanning a card gets you, said about the event (1 Dec 2026, owner: promote the event, not only the app). */
export const CTA = {
  'save-the-date': 'Scan for the schedule, venue and tickets',
  countdown: 'Scan for the schedule, venue and tickets',
  organizers: 'Scan to meet the organizers',
  tickets: 'Scan for the schedule, venue and tickets',
  venue: 'Scan for the venue details',
  news: 'Scan for the latest event updates',
  schedule: 'Scan for the full schedule',
  app: 'Scan to open the event in CampBuddy',
  speakers: 'Scan to save their talks',
  sponsors: 'Scan to see their deals for you',
  volunteers: 'Scan to meet the volunteers',
  today: "Scan for today's schedule",
  spotlight: 'Scan to save this talk',
  contributor: 'Scan to find your table',
  'thank-you': 'Scan to keep your day as a PDF',
};

/** "12–13 Dec 2026 · Delhi". */
export const whenWhere = (kit) => [kit.event.dates, kit.promo?.city].filter(Boolean).join(' · ') || kit.event.name;

// ---- The body ------------------------------------------------------------------

export const CROWD = 24;

// The smallest a face or a logo may be on one card; smaller, and the pager makes another card.
const LEAST = { face: { portrait: 168, square: 150, story: 190, wide: 150, link: 100 }, logo: { portrait: 94, square: 86, story: 104, wide: 88, link: 70 } };

/** The block for a post's body in `b` ({ w, h }): { ok, h, nodes(x, y, extra) }. */
export function bodyBlock(ctx, env, content, b, look, s) {
  const { f, kit, photos } = env;
  const body = content.body ?? { type: 'none' };
  if (body.type === 'photos' || body.type === 'session') {
    const people = body.type === 'photos' ? body.people ?? [] : (body.speakers ?? []).map((name, i) => ({ name, photo: body.photos?.[i] ?? null }));
    // A crowd (every volunteer) may stand closer than a few speakers.
    const least = LEAST.face[f.kind] * (look.small ?? 1) * (body.of > CROWD ? 0.7 : 1);
    // A spotlight talk is about its speaker: the headline gives way to a large face.
    const wanted = body.type === 'session' ? least * ({ 1: 1.8, 2: 1.4 }[people.length] ?? 1.1) : least;
    const make = (talks) => peopleBlock(ctx, people.map((p) => ({ name: p.name, photo: p.photo, meta: talks && p.talk ? `“${p.talk}”` : null })), b.w, b.h, f, look, s, photos);
    // Their talks too, but only while the faces stay large.
    let block = people.length <= 4 && people.some((p) => p.talk) ? make(true) : null;
    if (!block || block.over || block.face < least * 1.3) block = make(false);
    return { ...block, ok: !block.over && (block.face >= wanted || (people.length <= 1 && body.type !== 'session')) };
  }
  if (body.type === 'logos') {
    const block = logosBlock(ctx, body.logos ?? [], b.w, b.h, f, look, s, photos);
    return { ...block, ok: !block.over && (block.tile >= LEAST.logo[f.kind] * (look.small ?? 1) || (body.logos ?? []).length <= 2) };
  }
  if (body.type === 'countdown') {
    const n = setText(ctx, String(body.days), { w: b.w, h: b.h, size: 420 * f.u, min: 80, lines: 1, role: 'head', hl: false });
    return { h: n.h, ok: !n.over, nodes: (x, y) => [{ x, y, w: b.w, h: n.h, draw: (c) => paintText(c, n, x, y, { color: s.accent, w: b.w, align: look.align ?? 'left' }) }] };
  }
  const rows = rowsOf(content, kit);
  if (!rows.length) return { h: 0, ok: true, nodes: () => [] };

  // The venue's map stands over its rows, the app's phone beside them, where there is room for both.
  if (content.key === 'venue' && look.visual !== false && b.w >= 400) {
    for (const part of [0.46, 0.4, 0.34]) {
      const mapH = Math.min(b.h * part, b.w * 0.62);
      if (mapH < 150 * f.u) break;
      const gap = 26 * f.u;
      const under = fitRows(ctx, rows, b.w, b.h - mapH - gap, f, look, s);
      if (!under.ok) continue;
      return { ok: true, h: mapH + gap + under.h, nodes: (x, y, extra = 0) => [{ x, y, w: b.w, h: mapH + extra * 0.6, draw: (c) => drawMap(c, x, y, b.w, mapH + extra * 0.6, { s, seed: kit.event.seed, r: look.radius ?? 18 }) }, ...under.nodes(x, y + mapH + gap + extra * 0.6, extra * 0.4)] };
    }
  }
  if (content.key === 'app' && look.visual !== false && b.w >= 600 && b.h >= 400) {
    const pw = Math.min(b.w * 0.35, b.h / 2.04);
    const gap = 44 * f.u;
    const beside = fitRows(ctx, rows.map((r) => ({ ...r, meta: null })), b.w - pw - gap, b.h, f, { ...look, cols: 1 }, s);
    if (beside.ok && pw > 190) {
      const ph = pw * 2.02;
      const h = Math.max(ph, beside.h);
      return { ok: true, h, nodes: (x, y, extra = 0) => [...beside.nodes(x, y + (h - beside.h) / 2, extra), { x: x + b.w - pw, y, w: pw, h: ph, draw: (c) => drawPhone(c, x + b.w - pw, y + (h + extra - ph) / 2, pw, kit, s) }] };
    }
  }
  return fitRows(ctx, rows, b.w, b.h, f, look, s);
}

/** The rows at the largest scale that fits; in two columns when that lets a long list be larger. */
export function fitRows(ctx, rows, w, h, f, look, s) {
  const options = look.cols ? [look.cols] : (rows.length >= 4 && w >= 820 * Math.min(1, f.u) ? [1, 2] : [1]);
  let best = null;
  for (const cols of options) {
    for (let k = look.most ?? 1.42; k >= 0.78; k -= 0.06) {
      if (best && k <= best.k * (cols > 1 ? 1.28 : 1)) break;
      const block = rowsBlock(ctx, rows, w, f.u * k, { ...look, cols }, s);
      if (block.over || block.h > h) continue;
      best = { ...block, k };
      break;
    }
  }
  if (best) return { ...best, ok: true };
  const block = rowsBlock(ctx, rows, w, f.u * 0.78, { ...look, cols: 1 }, s);
  return { ...block, ok: false };
}

// ---- The words' column -----------------------------------------------------------

/**
 * Kicker, headline, line and body in one box, fitted together: the headline gives way (down to half its
 * size) before the body is too big, and what room is left is shared out, so a card never ends half empty.
 * Words on their own always fit: they give up size first, then the line, then the kicker.
 *   o = { s, kicker: { mode: 'caps' | 'tag' | 'rules', … }, head: { size, lines, hl, upper, lh }, body: look | null, align, gap, anchor }
 */
export function column(ctx, env, content, b, o) {
  const { f } = env;
  const { s, align = 'left', parts = ['kicker', 'head', 'line', 'body'] } = o;
  const has = (p) => parts.includes(p);
  const gap = (o.gap ?? 26) * f.u;
  const kickerText = has('kicker') && String(content.kicker ?? '').trim();
  let kickerMode = o.kicker?.mode ?? 'caps';
  const kickerAt = (side) => setText(ctx, kickerText, { w: b.w - side, size: Math.max(MIN_TEXT, (o.kicker?.size ?? 27) * f.u), min: MIN_TEXT, lines: 2, weight: 700, track: 0.08, upper: true, balance: true, lh: 1.25, hl: false });
  let kicker = kickerText ? kickerAt(kickerMode === 'tag' ? 44 * f.u : (kickerMode === 'rules' ? 180 * f.u : 0)) : null;
  // No room for the rules beside it: the kicker on one line matters more.
  if (kickerMode === 'rules' && kicker?.lines.length > 1) [kicker, kickerMode] = [kickerAt(0), 'caps'];
  let kickerH = kicker ? kicker.h + (kickerMode === 'tag' ? 26 * f.u : 0) : 0;
  const withBody = has('body') && o.body && (content.body?.type ?? 'none') !== 'skip';
  const size = o.head?.size ?? f.head;
  let last = null;
  let withLine = has('line') && Boolean(content.line);
  // Every card of one post has the same headline: planPost() says how far the fullest of them made it give way.
  const steps = [1, 0.9, 0.8, 0.7, 0.6, 0.5].filter((k) => !has('head') || k <= (content.headMost ?? 1));
  for (const k of withBody ? steps : [...steps, 'line', 'kicker'].flatMap((x) => (x === 'line' || x === 'kicker' ? [x, 0.7, 0.5] : [x]))) {
    if (k === 'line') { withLine = false; continue; }
    if (k === 'kicker') { [kicker, kickerH] = [null, 0]; continue; }
    const head = has('head') ? setText(ctx, content.headline, { w: b.w, size: size * k, min: Math.max(34 * f.u, 30), lines: o.head?.lines ?? 4, role: 'head', weight: o.head?.weight, auto: true, lh: o.head?.lh ?? 1.04, upper: o.head?.upper, track: o.head?.track ?? -0.012, h: withBody ? b.h * 0.62 : b.h - kickerH - gap }) : null;
    const line = withLine ? setText(ctx, content.line, { w: Math.min(b.w, 900 * f.u), size: Math.max(MIN_TEXT, (o.line?.size ?? 33) * f.u), min: MIN_TEXT, lines: 4, weight: o.line?.weight ?? 500, lh: 1.36, balance: true }) : null;
    const used = kickerH + (kicker && head ? gap * (o.kicker?.gap ?? 1) : 0) + (head?.h ?? 0) + (line ? line.h + (head ? gap * 1.05 : 0) : 0);
    const top = used ? used + gap * 1.45 : 0;
    const room = b.h - top;
    const body = withBody ? bodyBlock(ctx, env, content, { w: b.w, h: room }, o.body, s) : null;
    last = { head, line, body, used, top, room, ok: (!head?.over) && (withBody ? body.ok : used <= b.h + 1) };
    if (withBody && has('head')) env.give = Math.min(env.give ?? 1, k);
    if (last.ok) break;
  }
  const { head, line, body, used, top, room, ok } = last;
  return {
    ok, used, h: withBody ? top + body.h : used,
    paint() {
      const spare = Math.max(0, withBody ? room - body.h : b.h - used);
      const anchor = o.anchor ?? (withBody ? 'share' : 'top');
      let y = b.y + (anchor === 'middle' ? spare / 2 : (anchor === 'bottom' ? spare : (anchor === 'share' && withBody ? spare * 0.12 : 0)));
      if (kicker) {
        paintKicker(ctx, kicker, b, y, kickerMode, align, s, f);
        y += kickerH + (head ? gap * (o.kicker?.gap ?? 1) : 0);
      }
      if (head) y = paintText(ctx, head, b.x, y, { color: o.head?.color ?? s.text, align, w: b.w, hl: { mode: 'color', color: s.accent, fill: s.fill, on: s.onFill, ...(o.head?.hl ?? {}) } });
      if (line) {
        if (head) y += gap * 1.05;
        y = paintText(ctx, line, align === 'center' ? b.x : b.x, y, { color: s.dark ? s.text : s.muted, align, w: b.w, hl: { mode: 'color', color: s.accent } });
      }
      if (withBody) {
        const by = b.y + top + (anchor === 'share' ? spare * 0.34 : (anchor === 'middle' ? spare / 2 : (anchor === 'bottom' ? spare : 0)));
        const rest = b.y + b.h - by - body.h;
        body.nodes(b.x, by, Math.max(0, rest * 0.9)).forEach((n) => n.draw(ctx));
      }
      return y;
    },
  };
}

function paintKicker(ctx, set, b, y, mode, align, s, f) {
  if (mode === 'tag') {
    const pw = set.w + 44 * f.u;
    const x = align === 'center' ? b.x + (b.w - pw) / 2 : b.x;
    fillBox(ctx, x, y, pw, set.h + 26 * f.u, s.fill);
    paintText(ctx, set, x + 22 * f.u, y + 13 * f.u, { color: s.onFill, w: set.w, align });
    return;
  }
  paintText(ctx, set, b.x, y, { color: s.accent, w: b.w, align });
  if (mode === 'rules') {
    const mid = y + set.h / 2;
    for (const [x1, x2] of [[b.x + (b.w - set.w) / 2 - 84 * f.u, b.x + (b.w - set.w) / 2 - 22 * f.u], [b.x + (b.w + set.w) / 2 + 22 * f.u, b.x + (b.w + set.w) / 2 + 84 * f.u]]) fillBox(ctx, x1, mid - 1.5, x2 - x1, 3, s.accent);
  }
}

// ---- The event and the brands ------------------------------------------------------

/**
 * The event's logo in the box (x, y, w, h), on a plate only where its colours need one; its name when there is
 * no logo. Returns the width it took.
 */
export function eventLogo(ctx, env, x, y, w, h, s, { align = 'left', plate = null } = {}) {
  const { kit, logo } = env;
  const at = (dw) => x + (align === 'center' ? (w - dw) / 2 : (align === 'right' ? w - dw : 0));
  if (!logo) {
    const t = setText(ctx, kit.short ?? kit.event.name, { w, h, size: h * 0.5, min: MIN_TEXT, lines: 2, role: 'head', hl: false });
    paintText(ctx, t, x, y + (h - t.h) / 2, { color: s.text, w, align });
    return t.w;
  }
  const look = logoLook(logo);
  const img = look.img ?? logo;
  const bare = plate === null && (look.kind === 'light' ? s.dark : (look.kind === 'clear' && !s.dark));
  const pad = bare ? 0 : h * 0.12;
  const k = Math.min((w - 2 * pad * 1.4) / img.width, (h - 2 * pad) / img.height);
  const [iw, ih] = [img.width * k, img.height * k];
  const pw = iw + (bare ? 0 : 2 * pad * 1.4);
  const px = at(pw);
  const py = y + (h - ih - 2 * pad) / 2;
  if (!bare) fillBox(ctx, px, py, pw, ih + 2 * pad, logoGround(look, s.pal.ink, '#ffffff'), plate ?? Math.min(14, h * 0.14));
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, px + (bare ? 0 : pad * 1.4), py + pad, iw, ih);
  ctx.restore();
  return pw;
}

/** The brands' marks are dark and orange: on anything but a near-white ground they stand on a white plate. */
export const plated = (s) => s.dark || contrast(s.bg, '#ffffff') > 1.5;

/** CampBuddy × WPSimplified, `h` high, on its plate where it needs one. Returns its width. */
export function lockup(ctx, env, x, y, h, s, { align = 'left', w = Infinity, r = 8 } = {}) {
  const img = env.lockup;
  if (!img) return 0;
  const plate = plated(s);
  const pad = plate ? h * 0.26 : 0;
  const k = Math.min(1, (w - 2 * pad * 1.5) / ((img.width * (h - 2 * pad)) / img.height));
  const ih = (h - 2 * pad) * k;
  const iw = (img.width * ih) / img.height;
  const pw = iw + 2 * pad * 1.5;
  const px = align === 'center' ? x - pw / 2 : (align === 'right' ? x - pw : x);
  if (plate) fillBox(ctx, px, y + (h - ih - 2 * pad) / 2, pw, ih + 2 * pad, '#ffffff', r);
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, px + pad * 1.5, y + (h - ih) / 2, iw, ih);
  ctx.restore();
  return pw;
}

/** The QR on its white tile. */
export function qrTile(ctx, env, x, y, size, r = 10) {
  fillBox(ctx, x, y, size, size, '#ffffff', r);
  drawQr(ctx, env.qr, x, y, size, '#111827', '#ffffff');
}

/**
 * The foot in a box: the QR on one side; beside it what scanning gets you, the event's dates and city, and
 * the brands under them. `o` = { side: 'left' | 'right', role, brands, size }.
 */
export function footRow(ctx, env, b, s, o = {}) {
  const { f } = env;
  const q = Math.min(b.h, o.q ?? b.h);
  const left = o.side === 'left';
  qrTile(ctx, env, left ? b.x : b.x + b.w - q, b.y + (b.h - q) / 2, q, o.r ?? 10);
  const gap = (o.gap ?? 28) * f.u;
  const [tx, tw] = [left ? b.x + q + gap : b.x, b.w - q - gap];
  const lh = o.brands === false ? 0 : Math.max(34, (plated(s) ? 62 : 44) * f.u);
  // The dates are said once: in the kicker, or here.
  let when = o.when === false || (env.dated && f.kind === 'link') ? null : setText(ctx, whenWhere(env.kit), { w: tw, size: Math.max(MIN_TEXT, 25 * f.u), min: MIN_TEXT, lines: 2, weight: 600, lh: 1.2 });
  const g = 13 * f.u;
  const say = () => setText(ctx, env.cta, { w: tw, h: b.h - (lh ? lh + g * 1.4 : 0) - (when ? when.h + g : 0), size: (o.size ?? 38) * f.u, min: MIN_TEXT, lines: 4, role: o.role ?? 'text', weight: o.role === 'head' ? 800 : 700, lh: 1.16, balance: true, hl: false });
  let cta = say();
  if (cta.over && when) { when = null; cta = say(); }
  const total = cta.h + (when ? when.h + g : 0) + (lh ? lh + g * 1.4 : 0);
  let y = b.y + Math.max(0, (b.h - total) / 2);
  y = paintText(ctx, cta, tx, y, { color: s.text }) + g;
  if (when) y = paintText(ctx, when, tx, y, { color: plated(s) ? s.text : s.muted }) + g * 1.4;
  if (lh) lockup(ctx, env, tx, y, lh, s, { w: tw });
}

/** "2 / 3" with an arrow while there is more to swipe to. Returns its width. */
export function pageMark(ctx, env, x, y, s, { align = 'right', size = 25, block = false } = {}) {
  const { page, f } = env;
  if (!page || page.total < 2) return 0;
  const t = setText(ctx, `${page.index} / ${page.total}`, { w: 300, size: Math.max(MIN_TEXT, size * f.u), min: MIN_TEXT, lines: 1, weight: 700 });
  const more = page.index < page.total;
  const a = t.size * 1.15;
  const pad = block ? 16 * f.u : 0;
  const w = t.w + (more ? a + 10 * f.u : 0) + 2 * pad;
  const px = align === 'right' ? x - w : (align === 'center' ? x - w / 2 : x);
  if (block) fillBox(ctx, px, y - 12 * f.u, w, t.h + 24 * f.u, s.fill, 4);
  const color = block ? s.onFill : s.text;
  paintText(ctx, t, px + pad, y, { color });
  if (more) {
    const ay = y + t.h / 2;
    const ax = px + pad + t.w + 12 * f.u;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3 * f.u;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, ay); ctx.lineTo(ax + a * 0.8, ay);
    ctx.moveTo(ax + a * 0.5, ay - a * 0.28); ctx.lineTo(ax + a * 0.8, ay); ctx.lineTo(ax + a * 0.5, ay + a * 0.28);
    ctx.stroke();
    ctx.restore();
  }
  return w;
}

/** The site's skyline standing on the line y = `base`, as wide as the box, at a strength that stays behind the words. */
export function skyline(ctx, env, x, base, w, most, under, strength = 0.2, color = null) {
  const img = env.art?.illustration;
  if (!img) return;
  const art = color ? recolour(img, color, env.scale) : artFor(img, env.pal, under, env.scale);
  if (!art) return;
  const { aspect } = artInfo(img);
  let [aw, ah] = [w, w / aspect];
  if (ah > most) [aw, ah] = [most * aspect, most];
  ctx.save();
  ctx.globalAlpha *= strength;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(art, x + (w - aw) / 2, base - ah, aw, ah);
  ctx.restore();
}

/** The kicker's neighbour on some designs: a small icon and words ("12–13 Dec 2026 · Delhi"). */
export function iconLine(ctx, name, text, x, y, w, s, f, { size = 25, align = 'left', color = s.text, weight = 600 } = {}) {
  const t = setText(ctx, text, { w: w - size * f.u * 1.6, size: Math.max(MIN_TEXT, size * f.u), min: MIN_TEXT, lines: 2, weight, lh: 1.2, balance: align === 'center' });
  const iw = t.size * 1.2;
  const total = t.w + iw + 10 * f.u;
  const x0 = align === 'center' ? x + (w - total) / 2 : (align === 'right' ? x + w - total : x);
  icon(ctx, name, x0 + iw / 2, y + t.h / 2, iw, s.accent, 2.2);
  paintText(ctx, t, x0 + iw + 10 * f.u, y, { color });
  return t.h;
}
