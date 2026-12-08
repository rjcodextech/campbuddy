// The studio's text engine. One text is parsed (with its *highlighted* words),
// broken into balanced lines with no lonely last word, and set at the largest
// size that fits its box: words are never cut, never "…", never outside the box.
// Widths are measured once at 100 px and scaled, so fitting costs no redraws and
// a card reads the same at 1x, 2x (HD) and 6x (print).

import { font } from './fonts.js';
import { box } from './shapes.js';

const EM = 100;
const measured = new Map();

function metrics(ctx, css, track, text) {
  const key = `${css}|${track}|${text}`;
  let m = measured.get(key);
  if (!m) {
    ctx.font = css;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${track * EM}px`;
    const r = ctx.measureText(text);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    m = { w: Math.max(0, r.width - ('letterSpacing' in ctx ? track * EM : 0)), up: r.actualBoundingBoxAscent ?? EM * 0.74, down: r.actualBoundingBoxDescent ?? EM * 0.2 };
    if (measured.size > 12000) measured.clear();
    measured.set(key, m);
  }
  return m;
}

/** Widths measured before a font arrived are wrong: forget them when the fonts change. */
export function forgetMetrics() {
  measured.clear();
}

// Scripts that join or stack their letters break apart when spaced out, and have no capitals.
const JOINED = /[֐-෿฀-໿က-႟ក-៿]/;

/**
 * The words of a text and what is highlighted in them: *words between stars*. With none marked, `auto`
 * highlights the last word (and the one before a very short last word; never one in brackets). A star without a partner is dropped.
 */
export function parse(text, auto = false) {
  const raw = String(text ?? '');
  const stars = (raw.match(/\*/g) ?? []).length;
  const usable = stars - (stars % 2);
  const words = [];
  let seen = 0;
  let hl = false;
  raw.split('\n').forEach((line, row) => {
    line.split(/\s+/).filter(Boolean).forEach((token, i) => {
      const parts = [];
      let t = '';
      const push = () => { if (t) parts.push({ t, hl }); t = ''; };
      for (const ch of token) {
        if (ch !== '*') t += ch;
        else {
          push();
          if (++seen <= usable) hl = !hl;
        }
      }
      push();
      // The full stop or comma after a marked word belongs to its mark.
      const tail = parts.at(-1);
      if (parts.length > 1 && parts.at(-2).hl && !tail.hl && /^[^\p{L}\p{N}]+$/u.test(tail.t)) parts.splice(-2, 2, { t: parts.at(-2).t + tail.t, hl: true });
      if (parts.length) words.push({ t: parts.map((p) => p.t).join(''), parts, start: row > 0 && i === 0 });
    });
  });
  if (auto && !usable && words.length > 1 && !words.at(-1).t.endsWith(')')) {
    const mark = (w) => w?.parts.forEach((p) => { p.hl = true; });
    mark(words.at(-1));
    if (words.length > 2 && words.at(-1).t.replace(/[^\p{L}\p{N}]/gu, '').length <= 3) mark(words.at(-2));
  }
  return words;
}

/** The same words without their stars. */
export const plain = (text) => parse(text).map((w) => w.t).join(' ');

const MONTH = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i;

/** Words that belong on one line: "8:00 AM", "12 Dec 2026", "Sat 12", "WordCamp Delhi", "Dr. Rao", "12 sessions", a "·" and what is before it. */
function together(a, b) {
  if (/^[·|–—&+/]$/.test(b)) return true;
  if (/^\d{1,2}(:\d{2})?$/.test(a) && /^(am|pm)\b/i.test(b)) return true;
  if (/^\d{1,2}(–\d{1,2})?$/.test(a) && MONTH.test(b)) return true;
  if (MONTH.test(a) && /^(\d{4}|\d{1,2})\b/.test(b)) return true;
  if (/^(mon|tue|wed|thu|fri|sat|sun)(day)?$/i.test(a) && /^\d/.test(b)) return true;
  if (/^(wordcamp|day|dr\.?|st\.?|mr\.?|ms\.?|mrs\.?|prof\.?|no\.?)$/i.test(a)) return true;
  return /^[₹$€£]?\d[\d,.]*\+?$/.test(a) && /^\p{L}/u.test(b);
}

/**
 * Sets a text: the largest size from `size` down to `min` where it fits `w`, `lines` and `h`.
 * Past `min` it takes the lines it needs (then `over` says it is taller than `h`), and only a single
 * word wider than the box goes smaller still.
 *
 * @return {{ lines, size, lh, up, down, w, h, over }} h from the top of the capitals to the foot of the last line
 */
export function setText(ctx, text, { w, h = Infinity, size = 40, min = 24, lines = 99, role = 'text', weight, lh, track = 0, upper = false, auto = false, balance = role === 'head', hl = true } = {}) {
  const joined = JOINED.test(String(text ?? ''));
  const spacing = joined ? 0 : track;
  const leading = lh ?? (role === 'head' ? 1.06 : 1.34);
  const css = font(role, EM, weight);
  const words = parse(upper && !joined ? String(text ?? '').toUpperCase() : text, auto);
  const empty = { lines: [], size, lh: leading, up: 0, down: 0, w: 0, h: 0, over: false, role, weight, track: spacing };
  if (!words.length) return empty;
  const space = metrics(ctx, css, spacing, 'n n').w - metrics(ctx, css, spacing, 'nn').w + spacing * EM;

  let items = words.map((word) => {
    let at = 0;
    const parts = word.parts.map((p) => {
      const pw = metrics(ctx, css, spacing, p.t).w;
      const part = { t: p.t, hl: hl && p.hl, x: at, w: pw };
      at += pw + spacing * EM;
      return part;
    });
    return { t: word.t, parts, w: at - spacing * EM, start: word.start };
  });

  const join = (group) => {
    let at = 0;
    const placed = group.map((g) => { const x = at; at += g.w + space; return { ...g, x }; });
    return { words: placed, w: at - space, start: group[0].start };
  };
  const groups = (room) => {
    const out = [];
    out.split = false;
    for (let i = 0; i < items.length;) {
      let j = i + 1;
      while (j < items.length && !items[j].start && together(items[j - 1].t, items[j].t)) {
        if (join(items.slice(i, j + 1)).w > room) { out.split = true; break; }
        j++;
      }
      out.push(join(items.slice(i, j)));
      i = j;
    }
    return out;
  };
  const flow = (chunks, room) => {
    const out = [];
    let line = null;
    for (const c of chunks) {
      if (line && !c.start && line.w + space + c.w <= room + 0.01) {
        c.words.forEach((x) => line.words.push({ ...x, x: line.w + space + x.x }));
        line.w += space + c.w;
        line.n++;
      } else {
        line = { words: c.words.map((x) => ({ ...x })), w: c.w, n: 1 };
        out.push(line);
      }
    }
    return out;
  };
  const broken = (room) => {
    const chunks = groups(room);
    let best = flow(chunks, room);
    const n = best.length;
    const tag = (set) => Object.assign(set, { split: chunks.split });
    if (n < 2) return tag(best);
    const widest = Math.max(...chunks.map((c) => c.w));
    if (balance) {
      let lo = widest;
      let hi = room;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        const tryIt = flow(chunks, mid);
        if (tryIt.length <= n) { best = tryIt; hi = mid; } else lo = mid;
      }
      return tag(best);
    }
    // A last line of one short word: the lines above give it company.
    for (let k = 0.96; k > 0.55 && best.at(-1).w < room * 0.26 && room * k >= widest; k -= 0.04) {
      const tryIt = flow(chunks, room * k);
      if (tryIt.length > n) break;
      best = tryIt;
    }
    return tag(best);
  };
  const all = items.map((i) => i.t).join('');
  const ink = joined ? metrics(ctx, css, spacing, all) : metrics(ctx, css, spacing, upper || !/[a-z]/.test(all) ? 'H0' : 'Hldk');
  // A line of text keeps its full depth, so rows sit evenly; a headline or capitals end at their own ink.
  const foot = joined ? ink.down : metrics(ctx, css, spacing, /[gjpqy,;()Q]/.test(all) || (role === 'text' && !upper && /[a-z]/.test(all)) ? 'gy' : 'H').down;
  const height = (n, s) => ((ink.up + foot) / EM) * s + (n - 1) * leading * s;
  // A headline goes a little smaller rather than leave one short word alone on a line, or part "WordCamp" from its city.
  const even = (set) => !set.split && (set.length < 2 || Math.min(...set.map((l) => l.w)) >= Math.max(...set.map((l) => l.w)) * 0.4);
  const fits = (s, shaped = false) => {
    const room = (w * EM) / s;
    if (items.some((i) => i.w > room)) return null;
    const set = broken(room);
    return set.length <= lines && height(set.length, s) <= h && (!shaped || even(set)) ? set : null;
  };

  let s = Math.max(size, min);
  let set = fits(s);
  if (balance && (!set || !even(set))) {
    for (let k = 0.98; k >= 0.62 && size * k >= min; k -= 0.02) {
      const got = fits(size * k, true);
      if (got) return done(got, size * k);
    }
  }
  if (!set) {
    let lo = min;
    let hi = s;
    set = fits(lo);
    if (set) {
      s = lo;
      while (hi - lo > 1) {
        const mid = Math.round((lo + hi) / 2);
        const got = fits(mid);
        if (got) { lo = mid; s = mid; set = got; } else hi = mid;
      }
    } else {
      // Every word at the smallest size. One too wide on its own is broken if it is a web address; a name never is, it goes smaller.
      s = min;
      const room = (w * EM) / s;
      items = items.flatMap((item) => (item.w <= room || !(/[/._]/.test(item.t) || item.t.length > 32) ? [item] : splitWord(ctx, item, room, css, spacing)));
      const widest = Math.max(...items.map((i) => i.w));
      if (widest > room) s = Math.max(10, (w * EM) / widest);
      set = broken((w * EM) / s);
    }
  }
  return done(set, s);

  function done(chosen, px) {
    const k = px / EM;
    // A "·" left hanging at the end of a line has nothing to separate.
    chosen.forEach((line, i) => {
      if (i === chosen.length - 1 || line.words.length < 2 || !/^[·|]$/.test(line.words.at(-1).t)) return;
      line.words.pop();
      line.w = line.words.at(-1).x + line.words.at(-1).w;
    });
    const laid = chosen.map((line) => ({ w: line.w * k, words: line.words.map((x) => ({ t: x.t, x: x.x * k, w: x.w * k, parts: x.parts.map((p) => ({ ...p, x: p.x * k, w: p.w * k })) })) }));
    const total = height(laid.length, px);
    return { lines: laid, size: px, lh: leading, up: ink.up * k, down: foot * k, w: Math.max(...laid.map((l) => l.w)), h: total, over: total > h + 1 || laid.length > lines, role, weight, track: spacing };
  }
}

/** A word wider than its line, broken after a slash, a dot or a dash (web addresses), else anywhere. */
function splitWord(ctx, item, room, css, spacing) {
  const pieces = item.t.split(/(?<=[/._-])/).length > 1 ? item.t.split(/(?<=[/._-])/) : [...item.t];
  const out = [];
  let t = '';
  const push = () => { if (t) out.push({ t, parts: [{ t, hl: item.parts[0].hl, x: 0, w: metrics(ctx, css, spacing, t).w }], w: metrics(ctx, css, spacing, t).w, start: out.length > 0 }); t = ''; };
  for (const p of pieces) {
    if (t && metrics(ctx, css, spacing, t + p).w > room) push();
    t += p;
  }
  push();
  return out;
}

/** The highlighted runs of a line, neighbouring words joined: [{ x, w }]. */
function runs(line) {
  const out = [];
  line.words.forEach((word, i) => word.parts.forEach((p, j) => {
    if (!p.hl) return;
    const last = out.at(-1);
    const x = word.x + p.x;
    if (last && last.next === `${i}.${j}`) last.w = x + p.w - last.x;
    else out.push({ x, w: p.w });
    out.at(-1).next = j + 1 < word.parts.length ? `${i}.${j + 1}` : `${i + 1}.0`;
  }));
  return out;
}

/**
 * Paints a set text with its top-left at (x, y); `w` is the box it is aligned in.
 * `hl` = { mode, color, fill, on }: how highlighted words look —
 *   color (the words in `color`), marker (a felt-tip band of `fill` behind them), underline (a brush line of
 *   `fill`), pill / block (on a round or square block of `fill`, in `on`), box (a drafting frame in `color`).
 * `word(line, index, word)` lets the reels move each word: { a, dx, dy, s, chars } (null = not there yet).
 */
export function paintText(ctx, set, x, y, { color, align = 'left', w = set.w, hl = null, word = null, grow = 1 } = {}) {
  if (!set.lines.length) return y;
  const s = set.size;
  ctx.save();
  ctx.font = font(set.role, s, set.weight);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let n = 0;
  set.lines.forEach((line, i) => {
    const lx = x + (align === 'center' ? (w - line.w) / 2 : (align === 'right' ? w - line.w : 0));
    const base = y + set.up + i * set.lh * s;
    const mode = hl?.mode ?? 'color';
    const moves = word ? line.words.map((wd) => word(i, n++, wd)) : null;
    runs(line).forEach((run) => {
      // The mark comes in with its first word.
      const first = moves ? line.words.findIndex((wd) => wd.x + wd.w > run.x + 1) : -1;
      const m = moves ? moves[first] : null;
      if (moves && !m) return;
      const p = (m?.grow ?? m?.a ?? 1) * grow;
      const rx = lx + run.x + (m?.dx ?? 0);
      const ry = base + (m?.dy ?? 0);
      const pad = s * 0.13;
      ctx.save();
      ctx.globalAlpha *= m?.a ?? 1;
      if (mode === 'pill' || mode === 'block') {
        ctx.fillStyle = hl.fill;
        const top = ry - set.up - s * 0.12;
        const hh = set.up + s * 0.12 + Math.max(set.down, s * 0.12) + s * 0.04;
        box(ctx, rx - pad, top, (run.w + 2 * pad) * p, hh, mode === 'pill' ? s * 0.2 : 0);
        ctx.fill();
      } else if (mode === 'marker') {
        ctx.fillStyle = hl.fill;
        const rw = (run.w + s * 0.16) * p;
        ctx.beginPath();
        ctx.moveTo(rx - s * 0.08, ry - s * 0.28);
        ctx.lineTo(rx - s * 0.08 + rw, ry - s * 0.33);
        ctx.lineTo(rx - s * 0.05 + rw, ry + s * 0.08);
        ctx.lineTo(rx - s * 0.05, ry + s * 0.12);
        ctx.closePath();
        ctx.fill();
      } else if (mode === 'underline') {
        const t = Math.max(5, s * 0.085);
        const uy = ry + Math.max(s * 0.16, t * 1.2);
        ctx.strokeStyle = hl.fill;
        ctx.lineWidth = t;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rx + t / 2, uy + t * 0.3);
        ctx.quadraticCurveTo(rx + run.w * 0.5 * p, uy - t * 0.9, rx + Math.max(t, run.w * p - t / 2), uy + t * 0.1);
        ctx.stroke();
      } else if (mode === 'box') {
        // Its sides keep clear of the words beside it, its foot of the tails of g and y.
        const g = s * 0.1;
        const gx = Math.min(g, ctx.measureText(' ').width * 0.34);
        const tail = Math.max(set.down + s * 0.07, s * 0.12);
        const [bx, by, bw, bh] = [rx - gx, ry - set.up - g, (run.w + 2 * gx) * p, set.up + g + tail];
        ctx.fillStyle = hl.fill;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = hl.color;
        ctx.lineWidth = Math.max(2, s * 0.022);
        ctx.strokeRect(bx, by, bw, bh);
        const q = Math.max(7, s * 0.085);
        ctx.fillStyle = hl.color;
        for (const [hx, hy] of [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]]) ctx.fillRect(hx - q / 2, hy - q / 2, q, q);
      }
      ctx.restore();
    });
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${set.track * s}px`;
    line.words.forEach((wd, j) => {
      const m = moves ? moves[j] : null;
      if (moves && !m) return;
      if (m) {
        ctx.save();
        ctx.globalAlpha *= m.a ?? 1;
        ctx.translate(lx + wd.x + wd.w / 2 + (m.dx ?? 0), base + (m.dy ?? 0));
        if (m.s && m.s !== 1) { ctx.translate(0, -set.up / 2); ctx.scale(m.s, m.s); ctx.translate(0, set.up / 2); }
        ctx.translate(-wd.w / 2, 0);
      }
      let left = m?.chars ?? Infinity;
      for (const p of wd.parts) {
        if (left <= 0) break;
        const t = left === Infinity ? p.t : [...p.t].slice(0, left).join('');
        left -= p.t.length;
        ctx.fillStyle = p.hl && hl ? ({ pill: hl.on, block: hl.on, marker: hl.on ?? color, underline: hl.color ?? color }[mode] ?? hl.color) : color;
        ctx.fillText(t, m ? p.x : lx + wd.x + p.x, m ? 0 : base);
      }
      if (m) ctx.restore();
    });
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  });
  ctx.restore();
  return y + set.h;
}

/** Sets and paints in one go; returns the y under it. */
export function write(ctx, text, x, y, opts) {
  return paintText(ctx, setText(ctx, text, opts), x, y, opts);
}
