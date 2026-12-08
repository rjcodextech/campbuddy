// The things a reel holds up to the camera: a ticket, the venue's map, speech
// bubbles, the app on a phone, a clipboard that gets ticked, a boarding pass.
// Each is measured first, `(ctx, env, scene, w, most) → { w, h, draw(c, x, y, p) }`,
// and drawn at progress `p` (0–1), so the pin drops and the boxes tick themselves.
// Every word on them comes from the event's own data.

import { drawMap, drawPhone } from './blocks.js';
import { alpha, mix, seeded, surface } from './color.js';
import { eventLogo } from './layout.js';
import { bars, box, disc, fillBox, icon, rule, shadowed, strokeBox } from './shapes.js';
import { paintText, setText } from './text.js';

// No word a viewer must read is smaller than this; a label may go down to the second.
export const REEL_MIN = 40;
export const LABEL_MIN = 32;

const at = (p, from, to) => Math.max(0, Math.min(1, (p - from) / (to - from)));
const lift = (c, paint) => shadowed(c, { y: 18, blur: 54, color: 'rgba(10,14,30,0.3)' }, paint);
const small = (ctx, text, w, o = {}) => setText(ctx, text, { w, size: 34, min: LABEL_MIN, lines: 1, weight: 700, track: 0.06, upper: true, hl: false, ...o });

/** A card with round bites at `holes`, so what is behind shows through them. */
function punched(c, x, y, w, h, r, holes, paint) {
  c.save();
  c.beginPath();
  c.rect(x - 120, y - 120, w + 240, h + 240);
  holes.forEach(([hx, hy, hr]) => { c.moveTo(hx + hr, hy); c.arc(hx, hy, hr, 0, Math.PI * 2); });
  c.clip('evenodd');
  lift(c, () => fillBox(c, x, y, w, h, '#ffffff', r));
  paint();
  c.restore();
}

function ticket(ctx, env, scene, w, most) {
  const { pal, kit } = env;
  const s = surface(pal, '#ffffff');
  const stub = surface(pal, pal.primary);
  const sw = 190;
  const iw = w - sw - 88;
  const price = kit.promo?.ticket;
  const admit = small(ctx, price ? 'Tickets from' : 'Your ticket', iw);
  const big = setText(ctx, price || kit.short || kit.event.name, { w: iw, h: 250, size: price ? 190 : 104, min: 60, lines: 2, role: 'head', lh: 1.02, hl: false });
  const name = setText(ctx, price ? kit.short ?? kit.event.name : kit.event.dates ?? '', { w: iw, size: 50, min: REEL_MIN, lines: 2, role: 'head', hl: false });
  const when = setText(ctx, [price ? kit.event.dates : null, kit.promo?.city].filter(Boolean).join(' · '), { w: iw, size: 40, min: REEL_MIN, lines: 2, weight: 600 });
  const h = Math.min(most, Math.max(380, 44 + admit.h + 34 + big.h + 40 + name.h + 24 + when.h + 48));
  const n = 34;
  return {
    w, h,
    draw(c, x, y) {
      const tx = x + w - sw;
      punched(c, x, y, w, h, 28, [[tx, y, n], [tx, y + h, n]], () => {
        fillBox(c, tx, y, sw, h, stub.bg, [0, 28, 28, 0]);
        fillBox(c, x, y, 18, h, pal.secondary, [18, 0, 0, 18]);
      });
      let ty = y + (h - admit.h - big.h - name.h - when.h - 98) / 2;
      ty = paintText(c, admit, x + 56, ty, { color: s.accent }) + 34;
      ty = paintText(c, big, x + 56, ty, { color: s.text }) + 40;
      ty = paintText(c, name, x + 56, ty, { color: s.text }) + 24;
      paintText(c, when, x + 56, ty, { color: s.muted });
      rule(c, tx, y + n * 1.5, tx, y + h - n * 1.5, '#ffffff', 5, [4, 18]);
      c.save();
      c.translate(tx + sw / 2 + 44, y + 54);
      c.rotate(Math.PI / 2);
      bars(c, 0, 0, h - 108, 88, stub.text, seeded(kit.event.seed ?? 7));
      c.restore();
    },
  };
}

function map(ctx, env, scene, w, most) {
  const { kit, s } = env;
  const h = Math.min(most, 560);
  const label = scene.kind === 'when' ? kit.promo?.venue || kit.event.place || '' : '';
  return {
    w, h,
    draw(c, x, y, p) {
      lift(c, () => fillBox(c, x, y, w, h, s.bg, 30));
      drawMap(c, x, y, w, h, { s, seed: kit.event.seed, r: 30, drop: at(p, 0.1, 0.8), label });
      strokeBox(c, x, y, w, h, alpha('#ffffff', s.dark ? 0.16 : 0.9), 6, 30);
    },
  };
}

function bubbles(ctx, env, scene, w, most) {
  const { pal, s } = env;
  const ground = s.dark ? '#ffffff' : pal.primary;
  const b = surface(pal, ground);
  const from = surface(pal, pal.secondary);
  const text = setText(ctx, scene.headline, { w: w - 120, h: most - 320, size: 88, min: REEL_MIN, lines: 7, role: 'head', lh: 1.08, auto: false });
  const line = scene.line ? setText(ctx, scene.line, { w: w * 0.72 - 88, size: 42, min: REEL_MIN, lines: 3, weight: 600, lh: 1.28 }) : null;
  const bh = text.h + 128;
  const rh = line ? line.h + 76 : 0;
  return {
    w, h: bh + 96 + rh + (line ? 10 : 0), says: true,
    draw(c, x, y, p) {
      // What the organizers say, with the megaphone as their picture.
      lift(c, () => {
        fillBox(c, x, y, w, bh, b.bg, [44, 44, 44, 0]);
        c.beginPath(); c.moveTo(x, y + bh - 2); c.lineTo(x, y + bh + 54); c.lineTo(x + 74, y + bh - 2); c.closePath(); c.fill();
      });
      paintText(c, text, x + 60, y + 60, { color: b.text, hl: { mode: 'color', color: b.accent } });
      disc(c, x + 138, y + bh + 40, 46, from.bg);
      icon(c, 'megaphone', x + 138, y + bh + 40, 50, from.text, 2.2);
      const q = at(p, 0.45, 0.8);
      if (!line || !q) return;
      const rw = line.w + 88;
      const [rx, ry] = [x + w - rw, y + bh + 96];
      c.save();
      c.globalAlpha *= q;
      c.translate(0, (1 - q) * 40);
      fillBox(c, rx, ry, rw, rh, from.bg, [34, 34, 0, 34]);
      paintText(c, line, rx + 44, ry + 38, { color: from.text });
      c.restore();
    },
  };
}

function phone(ctx, env, scene, w, most) {
  const pw = Math.min(460, most / 2.06);
  return { w: pw, h: pw * 2.02, draw: (c, x, y, p) => drawPhone(c, x, y, pw, env.kit, env.s, { shown: at(p, 0.15, 0.95) }) };
}

function clipboard(ctx, env, scene, w, most) {
  const { pal } = env;
  const s = surface(pal, '#ffffff');
  const pad = 70;
  const fit = (k) => scene.rows.map((r) => ({
    title: setText(ctx, r.title, { w: w - 2 * pad - 130, size: 54 * k, min: REEL_MIN, lines: 2, weight: 700, lh: 1.16 }),
    meta: r.meta ? setText(ctx, r.meta, { w: w - 2 * pad - 130, size: 40 * k, min: REEL_MIN, lines: 2, weight: 500, lh: 1.24 }) : null,
  }));
  const high = (rows) => rows.reduce((sum, r) => sum + r.title.h + (r.meta ? r.meta.h + 14 : 0) + 56, 0) + 170;
  let rows = fit(1);
  if (high(rows) > most) rows = fit(0.8).map((r) => ({ ...r, meta: high(rows) > most * 1.2 ? null : r.meta }));
  const h = Math.min(most, high(rows));
  return {
    w, h,
    draw(c, x, y, p) {
      lift(c, () => fillBox(c, x, y, w, h, mix(pal.primary, pal.ink, 0.3), 34));
      fillBox(c, x + 26, y + 48, w - 52, h - 74, '#ffffff', 10);
      // The clip.
      fillBox(c, x + w / 2 - 130, y - 14, 260, 84, mix(pal.ink, '#ffffff', 0.62), 20);
      fillBox(c, x + w / 2 - 62, y - 44, 124, 60, mix(pal.ink, '#ffffff', 0.42), 26);
      disc(c, x + w / 2, y - 16, 14, '#ffffff');
      let ry = y + 112;
      rows.forEach((r, i) => {
        const rh = r.title.h + (r.meta ? r.meta.h + 14 : 0);
        const done = at(p, 0.25 + (i / rows.length) * 0.6, 0.4 + (i / rows.length) * 0.6);
        const [bx, by] = [x + pad, ry + rh / 2 - 34];
        strokeBox(c, bx, by, 68, 68, s.text, 5, 14);
        if (done) {
          c.save();
          c.strokeStyle = s.accent;
          c.lineWidth = 11;
          c.lineCap = 'round';
          c.lineJoin = 'round';
          c.setLineDash([110 * done, 200]);
          c.beginPath(); c.moveTo(bx + 14, by + 34); c.lineTo(bx + 30, by + 50); c.lineTo(bx + 74, by - 4); c.stroke();
          c.restore();
        }
        paintText(c, r.title, bx + 112, ry, { color: s.text });
        if (r.meta) paintText(c, r.meta, bx + 112, ry + r.title.h + 14, { color: s.muted });
        ry += rh + 56;
        if (i < rows.length - 1) rule(c, x + pad, ry - 28, x + w - pad, ry - 28, s.line, 2);
      });
    },
  };
}

function pass(ctx, env, scene, w, most) {
  const { pal, kit } = env;
  const s = surface(pal, '#ffffff');
  const head = surface(pal, pal.primary);
  const iw = w - 112;
  const city = kit.promo?.city || String(kit.event.place ?? kit.short ?? '').split(',').at(-1).trim();
  const from = setText(ctx, 'You', { w: iw * 0.34, size: 104, min: 60, lines: 1, role: 'head', upper: true, hl: false });
  const to = setText(ctx, city || 'WordCamp', { w: iw * 0.5, size: 104, min: 44, lines: 1, role: 'head', upper: true, hl: false });
  const venue = setText(ctx, kit.promo?.venue || kit.event.place || '', { w: iw, size: 42, min: REEL_MIN, lines: 3, weight: 700, lh: 1.18 });
  const fields = [['Date', kit.event.dates], kit.promo?.ticket ? ['Tickets from', kit.promo.ticket] : null].filter((f) => f?.[1]).map(([l, v], i, all) => ({ l: small(ctx, l, iw / all.length - 20), v: setText(ctx, v, { w: iw / all.length - 20, size: 44, min: LABEL_MIN, lines: 1, weight: 700 }) }));
  const fh = fields.length ? 34 + 18 + 44 : 0;
  const headH = 100;
  // Short of room, the bar code goes first, then the date (the headline has it).
  const tall = (bar, f) => headH + 42 + Math.max(from.h, to.h) + 44 + (venue.h ? 34 + 16 + venue.h + 38 : 0) + (f ? fh : -4) + 38 + bar;
  const barH = tall(128, true) <= most ? 128 : (tall(64, true) <= most ? 64 : 56);
  const dated = tall(barH, true) <= most;
  const h = tall(barH, dated);
  const gate = small(ctx, 'Venue', iw);
  const title = setText(ctx, 'Boarding pass', { w: iw * 0.52, size: 40, min: LABEL_MIN, lines: 1, weight: 700, track: 0.04, upper: true });
  return {
    w, h,
    draw(c, x, y, p) {
      const tear = y + h - barH;
      punched(c, x, y, w, h, 30, [[x, tear, 28], [x + w, tear, 28]], () => fillBox(c, x, y, w, headH, head.bg, [30, 30, 0, 0]));
      paintText(c, title, x + 56, y + (headH - title.h) / 2, { color: head.text });
      eventLogo(c, env, x + w - 56 - iw * 0.4, y + 16, iw * 0.4, headH - 32, head, { align: 'right' });
      let ty = y + headH + 42;
      paintText(c, from, x + 56, ty, { color: s.text });
      paintText(c, to, x + 56 + iw - to.w, ty, { color: s.accent });
      // The way there: a dotted line, the plane on it.
      const [x1, x2, my] = [x + 56 + from.w + 28, x + 56 + iw - to.w - 28, ty + from.h / 2];
      if (x2 - x1 > 60) {
        rule(c, x1, my, x2, my, s.accent, 5, [2, 16]);
        const px = x1 + 20 + (x2 - x1 - 40) * at(p, 0.1, 0.75);
        c.save();
        c.translate(px, my);
        c.fillStyle = s.accent;
        c.beginPath(); c.moveTo(30, 0); c.lineTo(-22, -24); c.lineTo(-10, 0); c.lineTo(-22, 24); c.closePath(); c.fill();
        c.restore();
      }
      ty += Math.max(from.h, to.h) + 44;
      if (venue.h) {
        paintText(c, gate, x + 56, ty, { color: s.muted });
        ty = paintText(c, venue, x + 56, ty + 34 + 16, { color: s.text }) + 38;
      }
      if (dated) fields.forEach((f, i) => {
        const fx = x + 56 + (iw / fields.length) * i;
        paintText(c, f.l, fx, ty, { color: s.muted });
        paintText(c, f.v, fx, ty + 52, { color: s.text });
      });
      rule(c, x + 44, tear, x + w - 44, tear, s.text, 5, [4, 18]);
      if (barH > 100) bars(c, x + 56, tear + 30, iw, barH - 66, s.text, seeded(kit.event.seed ?? 7));
    },
  };
}

export const PROPS = { ticket, map, bubbles, phone, clipboard, pass };

/** Rings going out from a number, one on every beat. */
export function radar(c, cx, cy, r, color, t, beat) {
  c.save();
  c.strokeStyle = color;
  for (let i = 0; i < 3; i++) {
    const p = ((t / beat / 2 + i / 3) % 1 + 1) % 1;
    c.globalAlpha = (1 - p) * 0.5;
    c.lineWidth = 8 * (1 - p) + 2;
    c.beginPath();
    c.arc(cx, cy, r * (0.55 + p * 0.75), 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

/** "Send this to your WordCamp buddy", on its pill. */
export function sharePill(ctx, text, w, s, align, r = 1) {
  const t = setText(ctx, text, { w: w - 134, size: 40, min: LABEL_MIN, lines: 1, weight: 700, lh: 1.16 });
  const h = t.h + 56;
  const pw = t.w + 134;
  return {
    w: pw, h,
    draw(c, x, y) {
      const px = align === 'center' ? x + (w - pw) / 2 : x;
      c.save();
      box(c, px, y, pw, h, r ? h / 2 : 0);
      c.fillStyle = s.fill;
      c.fill();
      c.restore();
      icon(c, 'send', px + 60, y + h / 2, 44, s.onFill, 2.4);
      paintText(c, t, px + 98, y + (h - t.h) / 2, { color: s.onFill });
    },
  };
}
