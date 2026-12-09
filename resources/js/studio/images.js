// Pictures for the Social media studio: loading them (CampBuddy's copy, the CDN,
// then the site itself), how a logo wants to sit, artwork in the brand's colours,
// and crops. People are cropped toward the face (top centre); artwork and photos
// of places toward their focal point.

import { hexToRgb, luminance, mix, rgbToHex, rgbToHsl, textOn } from './color.js';
import { box, scaleOf } from './shapes.js';

export function proxied(kit, url) {
  if (!url) return null;
  if (!kit?.imageUrl || url.startsWith('/') || url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `${kit.imageUrl}?u=${encodeURIComponent(url)}`;
}

const images = new Map();

/**
 * CampBuddy × WPSimplified, side by side on one transparent canvas: the brand lockup every card
 * and reel carries (CAMPBUDDY-BRAND-GUIDELINES.md §2, §8). WPSimplified's mark is a little smaller
 * than CampBuddy's, after a thin divider. Falls back to the CampBuddy wordmark alone.
 */
let lockup = null;
export function brandLockup() {
  lockup ??= Promise.all([loadImage('/media/logo-wordmark.png'), loadImage('/media/wpsimplified-logo.png')]).then(([cb, wps]) => {
    if (!cb || !wps) return cb;
    const h = cb.height;
    const wh = Math.round(h * 0.72);
    const ww = Math.round(wps.width * (wh / wps.height));
    const gap = Math.round(h * 0.28);
    const c = document.createElement('canvas');
    c.width = cb.width + gap * 2 + 4 + ww;
    c.height = h;
    const x = c.getContext('2d');
    x.drawImage(cb, 0, 0);
    x.fillStyle = 'rgba(15, 23, 42,0.28)';
    x.fillRect(cb.width + gap, h * 0.18, 4, h * 0.64);
    x.drawImage(wps, cb.width + gap * 2 + 4, (h - wh) / 2, ww, wh);
    return c;
  });
  return lockup;
}

// A picture is drawn only once it has fully loaded and decoded. One that fails is tried again (TRIES
// rounds, a little further apart each time, no new try after IMAGE_BUDGET); one that never answers is
// given up after IMAGE_WAIT (CampBuddy's copy gives up on the WordCamp site after 10 s), so a card is never
// stuck. One that failed every try is left out for FAILED_FOR (the card draws initials or a name), so
// typing in a post doesn't wait on it at every key; the first redraw after that tries again.
const TRIES = 3;
const IMAGE_WAIT = 15000;
const IMAGE_BUDGET = 12000;
const MAX_CONCURRENT_LOADS = 6;
const FAILED_FOR = 60000;
const failed = new Map();

let activeLoads = 0;
const loadWaiters = [];

function withLoadSlot(task) {
  return new Promise((resolve, reject) => {
    const run = () => {
      activeLoads++;
      Promise.resolve().then(task).then(resolve, reject).finally(() => {
        activeLoads--;
        const next = loadWaiters.shift();
        if (next) next();
      });
    };
    if (activeLoads < MAX_CONCURRENT_LOADS) run();
    else loadWaiters.push(run);
  });
}

function urlIsSvg(url) {
  try { return /\.svg(?:[?&#]|$)/i.test(decodeURIComponent(url)); } catch { return /\.svg(?:[?#]|$)/i.test(url); }
}

/** Give an SVG that has only viewBox explicit pixel dimensions so canvas drawContain / trimmed never see 0x0. */
async function hydrateSvgSize(url) {
  if (typeof fetch !== 'function' || typeof Blob === 'undefined' || typeof URL?.createObjectURL !== 'function') return null;
  try {
    const res = await fetch(url, { credentials: 'same-origin' });
    if (!res.ok) return null;
    const text = await res.text();
    if (!/<svg\b/i.test(text)) return null;
    let w = 600;
    let h = 600;
    const vb = text.match(/\bviewBox\s*=\s*["']\s*[-+]?[\d.]+\s+[-+]?[\d.]+\s+([\d.]+)\s+([\d.]+)/i);
    if (vb) {
      const vw = parseFloat(vb[1]);
      const vh = parseFloat(vb[2]);
      if (vw > 0 && vh > 0) {
        const scale = Math.max(1, 600 / Math.max(vw, vh));
        w = Math.round(vw * scale);
        h = Math.round(vh * scale);
      }
    }
    const sized = text.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
      const clean = attrs.replace(/\b(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*')/gi, '').trim();
      return `<svg ${clean} width="${w}" height="${h}">`;
    });
    const blobUrl = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }));
    return await new Promise((resolve) => {
      const sizedImg = new Image();
      sizedImg.onload = () => { URL.revokeObjectURL(blobUrl); resolve((sizedImg.naturalWidth || sizedImg.width) > 0 ? sizedImg : null); };
      sizedImg.onerror = () => { URL.revokeObjectURL(blobUrl); resolve(null); };
      sizedImg.src = blobUrl;
    });
  } catch {
    return null;
  }
}

/** One go at a picture: loaded, decoded and with a size of its own, or null. */
function fetchImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    let timer = 0;
    const done = (ok, override = null) => {
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(ok ? (override ?? img) : null);
    };
    timer = setTimeout(() => { done(false); img.src = ''; }, IMAGE_WAIT);
    img.onload = () => {
      Promise.resolve(img.decode?.()).catch(() => {}).then(async () => {
        const isSvg = urlIsSvg(url);
        if ((img.naturalWidth || img.width) > 0) {
          done(true);
          return;
        }
        if (isSvg) {
          const sized = await hydrateSvgSize(url);
          done(true, sized ?? img);
          return;
        }
        done(false);
      });
    };
    img.onerror = () => done(false);
    img.src = url;
    if (img.complete && (img.naturalWidth > 0 || img.width > 0)) {
      done(true);
    }
  });
}

/** Each address in turn until one works, up to TRIES rounds. */
async function firstImage(urls) {
  return withLoadSlot(async () => {
    const start = Date.now();
    for (let round = 0; round < TRIES; round++) {
      if (round) await new Promise((r) => setTimeout(r, 700 * round));
      for (const [i, url] of urls.entries()) {
        if ((round || i) && Date.now() - start > IMAGE_BUDGET) return null;
        const img = await fetchImage(url);
        if (img) return img;
      }
    }
    return null;
  });
}

function remembered(key, load) {
  if (images.has(key)) return images.get(key);
  if (Date.now() - (failed.get(key) ?? -Infinity) < FAILED_FOR) return Promise.resolve(null);
  const got = load().then((img) => {
    if (!img) {
      images.delete(key);
      failed.set(key, Date.now());
    }
    return img;
  });
  images.set(key, got);
  return got;
}

export function loadImage(url) {
  if (!url) return Promise.resolve(null);
  // A Gravatar asked with d=404 that fails simply has no picture: one try, and that answer is kept.
  if (url.includes('d=404')) {
    if (!images.has(url)) images.set(url, fetchImage(url));
    return images.get(url);
  }
  return remembered(url, () => firstImage([url]));
}

/**
 * A picture from a WordCamp site (a sponsor's logo, a photo, artwork), from wherever it can be had
 * (remoteSources): CampBuddy's own copy, WordPress.com's image CDN, the file on its own site — so a
 * logo is never just its name because one of them failed.
 */
export function loadRemote(kit, url) {
  if (!url) return Promise.resolve(null);
  return remembered(`remote:${url}`, () => firstImage(remoteSources(url, (u) => proxied(kit, u))));
}

/**
 * Where a remote picture can come from, best first: CampBuddy's own copy (`proxy`), the same file on
 * WordPress.com's image CDN, and — for a CDN address (Jetpack serves WordCamp sites' images from
 * i0.wp.com, which sometimes fails) — the file on its own site, then the address itself. A picture on
 * this site is just that.
 */
export function remoteSources(url, proxy = (u) => u) {
  if (!url) return [];
  let here = false;
  try {
    here = typeof location !== 'undefined' && new URL(url, location.href).origin === location.origin;
  } catch {
    here = false;
  }
  if (here) return [url];
  const origin = unphoton(url);
  return [...new Set([proxy(url), photonUrl(url), origin && proxy(origin), origin, url].filter(Boolean))];
}

/** The file behind a WordPress.com image CDN address (i0.wp.com/<site>/<path>?resize=…) on its own site, or null. */
export function unphoton(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/^i\d+\.wp\.com$/.test(u.hostname)) return null;
  // The CDN's own query (size, crop, ssl) means nothing to the site.
  const m = u.pathname.match(/^\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)(\/.+)$/i);
  return m ? `https://${m[1]}${m[2]}` : null;
}

/** The address of a WordCamp / WordPress.com image on WordPress.com's CDN (i0.wp.com), or null (SVGs, other hosts). */
export function photonUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol) || /\.svg$/i.test(u.pathname)) return null;
  if (/^i\d\.wp\.com$/.test(u.hostname)) return u.href;
  if (!/(^|\.)(wordcamp\.org|wordpress\.com|wp\.com)$/.test(u.hostname)) return null;
  return `https://i0.wp.com/${u.hostname}${u.pathname}`;
}

const lightness = new WeakMap();

/**
 * Whether a logo is mostly light (white lettering on a transparent
 * background): such a logo sits on a dark tile, or it would vanish.
 */
export function isLightImage(img) {
  if (!img) return false;
  if (lightness.has(img)) return lightness.get(img);
  let light = false;
  try {
    const c = document.createElement('canvas');
    c.width = 60; c.height = 60;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, 60, 60);
    const d = ctx.getImageData(0, 0, 60, 60).data;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      sum += luminance([d[i], d[i + 1], d[i + 2]]);
      n++;
    }
    light = n > 0 && sum / n > 0.6;
  } catch {
    light = false;
  }
  lightness.set(img, light);
  return light;
}

const looks = new WeakMap();

/**
 * How a logo wants to sit (1 Dec 2026, owner: "logo ka background improve karo"). A logo with a solid
 * background of its own (a JPEG on white, a badge on navy) gets a tile of that very colour, so logo and tile
 * read as one piece instead of a white box on a coloured one; a light logo cut out on nothing (a white
 * wordmark) gets a dark tile; any other cut-out sits on near-white. The image comes back without its empty
 * margins (see-through or its own background colour), so it fills the tile.
 *
 * @return {{ img: HTMLImageElement|HTMLCanvasElement|null, kind: 'solid'|'light'|'clear'|'photo'|'none', fill: ?string }}
 */
export function logoLook(img) {
  if (!img) return { img: null, kind: 'none', fill: null };
  if (looks.has(img)) return looks.get(img);
  let look = { img: trimmed(img), kind: 'clear', fill: null };
  try {
    const S = 64;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, S, S);
    const d = x.getImageData(0, 0, S, S).data;
    const px = (i) => [d[i], d[i + 1], d[i + 2], d[i + 3]];
    const ring = [];
    for (let i = 0; i < S; i++) {
      ring.push(px(i * 4), px(((S - 1) * S + i) * 4), px(i * S * 4), px((i * S + S - 1) * 4));
    }
    const opaque = ring.filter((p) => p[3] > 230);
    if (opaque.length >= ring.length * 0.9) {
      const avg = [0, 1, 2].map((k) => opaque.reduce((sum, p) => sum + p[k], 0) / opaque.length);
      const near = opaque.filter((p) => [0, 1, 2].every((k) => Math.abs(p[k] - avg[k]) < 26));
      if (near.length >= opaque.length * 0.85) {
        const bg = [0, 1, 2].map((k) => Math.round(near.reduce((sum, p) => sum + p[k], 0) / near.length));
        look = { img: trimmedFrom(img, bg), kind: 'solid', fill: rgbToHex(bg) };
      } else {
        look = { img, kind: 'photo', fill: null };
      }
    } else {
      let sum = 0;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        sum += luminance([d[i], d[i + 1], d[i + 2]]);
        n++;
      }
      look = { img: trimmed(img), kind: n > 0 && sum / n > 0.72 ? 'light' : 'clear', fill: null };
    }
  } catch {
    // A picture the canvas may not read: as it is, on near-white.
  }
  looks.set(img, look);
  return look;
}

/** The colour a logo's tile takes (logoLook): its own background, `dark` under a light cut-out, else `light`. */
export function logoGround(look, dark, light) {
  if (look?.kind === 'solid') return look.fill;
  if (look?.kind === 'light') return dark;
  return light;
}

/** The image without the margins that are only its own background colour `bg` (a logo on white with lots of white). */
function trimmedFrom(img, bg) {
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return img;
    const k = Math.min(1, 400 / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let [x0, y0, x1, y1] = [c.width, c.height, -1, -1];
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i + 3] < 200 || [0, 1, 2].every((ch) => Math.abs(d[i + ch] - bg[ch]) < 30)) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return img;
    // A little of the background round it, so nothing touches the tile's edge.
    const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04) + 1;
    const [sx, sy] = [Math.max(0, (x0 - m) / k), Math.max(0, (y0 - m) / k)];
    const [sw, sh] = [Math.min(w - sx, (x1 - x0 + 2 * m + 1) / k), Math.min(h - sy, (y1 - y0 + 2 * m + 1) / k)];
    if (sw * sh >= w * h * 0.85) return img;
    const t = document.createElement('canvas');
    t.width = Math.max(1, Math.round(sw));
    t.height = Math.max(1, Math.round(sh));
    t.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, t.width, t.height);
    t.src = `${img.src}#trimmed-bg`;
    return t;
  } catch {
    return img;
  }
}

const trims = new WeakMap();

/**
 * The image without its see-through margins (a logo or a sprig drawn small on
 * a big empty canvas), so it fills the box it is given. Solid images and ones
 * with little margin come back as they are.
 */
export function trimmed(img) {
  if (!img) return img;
  if (trims.has(img)) return trims.get(img);
  let out = img;
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return img;
    const k = Math.min(1, 400 / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let [x0, y0, x1, y1] = [c.width, c.height, -1, -1];
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] <= 12) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    // Pad by one sample so nothing is clipped by the rounding.
    const [sx, sy] = [Math.max(0, (x0 - 1) / k), Math.max(0, (y0 - 1) / k)];
    const [sw, sh] = [Math.min(w - sx, (x1 - x0 + 3) / k), Math.min(h - sy, (y1 - y0 + 3) / k)];
    if (x1 >= 0 && sw * sh < w * h * 0.85) {
      const t = document.createElement('canvas');
      t.width = Math.max(1, Math.round(sw));
      t.height = Math.max(1, Math.round(sh));
      t.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, t.width, t.height);
      // recolour() and duotone() key their caches by src.
      t.src = `${img.src}#trimmed`;
      out = t;
    }
  } catch {
    out = img;
  }
  trims.set(img, out);
  return out;
}

/** A tile for a logo (logoLook): the logo's own background colour, dark under a light cut-out, else near-white. */
export function logoTile(ctx, img, x, y, w, h, pal, r = 24, pad = 0.1) {
  const look = logoLook(img);
  ctx.fillStyle = logoGround(look, pal.ink, mix(pal.paper, '#ffffff', 0.85));
  box(ctx, x, y, w, h, r);
  ctx.fill();
  const m = Math.min(w, h) * pad + (look.kind === 'solid' ? 0 : Math.min(w, h) * 0.04);
  if (look.img) drawContain(ctx, look.img, x + m, y + m, w - 2 * m, h - 2 * m);
}

export function drawContain(ctx, img, x, y, w, h) {
  const iw = img?.naturalWidth || img?.width || 0;
  const ih = img?.naturalHeight || img?.height || 0;
  if (!iw || !ih) return;
  const ratio = Math.min(w / iw, h / ih);
  const dw = iw * ratio;
  const dh = ih * ratio;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/** Fills the box, cropping the rest round the focus ([0–1, 0–1] of the picture; 0 keeps the left / top). */
export function drawCover(ctx, img, x, y, w, h, focus = [0.5, 0.5]) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const k = Math.max(w / iw, h / ih);
  const [fx, fy] = Array.isArray(focus) ? focus : [0.5, focus];
  const sw = w / k;
  const sh = h / k;
  const sx = Math.min(iw - sw, Math.max(0, iw * fx - sw / 2));
  const sy = Math.min(ih - sh, Math.max(0, ih * fy - sh / 2));
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/** Where a face sits in a portrait: the middle, high up. A tall crop keeps more of the body, so its focus is lower. */
export function faceFocus(img, w, h) {
  const tall = (img.naturalHeight || img.height || 1) / (img.naturalWidth || img.width || 1);
  // A picture no taller than its box is only cropped at the sides.
  return [0.5, tall > h / w ? 0.34 : 0.5];
}

const focusPoints = new WeakMap();

/** A focal point someone picked for a piece of artwork ([x, y], 0–1); null goes back to the measured one. */
export function setFocus(img, point) {
  if (!img) return;
  if (point) focusPoints.set(img, point);
  else focusPoints.delete(img);
}

/**
 * Where the eye goes in a photo: the centre of its detail (edges), pulled toward the middle, so a monument
 * off to one side stays in a narrow crop. A point picked by hand (setFocus) wins.
 */
export function focusOf(img) {
  if (focusPoints.has(img)) return focusPoints.get(img);
  let point = [0.5, 0.5];
  try {
    const S = 48;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, S, S);
    const d = x.getImageData(0, 0, S, S).data;
    const at = (i, j) => { const k = (j * S + i) * 4; return 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]; };
    let [sum, sx, sy] = [0, 0, 0];
    for (let j = 1; j < S - 1; j++) {
      for (let i = 1; i < S - 1; i++) {
        const e = (Math.abs(at(i + 1, j) - at(i - 1, j)) + Math.abs(at(i, j + 1) - at(i, j - 1))) ** 1.6;
        sum += e; sx += e * i; sy += e * j;
      }
    }
    if (sum > 0) point = [0.5 + (sx / sum / S - 0.5) * 1.3, 0.5 + (sy / sum / S - 0.5) * 1.1].map((v) => Math.min(0.85, Math.max(0.15, v)));
  } catch {
    // Not readable: the middle.
  }
  focusPoints.set(img, point);
  return point;
}

export function initials(name) {
  return String(name ?? '?').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '?';
}

const recolours = new Map();
const MAX_RECOLOUR_CACHE = 80;
function rememberRecolour(key, canvas) {
  if (recolours.size >= MAX_RECOLOUR_CACHE) recolours.delete(recolours.keys().next().value);
  recolours.set(key, canvas);
}

/**
 * The site's artwork in one brand colour, keeping only its shape: a
 * transparent image keeps its alpha; an opaque one (a JPEG tile) keeps its
 * lines (dark lines on light, or light on dark). So artwork never brings in
 * a colour of its own.
 */
export function recolour(img, color, res = 1) {
  const max = Math.min(4000, 900 * res);
  const key = `${img.src}|${color}|${max}`;
  if (recolours.has(key)) return recolours.get(key);
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * scale));
  c.height = Math.max(1, Math.round(img.height * scale));
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);
  try {
    const data = ctx.getImageData(0, 0, c.width, c.height);
    const d = data.data;
    let opaque = 0;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 240) opaque++;
      sum += luminance([d[i], d[i + 1], d[i + 2]]);
    }
    const n = d.length / 4;
    const solid = opaque / n > 0.9;
    const lightImage = sum / n > 0.5;
    const [r, g, b] = hexToRgb(color);
    const covers = new Float32Array(n);
    for (let i = 0, k = 0; i < d.length; i += 4, k++) {
      const lum = luminance([d[i], d[i + 1], d[i + 2]]);
      covers[k] = solid ? (lightImage ? 1 - lum : lum) : d[i + 3] / 255;
    }
    // Faint line art (a pale skyline) is stretched to full strength: its strongest strokes become solid.
    const sorted = Float32Array.from(covers).sort();
    const top = Math.max(0.05, sorted[Math.floor(n * 0.98)]);
    const floor = solid ? sorted[Math.floor(n * 0.5)] : 0;
    for (let i = 0, k = 0; i < d.length; i += 4, k++) {
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
      d[i + 3] = Math.round(Math.max(0, Math.min(1, (covers[k] - floor) / Math.max(0.05, top - floor))) * 255);
    }
    ctx.putImageData(data, 0, 0);
  } catch {
    // Not readable (shouldn't happen through the proxy): no artwork rather than a foreign colour.
    return null;
  }
  rememberRecolour(key, c);
  return c;
}

/** A photo in two brand tones (dark to light), so it reads as the brand. */
export function duotone(img, dark, light, res = 1) {
  const max = Math.min(4000, 1400 * res);
  const key = `${img.src}|duo|${dark}|${light}|${max}`;
  if (recolours.has(key)) return recolours.get(key);
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);
  try {
    const data = ctx.getImageData(0, 0, c.width, c.height);
    const d = data.data;
    const a = hexToRgb(dark);
    const b = hexToRgb(light);
    for (let i = 0; i < d.length; i += 4) {
      const t = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      d[i] = a[0] + (b[0] - a[0]) * t; d[i + 1] = a[1] + (b[1] - a[1]) * t; d[i + 2] = a[2] + (b[2] - a[2]) * t;
    }
    ctx.putImageData(data, 0, 0);
  } catch {
    return null;
  }
  rememberRecolour(key, c);
  return c;
}

const artInfos = new WeakMap();

/**
 * What a piece of artwork is: `mono` (one colour, like a white skyline or a
 * black sprig: it is drawn in a brand colour) or in colours of its own (the
 * site's terracotta skyline, a sepia collage: drawn as it is), `opaque` (no
 * transparency) and its `aspect`.
 */
export function artInfo(img) {
  if (artInfos.has(img)) return artInfos.get(img);
  const info = { mono: false, opaque: false, aspect: img.width / img.height, lum: 0.5 };
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, 96, 96);
    const d = ctx.getImageData(0, 0, 96, 96).data;
    let n = 0;
    let solid = 0;
    let sat = 0;
    let lum = 0;
    let lum2 = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 240) solid++;
      if (d[i + 3] < 128) continue;
      const rgb = [d[i], d[i + 1], d[i + 2]];
      const l = luminance(rgb);
      sat += rgbToHsl(rgb)[1];
      lum += l;
      lum2 += l * l;
      n++;
    }
    info.opaque = solid / (d.length / 4) > 0.9;
    if (n) {
      info.lum = lum / n;
      const spread = Math.sqrt(Math.max(0, lum2 / n - (lum / n) ** 2));
      info.mono = !info.opaque && sat / n < 0.15 && spread < 0.12;
    }
  } catch {
    info.mono = true;
  }
  artInfos.set(img, info);
  return info;
}

/** The artwork as it is drawn on `under`: its own colours, or (one-colour art) the brand colour that reads there. */
export function artFor(img, pal, under, res = 1) {
  const info = artInfo(img);
  // Its own colours, unless they'd vanish on this ground (a cream skyline on a cream band).
  if (!info.mono && Math.abs(info.lum - luminance(hexToRgb(under))) >= 0.3) return img;
  return recolour(img, textOn(under, pal.primary, pal.paper) === pal.primary ? pal.primary : pal.paper, res);
}

const tiles = new Map();

/** The site's pattern in one brand colour, tiled at `tile` px, filling a box (sharp at every export size). */
export function fillWithPattern(ctx, img, color, x, y, w, h, tile = 130, opacity = 1) {
  const k = scaleOf(ctx);
  const art = img && recolour(img, color, k);
  if (!art) return false;
  const th = Math.max(1, Math.round(tile * k));
  const tw = Math.max(1, Math.round((art.width / art.height) * th));
  const key = `${img.src}|${color}|${tw}x${th}`;
  let t = tiles.get(key);
  if (!t) {
    t = document.createElement('canvas');
    t.width = tw;
    t.height = th;
    const tc = t.getContext('2d');
    tc.imageSmoothingQuality = 'high';
    tc.drawImage(art, 0, 0, tw, th);
    if (tiles.size >= 32) tiles.delete(tiles.keys().next().value);
    tiles.set(key, t);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha *= opacity;
  ctx.translate(x, y);
  ctx.scale(1 / k, 1 / k);
  ctx.fillStyle = ctx.createPattern(t, 'repeat');
  ctx.fillRect(0, 0, w * k, h * k);
  ctx.restore();
  return true;
}
