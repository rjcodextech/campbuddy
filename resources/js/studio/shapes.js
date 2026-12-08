// The small drawing tools every studio template shares: paths, shadows that
// keep their size at any export scale, icons, QR codes and the event's links.

import QRCode from 'qrcode-generator';

// A Lucide icon, `size` px, centred on (cx, cy): icon(ctx, name, cx, cy, size, color, weight).
export { strokeIcon as icon } from '../social-icons.js';

/** How many real pixels one card unit is (1 on screen, 2 for HD, 6 for print). */
export function scaleOf(ctx) {
  return Math.abs(ctx.getTransform?.()?.a ?? 1) || 1;
}

/** A rounded box as the current path; `r` one radius or [top-left, top-right, bottom-right, bottom-left]. */
export function box(ctx, x, y, w, h, r = 0) {
  const most = Math.max(0, Math.min(w, h) / 2);
  const [a, b, c, d] = (Array.isArray(r) ? r : [r, r, r, r]).map((v) => Math.max(0, Math.min(v, most)));
  ctx.beginPath();
  ctx.moveTo(x + a, y);
  ctx.lineTo(x + w - b, y);
  ctx.arcTo(x + w, y, x + w, y + h, b);
  ctx.lineTo(x + w, y + h - c);
  ctx.arcTo(x + w, y + h, x, y + h, c);
  ctx.lineTo(x + d, y + h);
  ctx.arcTo(x, y + h, x, y, d);
  ctx.lineTo(x, y + a);
  ctx.arcTo(x, y, x + w, y, a);
  ctx.closePath();
}

export function fillBox(ctx, x, y, w, h, color, r = 0) {
  ctx.fillStyle = color;
  if (!r) {
    ctx.fillRect(x, y, w, h);
    return;
  }
  box(ctx, x, y, w, h, r);
  ctx.fill();
}

export function strokeBox(ctx, x, y, w, h, color, width = 2, r = 0) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  box(ctx, x, y, w, h, r);
  ctx.stroke();
}

export function rule(ctx, x1, y1, x2, y2, color, width = 2, dash = null) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fill();
}

/** Draws `paint` with a soft shadow of the same size at every export scale (canvas shadows ignore the transform). */
export function shadowed(ctx, { y = 8, blur = 24, color = 'rgba(15,23,42,0.16)' }, paint) {
  const k = scaleOf(ctx);
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * k;
  ctx.shadowOffsetY = y * k;
  paint();
  ctx.restore();
}

/** A run of vertical bars, the look of a barcode (decoration: it holds no data). */
export function bars(ctx, x, y, w, h, color, rnd) {
  ctx.fillStyle = color;
  let at = 0;
  while (at < w - 2) {
    const bw = [2, 2, 3, 4, 6][Math.floor(rnd() * 5)] * (h > 60 ? 1.2 : 0.9);
    if (at + bw > w) break;
    ctx.fillRect(x + at, y, bw, h);
    at += bw + [2, 3, 4, 6][Math.floor(rnd() * 4)];
  }
}

const qrTiles = new Map();

/**
 * A QR code, dark on light as scanners need. Every module is a whole number of real pixels (a fractional one
 * blurs into its neighbours and a camera can't read it off a screen), with a quiet zone of two modules or more.
 */
export function drawQr(ctx, url, x, y, size, dark = '#111827', light = '#ffffff') {
  const px = Math.max(32, Math.round(size * Math.max(1, Math.min(6, scaleOf(ctx)))));
  const key = `${url}|${px}|${dark}|${light}`;
  let tile = qrTiles.get(key);
  if (!tile) {
    const qr = QRCode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    const cell = Math.max(1, Math.floor(px / (n + 4)));
    const o = Math.floor((px - n * cell) / 2);
    tile = document.createElement('canvas');
    tile.width = px;
    tile.height = px;
    const t = tile.getContext('2d');
    t.fillStyle = light;
    box(t, 0, 0, px, px, px * 0.06);
    t.fill();
    t.fillStyle = dark;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) t.fillRect(o + c * cell, o + r * cell, cell, cell);
    if (qrTiles.size >= 24) qrTiles.delete(qrTiles.keys().next().value);
    qrTiles.set(key, tile);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tile, x, y, size, size);
  ctx.restore();
}

/**
 * What a card's QR opens: the short link (/q/{event id}/{post or role}, ShortLinkController, which carries
 * the same utm_ tags on to the event), else the full tagged link.
 */
export function cardQr(kit, content) {
  return kit?.event?.qrShort ? `${kit.event.qrShort}/${encodeURIComponent(content)}` : qrLink(kit.event.qr, content);
}

/** The card's QR link: the event in CampBuddy, tagged with this post or role. */
export function qrLink(base, content) {
  const url = new URL(base ?? '/', 'https://campbuddy.club');
  url.searchParams.set('utm_content', content);
  return url.toString();
}

/** CampBuddy's little wave. */
export function waveMark(ctx, x, y, w, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, w / 9);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const px = x + (w * i) / 24;
    const py = y + Math.sin((i / 24) * Math.PI * 2) * (w / 7);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}
