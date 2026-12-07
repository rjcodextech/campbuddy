// Admin / manager → Event → Social media (partials/social-media.blade.php).
// CampBuddy's own posts about an event (CampBuddy talking to the people going
// to it), drawn on canvases from App\Support\SocialKit::data().
//
// Rules the drawing keeps:
//   - only the event's brand colours (main, accent, text, light) and mixes of
//     them — no other colour, not even pure white: light text is the "light"
//     colour, the QR is "text" on "light";
//   - every card carries the event's logo, CampBuddy's mark and a QR to the
//     event in CampBuddy, tagged with the event and the post or role
//     (utm_content);
//   - every event looks different: its slug seeds the shapes, their corner
//     and the starting style;
//   - nothing overlaps: content that doesn't fit is split over several cards
//     (1/3, 2/3…), shapes stay out of the text column;
//   - print ready: a 6× export (6480 px wide) stamped 600 DPI, with every
//     word and code at least 80 px (at 1080) inside the edge;
//   - the social design guideline (campbuddy-docs spec/25): the headline
//     anchored under the header, the site's art never under words, no word
//     under 24 px, "Swipe" on the first card of a carousel.

import QRCode from 'qrcode-generator';
import { zipStore } from './zip-store.js';
import { withPngDpi } from './attendee/png-dpi.js';
import { FONT_DISPLAY, FONT_TEXT, loadBrandFonts } from './brand.js';
import { asCaptions, captionBox, captionsText, makeCaptions, names, networkLabel, xLength } from './social-captions.js';
import { drawBlueprintPerson, drawBlueprintPost, planBlueprint } from './social-blueprint.js';

// Instagram portrait, square (Instagram, LinkedIn), story / reel cover, X (16:9) and LinkedIn / blog link (1.91:1).
const SIZES = { '1080x1350': [1080, 1350], '1080x1080': [1080, 1080], '1080x1920': [1080, 1920], '1600x900': [1600, 900], '1200x627': [1200, 627] };
// The wide sizes are drawn wide (23 Oct 2026; they were the square card shrunk to 75% on a blurred copy
// of itself, its text ~18 px): the design fills the left part and a panel down the right edge carries what
// the foot block carries on the other sizes (why scan, the QR, the lockup, the event). SIDE = that panel.
const SIDE = { '1600x900': 520, '1200x627': 400 };
// Print: six times the pixels (6480 px wide), stamped 600 DPI — 10.8 inches wide, sharp enough for a standee.
// HD: twice the platform size (sharp on any phone, still under the networks' upload limits); print: six times, 600 DPI.
const QUALITY = { social: { scale: 2, dpi: 300 }, print: { scale: 6, dpi: 600 } };
// The scale being drawn at: artwork is prepared at this many times its card size, so print stays sharp.
let RES = 1;
const DEFAULT_FONT = FONT_TEXT;
// Text and headline fonts: CampBuddy's (Poppins, Baloo 2 headlines), or the WordCamp site's own (useSiteFonts()).
let FONT = DEFAULT_FONT;
let HEAD = null;

// The WordCamp site's artwork (setSiteArt()): every ticked piece, by kind…
const SITE_ART = { pattern: [], illustration: [], photo: [] };
// …and the pieces the card being drawn uses (useArt()): each post and each
// person takes the next one in turn, so every piece of the site's artwork is used.
const ART = { pattern: null, illustration: null, photo: null };

/** Sets the artwork for card number `index` (a post's place on the page, a person's in the list); -1 = none. */
export function useArt(index = 0) {
  for (const kind of ['pattern', 'illustration', 'photo']) {
    const list = SITE_ART[kind];
    ART[kind] = index !== -1 && list.length ? list[Math.abs(index) % list.length] : null;
  }
}

// The Daylight effects a card draws (the Social media page's per-card switches): dot grid, glows, waves.
// Carried on the card's grid (g.effects), not in a global, so cards drawn at the same time can't mix them.
const EFFECTS_ON = { dots: true, glow: true, waves: true };
const PEOPLE_DESIGNS = ['blueprint', 'daylight', 'classic', 'polaroid', 'badge', 'split', 'minimal', 'spotlight', 'arch'];
const MOTIFS = ['rings', 'dots', 'stripes', 'triangles', 'waves', 'arcs', 'blocks', 'plus'];
const TEXTURES = ['circle', 'diamond', 'arc', 'bars'];
// The side margin for any word, QR or logo (the templates keep 80–100 px).
const SAFE = 80;

// ---- Colours --------------------------------------------------------------

function hexToRgb(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]) {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [la, lb] = [luminance(hexToRgb(a)), luminance(hexToRgb(b))].sort((x, y) => y - x);
  return (la + 0.05) / (lb + 0.05);
}

/** The light or the dark brand colour, whichever reads better on `background`. */
export function textOn(background, dark = '#0f172a', light = '#ffffff') {
  return contrast(background, dark) >= contrast(background, light) ? dark : light;
}

/** `hex` mixed toward `toward` by `amount` (0–1) — still the brand's colours. */
export function mix(hex, toward, amount) {
  const a = hexToRgb(hex);
  const b = hexToRgb(toward);
  return rgbToHex(a.map((v, i) => v + (b[i] - v) * amount));
}

function alpha(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * A full palette from the logo's pixels: main (its strongest real colour,
 * dark enough for light text), accent (the next distinct hue, or a lighter
 * tone of the main one), text (the logo's darkest colour, or the main one
 * taken near black) and light (the main one taken near white).
 * Null when the logo has no real colour.
 */
export function paletteFromPixels(data) {
  const buckets = new Map();
  let darkest = null;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const rgb = [data[i], data[i + 1], data[i + 2]];
    const [h, s, l] = rgbToHsl(rgb);
    if (l < 0.22 && s > 0.15 && (!darkest || l < darkest.l)) darkest = { rgb, l };
    if (s < 0.3 || l < 0.12 || l > 0.9) continue;
    const key = Math.round(h / 30) % 12;
    const b = buckets.get(key) ?? { w: 0, r: 0, g: 0, bl: 0 };
    b.w += s;
    b.r += rgb[0] * s; b.g += rgb[1] * s; b.bl += rgb[2] * s;
    buckets.set(key, b);
  }
  const ranked = [...buckets.entries()].sort((a, b) => b[1].w - a[1].w);
  if (ranked.length === 0) return null;
  const avg = (b) => [b.r / b.w, b.g / b.w, b.bl / b.w];

  let main = avg(ranked[0][1]);
  for (let i = 0; i < 6 && luminance(main) > 0.2; i++) main = main.map((v) => v * 0.82);
  const primary = rgbToHex(main);
  const second = ranked.find(([key]) => Math.min(Math.abs(key - ranked[0][0]), 12 - Math.abs(key - ranked[0][0])) >= 2);
  const secondary = second ? rgbToHex(avg(second[1])) : mix(primary, '#ffffff', 0.45);
  const ink = darkest ? rgbToHex(darkest.rgb) : mix(primary, '#000000', 0.78);

  return readable({ primary, secondary, ink: luminance(hexToRgb(ink)) < 0.05 ? ink : mix(primary, '#000000', 0.8), paper: mix(primary, '#ffffff', 0.94) });
}

/** WCAG contrast ratio between two colours (1–21). */
export function contrastRatio(a, b) {
  return contrast(a, b);
}

/**
 * Keeps a palette readable: the text colour on the light one at least 7:1,
 * the light colour on the main one at least 4.5:1 — by taking the text
 * colour darker or the main colour deeper, never by adding a colour.
 */
export function readable(palette) {
  const p = { ...palette };
  for (let i = 0; i < 12 && contrast(p.ink, p.paper) < 7; i++) p.ink = mix(p.ink, '#000000', 0.2);
  for (let i = 0; i < 12 && contrast(p.paper, p.primary) < 4.5; i++) p.primary = mix(p.primary, p.ink, 0.12);
  // Labels sit on the accent colour in the text or the light colour, whichever reads better.
  const label = () => Math.max(contrast(p.ink, p.secondary), contrast(p.paper, p.secondary));
  const towards = luminance(hexToRgb(p.secondary)) > 0.18 ? p.paper : p.ink;
  for (let i = 0; i < 12 && label() < 4.5; i++) p.secondary = mix(p.secondary, towards, 0.12);
  return p;
}

/**
 * A palette from the WordCamp site's own colours: main = its strongest
 * colour dark enough for light text, accent = the next distinct hue, text =
 * its darkest colour, light = its lightest tinted colour. Null when the site
 * has fewer than two real colours.
 */
export function paletteFromSite(colors) {
  const list = (colors ?? []).map((c) => {
    const rgb = hexToRgb(c.hex);
    const [h, s, l] = rgbToHsl(rgb);
    return { hex: c.hex.toLowerCase(), h, s, l, lum: luminance(rgb) };
  });
  const chroma = list.filter((c) => c.s >= 0.35 && c.l >= 0.15 && c.l <= 0.75);
  if (chroma.length < 2 && list.length < 3) return null;
  if (chroma.length === 0) return null;

  const primaryPick = [...chroma].filter((c) => c.lum <= 0.25).sort((a, b) => b.s - a.s)[0] ?? [...chroma].sort((a, b) => b.s - a.s)[0];
  let primary = primaryPick.hex;
  for (let i = 0; i < 6 && luminance(hexToRgb(primary)) > 0.2; i++) primary = mix(primary, '#000000', 0.15);
  const hueGap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  const second = chroma.filter((c) => c.hex !== primaryPick.hex && hueGap(c.h, primaryPick.h) >= 35).sort((a, b) => b.s - a.s)[0];
  const darks = list.filter((c) => c.lum < 0.06).sort((a, b) => (b.s > 0.1) - (a.s > 0.1) || a.lum - b.lum);
  const lights = list.filter((c) => c.lum > 0.8).sort((a, b) => (b.s > 0.05) - (a.s > 0.05) || b.lum - a.lum);

  const palette = readable({
    primary,
    secondary: second ? second.hex : mix(primary, '#ffffff', 0.45),
    ink: darks[0]?.hex ?? mix(primary, '#000000', 0.8),
    paper: lights[0]?.hex ?? mix(primary, '#ffffff', 0.94),
  });
  // Every other real colour of the site, for decoration (most saturated first).
  const used = new Set([primaryPick.hex, second?.hex, palette.primary, palette.secondary]);
  palette.extras = [...chroma].filter((c) => !used.has(c.hex)).sort((a, b) => b.s - a.s).slice(0, 4).map((c) => c.hex);
  return palette;
}

/** The colours a card may use: the four brand colours, the site's other colours, and tones between them. */
function paletteOf(colors) {
  const { primary, secondary, ink, paper } = colors;
  const extras = (colors.extras ?? []).filter(Boolean);
  return {
    primary, secondary, ink, paper,
    // The site's other colours (saffron, indigo…), for shapes and role tones; the brand's when there are none.
    extras: extras.length ? extras : [secondary, mix(primary, secondary, 0.5)],
    deep: mix(primary, ink, 0.4),
    soft: mix(primary, paper, 0.86),
    accentSoft: mix(secondary, paper, 0.7),
    onPrimary: textOn(primary, ink, paper),
    onSecondary: textOn(secondary, ink, paper),
  };
}

// ---- Every event, its own look ---------------------------------------------

/** A small, seeded random: the same event always draws the same shapes. */
export function seeded(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What differs between events: the shapes, their corner, the starting style. */
export function eventLook(seed) {
  const r = seeded(seed);
  const pick = (list) => list[Math.floor(r() * list.length)];
  return {
    motif: pick(MOTIFS),
    texture: pick(TEXTURES),
    corner: r() < 0.5 ? 'right' : 'left',
    tilt: r() < 0.5 ? -1 : 1,
    // Blueprint first for every event (WPSimplified Studio's CampBuddy look, 1 Dec 2026); the others stay a click away.
    style: 'blueprint',
    design: 'blueprint',
    pick: { style: pick(POST_DESIGNS), design: pick(PEOPLE_DESIGNS) },
    rnd: r,
  };
}

// ---- Drawing helpers ------------------------------------------------------

const images = new Map();

/**
 * CampBuddy × WPSimplified, side by side on one transparent canvas: the brand lockup every card
 * and reel carries (CAMPBUDDY-BRAND-GUIDELINES.md §2, §8). WPSimplified's mark is a little smaller
 * than CampBuddy's, after a thin divider. Falls back to the CampBuddy wordmark alone.
 */
let lockup = null;
function brandLockup() {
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
const FAILED_FOR = 60000;
const failed = new Map();

/** One go at a picture: loaded, decoded and with a size of its own, or null. */
function fetchImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    let timer = 0;
    const done = (ok) => {
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(ok ? img : null);
    };
    timer = setTimeout(() => { done(false); img.src = ''; }, IMAGE_WAIT);
    img.onload = () => {
      Promise.resolve(img.decode?.()).catch(() => {}).then(() => {
        let isSvg = false;
        try { isSvg = /\.svg(?:[?&#]|$)/i.test(decodeURIComponent(url)); } catch { isSvg = /\.svg(?:[?#]|$)/i.test(url); }
        done(img.naturalWidth > 0 || img.width > 0 || isSvg);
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

function loadImage(url) {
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
function loadRemote(kit, url) {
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
function logoTile(ctx, img, x, y, w, h, pal, r = 24) {
  const look = logoLook(img);
  ctx.fillStyle = logoGround(look, pal.ink, mix(pal.paper, '#ffffff', 0.85));
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  if (look.img) drawContain(ctx, look.img, x + w * 0.08, y + h * 0.12, w * 0.84, h * 0.76);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Word-wrapped lines at the largest size (down to `min`) where every line fits. */
function fitText(ctx, text, maxWidth, size, min, maxLines, weight = 800, family = FONT) {
  // A start under the minimum (a size scaled down to fit a short card) begins at the minimum instead.
  for (let s = Math.max(size, min); s >= min; s -= 2) {
    ctx.font = `${weight} ${s}px ${family}`;
    const lines = wrap(ctx, text, maxWidth);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) return { lines, size: s };
  }
  // Still too long: smaller still, then as many lines as it needs — words are never cut with "…".
  const floor = Math.max(14, Math.round(min * 0.6));
  for (let s = min - 2; s >= floor; s -= 2) {
    ctx.font = `${weight} ${s}px ${family}`;
    const lines = wrap(ctx, text, maxWidth);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) return { lines, size: s };
  }
  if (maxLines === 1) {
    // One line asked for (a name, a label): drawn as one line, so it keeps shrinking — never half a name.
    let s = floor;
    ctx.font = `${weight} ${s}px ${family}`;
    while (s > 8 && ctx.measureText(text).width > maxWidth) ctx.font = `${weight} ${--s}px ${family}`;
    return { lines: [String(text)], size: s };
  }
  ctx.font = `${weight} ${floor}px ${family}`;
  return { lines: wrap(ctx, text, maxWidth), size: floor };
}

/** A line that is too wide gets a smaller font (on `ctx`) until it fits: never cut with "…". */
function ellipsize(ctx, text, maxWidth) {
  let size = Number(ctx.font.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? 0);
  while (size > 12 && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = ctx.font.replace(/\d+(?:\.\d+)?px/, `${size}px`);
  }
  return text;
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text ?? '').split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width <= maxWidth || !line) line = next;
      else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function drawContain(ctx, img, x, y, w, h) {
  const ratio = Math.min(w / img.width, h / img.height);
  const dw = img.width * ratio;
  const dh = img.height * ratio;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/** Fills the box, cropping the rest; `focusY` 0 keeps the top, 0.5 the middle (faces sit high in a photo). */
function drawCover(ctx, img, x, y, w, h, focusY = 0.5) {
  const ratio = Math.max(w / img.width, h / img.height);
  const dw = img.width * ratio;
  const dh = img.height * ratio;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * focusY, dw, dh);
}

function circlePhoto(ctx, img, cx, cy, r, ring, ringColor, fill, ink, name) {
  if (ring) {
    ctx.fillStyle = ringColor;
    ctx.beginPath(); ctx.arc(cx, cy, r + ring, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  if (img) drawCover(ctx, img, cx - r, cy - r, 2 * r, 2 * r);
  else {
    ctx.fillStyle = fill;
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    ctx.fillStyle = ink;
    ctx.font = `800 ${Math.round(r * 0.8)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(initials(name), cx, cy + r * 0.3);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function initials(name) {
  return String(name ?? '?').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '?';
}

/**
 * A QR in the brand's text colour on its light colour (dark on light, as scanners need). Every module is
 * a whole number of pixels at the scale being drawn (a fractional module blurs into its neighbours and a
 * phone camera can't read it off a screen), centred in `size` with a quiet zone of at least two modules.
 */
const qrCache = new Map();

function drawQr(ctx, url, x, y, size, dark, light) {
  const scale = Math.max(1, Math.min(3, Math.abs(ctx.getTransform?.().a ?? RES) || RES));
  const pxSize = Math.max(32, Math.round(size * scale));
  const key = `${url}|${pxSize}|${dark}|${light}`;
  let tile = qrCache.get(key);
  if (!tile) {
    const qr = QRCode(0, 'M');
    qr.addData(url);
    qr.make();
    const count = qr.getModuleCount();
    const cell = Math.max(1, Math.floor(pxSize / (count + 4)));
    const ox = Math.floor((pxSize - count * cell) / 2);
    const oy = Math.floor((pxSize - count * cell) / 2);
    tile = document.createElement('canvas');
    tile.width = pxSize;
    tile.height = pxSize;
    const tctx = tile.getContext('2d');
    tctx.fillStyle = light;
    roundRect(tctx, 0, 0, pxSize, pxSize, pxSize * 0.08);
    tctx.fill();
    tctx.fillStyle = dark;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) tctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
      }
    }
    if (qrCache.size >= 48) qrCache.delete(qrCache.keys().next().value);
    qrCache.set(key, tile);
  }
  ctx.drawImage(tile, x, y, size, size);
}

/**
 * What a card's QR opens: the short link (/q/{event id}/{post or role}, ShortLinkController — it carries
 * the same utm_ tags on to the event), else the full tagged link.
 */
export function cardQr(kit, content) {
  return kit?.event?.qrShort ? `${kit.event.qrShort}/${encodeURIComponent(content)}` : qrLink(kit.event.qr, content);
}

/** The card's QR link: the event in CampBuddy, tagged with this post or role. */
export function qrLink(base, content) {
  const url = new URL(base, 'https://campbuddy.club');
  url.searchParams.set('utm_content', content);
  return url.toString();
}

// The event's mark, small and tilted, repeated very faintly across a background.
function watermark(ctx, mark, W, H, opacity = 0.06, step = 220) {
  if (!mark) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  for (let row = 0, y = -40; y < H + step; row++, y += step) {
    for (let x = row % 2 ? step / 2 - 40 : -40; x < W + step; x += step) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.26);
      drawContain(ctx, mark, -42, -42, 84, 84);
      ctx.restore();
    }
  }
  ctx.restore();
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
export function recolour(img, color) {
  const max = Math.min(4000, 900 * RES);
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
export function duotone(img, dark, light, maxSide = 1400) {
  const max = Math.min(4000, maxSide * RES);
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
function artFor(img, pal, under) {
  const info = artInfo(img);
  // Its own colours, unless they'd vanish on this ground (a cream skyline on a cream band).
  if (!info.mono && Math.abs(info.lum - luminance(hexToRgb(under))) >= 0.3) return img;
  return recolour(img, textOn(under, pal.primary, pal.paper) === pal.primary ? pal.primary : pal.paper);
}

/**
 * The site's pattern as a crisp strip (a border, a divider): in its own
 * colours on light ground, or one-colour art in the brand colour that reads.
 */
const patternTileCache = new Map();
function cachedTile(art, tw, th, hq = false) {
  const key = `${art.src ?? ''}|${art.width}x${art.height}|${tw}x${th}|${hq ? 1 : 0}`;
  let t = patternTileCache.get(key);
  if (!t) {
    t = document.createElement('canvas');
    t.width = tw;
    t.height = th;
    const tc = t.getContext('2d');
    if (hq) tc.imageSmoothingQuality = 'high';
    tc.drawImage(art, 0, 0, tw, th);
    if (patternTileCache.size >= 48) patternTileCache.delete(patternTileCache.keys().next().value);
    patternTileCache.set(key, t);
  }
  return t;
}

function patternStrip(ctx, img, pal, under, x, y, w, h) {
  const art = artFor(img, pal, under);
  if (!art) return;
  const scale = ctx.getTransform().a || 1;
  const k = (h * scale) / art.height;
  const t = cachedTile(art, Math.max(1, Math.round(art.width * k)), Math.max(1, Math.round(h * scale)), true);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x, y);
  ctx.scale(1 / scale, 1 / scale);
  ctx.fillStyle = ctx.createPattern(t, 'repeat-x');
  ctx.fillRect(0, 0, w * scale, h * scale);
  ctx.restore();
}

/** The site's pattern, recoloured and tiled at `tile` px tall, filling a box. */
function fillWithPattern(ctx, img, color, x, y, w, h, tile = 130, opacity = 1) {
  const art = recolour(img, color);
  if (!art) return false;
  const k = tile / art.height;
  const t = cachedTile(art, Math.max(1, Math.round(art.width * k)), Math.max(1, Math.round(tile)), false);
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x, y);
  ctx.fillStyle = ctx.createPattern(t, 'repeat');
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  return true;
}

/**
 * The event's motif, inside its own box (top corner, beside the logo, never
 * behind words): rings, dots, stripes, triangles, waves, arcs, blocks or
 * plus signs, in the accent and light colours.
 */
function drawMotif(ctx, kind, x, y, w, h, c1, c2, rnd) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.lineWidth = 6;
  const cx = x + w * 0.62;
  const cy = y + h * 0.5;
  switch (kind) {
    case 'rings':
      for (let i = 0; i < 5; i++) { ctx.strokeStyle = i % 2 ? c2 : c1; ctx.beginPath(); ctx.arc(cx, cy, 30 + i * 26, 0, Math.PI * 2); ctx.stroke(); }
      break;
    case 'dots':
      for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { ctx.fillStyle = (i + j) % 3 ? c1 : c2; ctx.beginPath(); ctx.arc(x + 30 + i * 34, y + 24 + j * 30, 6, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'stripes':
      for (let i = -h; i < w; i += 30) { ctx.strokeStyle = (i / 30) % 2 ? c1 : c2; ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + h, y); ctx.stroke(); }
      break;
    case 'triangles':
      for (let i = 0; i < 6; i++) {
        const tx = x + 20 + (i % 3) * (w / 3);
        const ty = y + 20 + Math.floor(i / 3) * (h / 2);
        const s = 40 + rnd() * 30;
        ctx.fillStyle = i % 2 ? c1 : c2;
        ctx.beginPath(); ctx.moveTo(tx, ty + s); ctx.lineTo(tx + s / 2, ty); ctx.lineTo(tx + s, ty + s); ctx.closePath(); ctx.fill();
      }
      break;
    case 'waves':
      for (let k = 0; k < 4; k++) {
        ctx.strokeStyle = k % 2 ? c1 : c2;
        ctx.beginPath();
        for (let i = 0; i <= w; i += 6) { const yy = y + 30 + k * 34 + Math.sin(i / 26) * 12; if (i === 0) ctx.moveTo(x + i, yy); else ctx.lineTo(x + i, yy); }
        ctx.stroke();
      }
      break;
    case 'arcs':
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = i % 2 ? c2 : c1; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(x + w, y + h, 50 + i * 40, Math.PI, Math.PI * 1.5); ctx.stroke(); }
      break;
    case 'blocks':
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if ((i + j) % 2) continue; ctx.fillStyle = (i + j) % 4 ? c1 : c2; roundRect(ctx, x + 20 + i * 54, y + 16 + j * 54, 44, 44, 8); ctx.fill(); }
      break;
    default: // plus
      ctx.lineWidth = 8;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
        if ((i + j) % 2) continue;
        const px = x + 30 + i * 46;
        const py = y + 30 + j * 46;
        ctx.strokeStyle = (i + j) % 4 ? c1 : c2;
        ctx.beginPath(); ctx.moveTo(px - 12, py); ctx.lineTo(px + 12, py); ctx.moveTo(px, py - 12); ctx.lineTo(px, py + 12); ctx.stroke();
      }
  }
  ctx.restore();
}

/** One big, faint shape across the background (behind everything, ≤ 10 % strength). */
function drawTexture(ctx, kind, W, H, color, corner) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const left = corner === 'left';
  const x = left ? W * 0.05 : W * 0.95;
  switch (kind) {
    case 'diamond':
      ctx.translate(x, H * 0.62); ctx.rotate(Math.PI / 4); ctx.fillRect(-W * 0.32, -W * 0.32, W * 0.64, W * 0.64);
      break;
    case 'arc':
      ctx.lineWidth = 70; ctx.beginPath(); ctx.arc(x, H * 0.7, W * 0.42, 0, Math.PI * 2); ctx.stroke();
      break;
    case 'bars':
      for (let i = 0; i < 5; i++) ctx.fillRect(left ? -40 + i * 46 : W - 220 + i * 46, H * 0.35, 22, H * 0.4);
      break;
    default:
      ctx.beginPath(); ctx.arc(x, H * 0.66, W * 0.38, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function pill(ctx, text, x, y, { bg, fg, size = 30, pad = 26, height = 60, align = 'left' }) {
  ctx.font = `800 ${size}px ${FONT}`;
  const w = ctx.measureText(text).width + pad * 2;
  const left = align === 'center' ? x - w / 2 : (align === 'right' ? x - w : x);
  ctx.fillStyle = bg;
  roundRect(ctx, left, y, w, height, height / 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'left';
  ctx.fillText(text, left + pad, y + height / 2 + size * 0.36);
  return w;
}

// ---- What a post shows ----------------------------------------------------

/** That day's talks (or all its sessions if there are few talks). */
export function sessionsOfDay(sessions, day) {
  const ofDay = (sessions ?? []).filter((s) => s.day === day);
  const talks = ofDay.filter((s) => s.speakers?.length);
  return talks.length >= 3 ? talks : ofDay;
}

/** A day's captions (social-captions.js): its talks one per line, as many as each network has room for. */
export function todayCaptions(kit, day, list, media = 'card') {
  const label = kit.schedule.days.find((d) => d.key === day)?.label ?? '';
  return makeCaptions({
    hook: `${label} at ${kit.event.name}:`,
    lines: list.map((s) => `${s.time}  ${s.title}${s.speakers?.length ? ` (${names(s.speakers)})` : ''}`),
    // The venue and the ticket under the day's talks (SocialKit::captionFacts), when the event has them.
    facts: [kit.captionFacts?.where, kit.captionFacts?.tickets].filter(Boolean),
    topics: ['#WordPressCommunity'],
    body: 'Save your picks and get a reminder before each talk, even offline.',
    cta: 'Plan your day in CampBuddy',
    link: cardQr(kit, 'today'),
    media,
  }, kit.event.hashtags);
}

/** The LinkedIn one: what takes a single caption. */
export const todayCaption = (kit, day, list) => todayCaptions(kit, day, list).linkedin;

/** A session's captions; on X the fullest first line that fits (with its speakers, time and track, or less). */
export function spotlightCaptions(kit, s, media = 'card') {
  if (!s) return asCaptions('');
  const who = s.speakers?.length ? ` with ${names(s.speakers)}` : '';
  const where = s.track ? ` in ${s.track}` : '';
  const hook = `Up next at ${kit.event.name}: "${s.title}"${who}, ${s.time}${where}.`;
  return makeCaptions({
    hook,
    xhook: [hook, `"${s.title}"${who}, ${s.time}.`, `Up next: "${s.title}"`],
    facts: [kit.captionFacts?.where, kit.captionFacts?.tickets].filter(Boolean),
    topics: ['#WordPressCommunity'],
    cta: 'Save it in CampBuddy and get a reminder before it starts',
    link: cardQr(kit, 'spotlight'),
    media,
  }, kit.event.hashtags);
}

export const spotlightCaption = (kit, s) => (s ? spotlightCaptions(kit, s).linkedin : '');

const FEATURES = ['The full schedule, with reminders', 'People who share your interests', 'Your Contributor Day team', 'Deals and free tools for you'];

/**
 * Days until the event's first day, counted now at the venue (so a card
 * drawn or downloaded tomorrow says one day less); null once it has started.
 */
export function daysToGo(kit, now = new Date()) {
  const start = kit?.event?.starts;
  if (!start) return null;
  let today;
  try {
    today = new Intl.DateTimeFormat('en-CA', { timeZone: kit.event.timezone || undefined, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    today = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  }
  const days = Math.round((Date.parse(`${start}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  return days > 0 ? days : null;
}

/** The drawable content of a post: kicker, headline, line, and a body. */
export function postContent(post, fields, kit, pick) {
  const base = { key: post.key, kicker: fields.kicker ?? post.kicker ?? '', headline: fields.headline, line: fields.line, card: post.card ?? null, body: { type: 'none' } };
  // Posts that list their own points, drawn like the app's features; `rows` (icon, words, a line under them) for Blueprint.
  if (post.key !== 'news' && post.body === 'points') return { ...base, body: post.points?.length ? { type: 'features', items: post.points, ...(post.rows?.length ? { rows: post.rows } : {}) } : { type: 'none' } };

  switch (post.key) {
    case 'countdown': {
      const days = daysToGo(kit) ?? post.days;
      return { ...base, body: days ? { type: 'countdown', days } : { type: 'none' } };
    }
    case 'app':
      return { ...base, body: { type: 'features', items: (post.rows ?? []).map((r) => r.title).length ? post.rows.map((r) => r.title) : FEATURES, ...(post.rows?.length ? { rows: post.rows } : {}) } };
    case 'organizers': {
      const people = (kit.people ?? []).filter((p) => (p.roles ?? []).includes('organizer'));
      return { ...base, body: { type: 'photos', people } };
    }
    case 'volunteers': {
      const people = (kit.people ?? []).filter((p) => (p.roles ?? []).includes('volunteer'));
      return { ...base, body: { type: 'photos', people } };
    }
    case 'speakers': {
      const fromPeople = (kit.people ?? []).filter((p) => (p.roles ?? []).includes('speaker'));
      const people = fromPeople.length ? fromPeople : (kit.speakers ?? []).filter((p) => p.photo);
      return { ...base, body: { type: 'photos', people } };
    }
    case 'news': {
      const items = kit.news ?? [];
      const chosen = items.find((n) => String(n.id) === String(pick)) ?? items[0];
      const rows = items.length
        ? items.slice(0, 4).map((n) => ({ icon: 'book', title: n.title, meta: n.date_label || n.summary || null }))
        : (post.rows ?? []);
      return {
        ...base,
        kicker: fields.kicker || (chosen?.date_label ? `Blog · ${chosen.date_label}` : base.kicker),
        headline: fields.headline || chosen?.title || '',
        line: fields.line || chosen?.summary || '',
        body: rows.length ? { type: 'features', items: rows.map((r) => r.title), rows } : { type: 'none' },
      };
    }
    case 'sponsors':
      return { ...base, body: { type: 'logos', logos: kit.sponsors } };
    case 'today': {
      const list = sessionsOfDay(kit.schedule.sessions, pick);
      const label = kit.schedule.days.find((d) => d.key === pick)?.label;
      return { ...base, kicker: label ?? base.kicker, body: { type: 'list', items: list.map((s) => ({ time: s.time, title: s.title, meta: [s.speakers?.join(', '), s.track].filter(Boolean).join(' · ') })) } };
    }
    case 'spotlight': {
      const s = kit.schedule.sessions.find((x) => String(x.id) === String(pick));
      return {
        ...base,
        headline: fields.headline || s?.title || '',
        line: fields.line || [s?.time, s?.track].filter(Boolean).join(' · '),
        body: s?.speakers?.length ? { type: 'session', photos: s.photos ?? [], speakers: s.speakers } : { type: 'none' },
      };
    }
    case 'contributor':
      // No tables yet: what people do on Contributor Day, so the card is never empty.
      return { ...base, body: kit.tables.length ? { type: 'tables', tables: kit.tables } : { type: 'features', items: ['Translate WordPress into your language', 'Test, find and report bugs', 'Write docs and tutorials', 'Help people in the forums'] } };
    default:
      return base;
  }
}

// ---- Layout ---------------------------------------------------------------
//
// Seven designs for the posts (10 Oct 2026), one system underneath: one
// message and one hero per card, the site's artwork large in the background
// (as wide as the card when it is a skyline or a banner, fitted when it is
// smaller), and a block at the foot with what the reader gets from scanning,
// the event, the QR and CampBuddy's mark. Faces and photos are never under
// words: a picture gets its own box and the words sit below it.

const POST_DESIGNS = ['blueprint', 'daylight', 'classic', 'poster', 'frame', 'ticket', 'magazine', 'split', 'minimal'];

/** The grid every card shares: the block at the foot, the header, the column. */
function grid(W, H, side = 0) {
  const square = H < 1100;
  const tall = H >= 1900;
  // With a side panel (landscape) there is no foot block, only the margin under the words.
  // Tall enough for a QR of 190 px or more, which scans off a phone screen (1 Dec 2026).
  const blockH = side ? SAFE - 24 : Math.round(H * (square ? 0.29 : (tall ? 0.2 : 0.245)));
  return {
    W, H, square, tall, blockH, side,
    blockTop: H - blockH,
    x: SAFE,
    w: W - 2 * SAFE,
    headerTop: SAFE - 12,
    // The short landscape size (1200 x 627) gets a smaller logo: its height goes to the words.
    logo: H < 700 ? { w: 150, h: 82 } : (square ? { w: 190, h: 104 } : { w: 230, h: 126 }),
  };
}

/** What scanning the card gets the reader: the line beside the QR. */
// What scanning a card's QR gets you, said about the event (1 Dec 2026, owner: promote the event, not only the app).
const CTA = {
  'save-the-date': 'Scan: schedule, venue and tickets',
  countdown: 'Scan: schedule, venue and tickets',
  organizers: 'Scan to meet the organizers',
  tickets: 'Scan: schedule, venue and tickets',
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
  meet: 'Scan to find your people',
  'first-timer': 'Scan for the first-timer guide',
  wpsimplified: 'Scan to plan your WordCamp',
  moments: 'Scan to keep your day',
  'thank-you': 'Scan to keep your day as a PDF',
};

/** Posts that show the site's own photo of the place, when it has one. */
const PHOTO_POSTS = ['save-the-date', 'meet', 'thank-you'];

function isPicture(content) {
  if (['photos', 'session'].includes(content.body.type)) return true;
  return Boolean(ART.photo && PHOTO_POSTS.includes(content.key));
}

const ROWS = {
  list: (H) => (H >= 1900 ? 140 : 108),
  tables: (H) => (H >= 1900 ? 120 : 98),
  logos: (H) => (H >= 1900 ? 170 : 132),
  photos: (H) => (H >= 1900 ? 250 : 212),
};

function columns(type, H) {
  if (type === 'logos') return 3;
  if (type === 'photos') return H < 1100 ? 5 : 4;
  return 1;
}

function itemsKey(type) {
  return { list: 'items', tables: 'tables', logos: 'logos', photos: 'people' }[type];
}

/**
 * The cards a post becomes: lists, tables, photo and logo grids are split so
 * every card holds only what fits (1/3, 2/3…); anything else is one card.
 */
export function paginate(content, room, H) {
  const key = itemsKey(content.body.type);
  if (!key) return [content];
  const all = content.body[key] ?? [];
  if (!all.length) return [{ ...content, body: { type: 'none' } }];
  const cols = columns(content.body.type, H);
  const most = Math.max(1, Math.floor(Math.max(room, 0) / ROWS[content.body.type](H)) * cols);
  // As even as the grid allows, so the last card is never one lonely item.
  const perPage = Math.min(most, Math.ceil(Math.ceil(all.length / Math.ceil(all.length / most)) / cols) * cols);
  const pages = [];
  for (let i = 0; i < all.length; i += perPage) pages.push({ ...content, body: { ...content.body, [key]: all.slice(i, i + perPage) } });
  return pages;
}

/**
 * Where each design puts things: the background, an optional panel or ticket,
 * the area for the words (`area`), the colours of the words, and the block.
 */
function layoutFor(design, g, pal) {
  const { W, H, blockTop } = g;
  const base = {
    design,
    align: 'left',
    bg: pal.paper, ink: pal.ink, muted: alpha(pal.ink, 0.72), accent: pal.primary, bar: pal.secondary,
    art: { x: 0, y: 0, w: W, h: blockTop, on: pal.paper },
    head: { x: g.x, y: g.headerTop, w: g.w, onPicture: false },
    area: { x: g.x, y: g.headerTop + g.logo.h + (g.square ? 36 : 56), w: g.w, bottom: blockTop - (g.square ? 24 : 40) },
    block: { design, color: pal.primary, x0: 0, x1: W },
    panel: null, ticket: null, split: null, frameLine: false,
  };
  switch (design) {
    case 'classic': {
      const topH = g.square ? 155 : (g.tall ? 230 : 185);
      return {
        ...base,
        align: 'center',
        topBand: topH,
        art: { x: 0, y: topH, w: W, h: blockTop - topH, on: pal.paper },
        head: { x: g.x, y: g.headerTop, w: g.w, onPicture: true, centered: true },
        area: { x: g.x, y: topH + (g.square ? 44 : 60), w: g.w, bottom: blockTop - (g.square ? 24 : 40) },
        block: { design, color: pal.primary, x0: 0, x1: W, slanted: true },
      };
    }
    case 'poster':
      return {
        ...base,
        bg: pal.ink, ink: pal.paper, muted: alpha(pal.paper, 0.84), accent: pal.secondary, bar: pal.secondary,
        art: { ...base.art, on: pal.ink },
        head: { ...base.head, onPicture: true, brutalist: true },
        area: { x: g.x, y: g.headerTop + g.logo.h + (g.square ? 30 : 48), w: g.w, bottom: blockTop - (g.square ? 24 : 40) },
        block: { design, color: pal.secondary, x0: 0, x1: W, sharp: true },
      };
    case 'frame': {
      const m = g.square ? 32 : 44;
      const panel = { x: m, y: m, w: W - 2 * m, h: g.side ? H - 2 * m : H - 2 * m };
      const footIn = g.side ? panel.y + panel.h - 32 : blockTop - 16;
      return {
        ...base,
        align: 'center',
        bg: mix(pal.primary, pal.ink, 0.25),
        art: { x: 0, y: 0, w: W, h: H, on: mix(pal.primary, pal.ink, 0.25) },
        panel,
        head: { x: panel.x + 42, y: panel.y + 34, w: panel.w - 84, onPicture: false, museum: true },
        area: { x: panel.x + 42, y: panel.y + 34 + g.logo.h + (g.square ? 32 : 48), w: panel.w - 84, bottom: footIn - (g.square ? 20 : 30) },
        block: { design, color: mix(pal.paper, pal.ink, 0.06), x0: panel.x, x1: panel.x + panel.w, bottom: panel.y + panel.h, framed: true, line: true },
      };
    }
    case 'ticket': {
      const m = g.square ? 30 : 44;
      const ticket = { x: m, y: m, w: W - 2 * m, h: H - 2 * m };
      return {
        ...base,
        bg: pal.deep,
        art: { x: 0, y: 0, w: W, h: H, on: pal.deep },
        ticket,
        head: { x: ticket.x + 44, y: ticket.y + 42, w: ticket.w - 88, onPicture: false, pass: true },
        area: { x: ticket.x + 44, y: ticket.y + 42 + g.logo.h + (g.square ? 32 : 48), w: ticket.w - 88, bottom: blockTop - 34 },
        block: { design, color: pal.primary, x0: ticket.x, x1: ticket.x + ticket.w, bottom: ticket.y + ticket.h, ticket: true },
      };
    }
    case 'magazine': {
      const mastH = g.headerTop + g.logo.h + (g.square ? 18 : 26);
      const show = Math.round(blockTop * (g.square ? 0.36 : 0.4));
      return {
        ...base,
        mastH,
        art: { x: 0, y: mastH, w: W, h: Math.max(80, show - mastH), on: pal.soft, showcase: true, groundY: mastH },
        head: { x: g.x, y: g.headerTop, w: g.w, onPicture: false, masthead: true },
        area: { x: g.x, y: show + (g.square ? 28 : 44), w: g.w, bottom: blockTop - (g.square ? 24 : 38) },
        block: { design, color: pal.ink, x0: 0, x1: W, editorial: true },
      };
    }
    case 'split': {
      const side = Math.round(W * (g.side ? 0.28 : 0.34));
      const pad = 42;
      return {
        ...base,
        art: { x: side, y: 0, w: W - side, h: blockTop, on: pal.paper },
        split: side,
        head: { x: side + pad, y: g.headerTop, w: W - side - pad - SAFE, onPicture: false, logoInSide: true },
        area: { x: side + pad, y: g.headerTop + (g.square ? 86 : 112), w: W - side - pad - SAFE, bottom: blockTop - (g.square ? 24 : 40) },
        block: { design, color: mix(pal.ink, pal.primary, 0.14), x0: side, x1: W, splitLeft: side },
      };
    }
    case 'minimal':
      return {
        ...base,
        bg: mix(pal.paper, '#ffffff', 0.55),
        frameLine: true,
        art: { x: W * 0.45, y: blockTop * 0.48, w: W * 0.55, h: blockTop * 0.52, on: pal.paper, corner: true },
        head: { x: g.x + 12, y: g.headerTop + 8, w: g.w - 24, onPicture: false, minimal: true },
        area: { x: g.x + 12, y: g.headerTop + g.logo.h + (g.square ? 44 : 68), w: g.w - 24, bottom: blockTop - (g.square ? 24 : 40) },
        block: { design, color: mix(pal.paper, '#ffffff', 0.55), x0: 0, x1: W, line: true },
      };
    default:
      return base;
  }
}

/**
 * The site's artwork in the background of `box`: a wide piece (a skyline, a
 * banner) as wide as the box and standing on its foot; a smaller one fitted
 * into the corner; in two soft tones of the ground so the words always read.
 * `showcase` shows it in its own colours instead (Magazine). Without an
 * illustration, the pattern (or the photo) fills the box faintly. `free`
 * marks a box that is only the room left below the words: the art may fill it.
 */
function paintArtBackground(ctx, box, pal) {
  const on = box.on;
  const darkGround = textOn(on, pal.ink, pal.paper) === pal.paper;
  const strong = darkGround ? mix(on, pal.paper, 0.22) : mix(on, pal.primary, 0.3);
  const faint = darkGround ? mix(on, pal.ink, 0.12) : mix(on, pal.primary, 0.08);
  ctx.save();
  if (box.showcase) {
    // The soft ground reaches up behind the header (groundY) even though the art itself starts below it.
    const from = box.groundY ?? box.y;
    ctx.fillStyle = on;
    ctx.fillRect(box.x, from, box.w, box.y + box.h - from);
  }
  ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
  const img = ART.illustration;
  if (img) {
    const info = artInfo(img);
    const art = box.showcase ? artFor(img, pal, on) : (info.mono || info.opaque ? recolour(img, strong) : duotone(img, strong, faint));
    if (art) {
      if (info.aspect >= 1.4 && !box.corner) {
        // Wide: the full width of the box, standing on its foot (or fitted when it would be too tall).
        const k = Math.min(box.w / art.width, (box.h * (box.showcase ? 0.86 : (box.free ? 0.95 : 0.7))) / art.height);
        const w = art.width * k;
        const h = art.height * k;
        ctx.drawImage(art, box.x + (box.w - w) / 2, box.showcase ? box.y + (box.h - h) / 2 + 30 : box.y + box.h - h, w, h);
      } else {
        // Smaller or tall: as big as fits, in the corner.
        const k = Math.min(box.w / art.width, (box.h * 0.9) / art.height);
        const w = art.width * k;
        const h = art.height * k;
        ctx.drawImage(art, box.x + box.w - w, box.y + box.h - h, w, h);
      }
    }
  } else if (ART.pattern) {
    fillWithPattern(ctx, ART.pattern, darkGround ? pal.paper : pal.primary, box.x, box.y, box.w, box.h, 200, box.showcase ? 0.18 : 0.07);
  } else if (ART.photo && !box.showcase) {
    const photo = duotone(ART.photo, mix(on, pal.ink, 0.2), mix(on, pal.paper, 0.2));
    if (photo) {
      ctx.globalAlpha = 0.35;
      drawCover(ctx, photo, box.x, box.y, box.w, box.h);
    }
  }
  ctx.restore();
}

/**
 * The block at the foot of every card: the reader's reason to scan, the event
 * (name · dates · hashtag) and, on the right, the QR with CampBuddy's mark.
 */
function paintBlock(ctx, g, block, pal, kit, brand, qrContent, cta, label = '') {
  if (g.side) return paintSideBlock(ctx, g, block, pal, kit, brand, qrContent, cta, label);
  const design = block.design ?? 'classic';
  const color = block.color;
  const x0 = block.x0 ?? 0;
  const x1 = block.x1 ?? g.W;
  const bottom = block.bottom ?? g.H;
  const top = g.blockTop;
  const h = bottom - top;
  const on = textOn(color, pal.ink, pal.paper);
  ctx.save();
  if (block.ticket) {
    // The ticket's stub: below a perforation, notches on both edges.
    ctx.beginPath(); roundRect(ctx, x0, top - 40, x1 - x0, h + 40, 36); ctx.clip();
  } else if (block.framed) {
    ctx.beginPath(); roundRect(ctx, x0, top - 30, x1 - x0, h + 30, 22); ctx.clip();
  }
  if (block.slanted) {
    ctx.beginPath();
    ctx.moveTo(x0, top + 24);
    ctx.lineTo(x1, top - 14);
    ctx.lineTo(x1, bottom);
    ctx.lineTo(x0, bottom);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = pal.secondary;
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(x0, top + 24); ctx.lineTo(x1, top - 14); ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fillRect(x0, top, x1 - x0, h);
  }
  if (block.splitLeft) {
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, top, block.splitLeft, h);
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(block.splitLeft - 8, top, 8, h);
    ctx.save();
    ctx.fillStyle = pal.onPrimary;
    ctx.font = `900 ${g.square ? 24 : 26}px ${FONT}`;
    ctx.textAlign = 'center';
    const shortTag = (kit.event.hashtags ?? '').split(' ')[2] || kit.short;
    ctx.fillText(ellipsize(ctx, shortTag.toUpperCase(), block.splitLeft - 32), block.splitLeft / 2, top + h / 2 + 8);
    ctx.restore();
  }
  if (ART.pattern && !block.line && !block.sharp) fillWithPattern(ctx, ART.pattern, on, x0, top, x1 - x0, h, 120, 0.06);
  ctx.restore();

  if (block.line) {
    ctx.fillStyle = alpha(pal.ink, 0.22);
    ctx.fillRect(block.framed ? x0 + 32 : g.x, top, (block.framed ? x1 - x0 - 64 : g.w), 2);
  }
  if (block.editorial) {
    // Magazine: top double accent rule + barcode motif edge
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(x0, top, x1 - x0, 8);
  }
  if (block.sharp) {
    ctx.fillStyle = pal.ink;
    ctx.fillRect(x0, top, x1 - x0, 6);
  }
  if (block.ticket) {
    ctx.fillStyle = pal.deep;
    for (const x of [x0, x1]) { ctx.beginPath(); ctx.arc(x, top, 28, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = alpha(pal.paper, 0.7);
    ctx.setLineDash([14, 12]);
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0 + 40, top); ctx.lineTo(x1 - 40, top); ctx.stroke();
    ctx.setLineDash([]);
  }

  const left = block.ticket ? x0 + 44 : (block.framed ? x0 + 42 : (block.splitLeft ? block.splitLeft + 38 : SAFE));
  const right = block.ticket ? x1 - 44 : (block.framed ? x1 - 42 : g.W - SAFE);
  const pad = g.square ? 28 : (g.tall ? 50 : 38);
  const chipH = g.square ? 44 : (g.tall ? 64 : 52);
  const qr = Math.min(h - 2 * pad - chipH - 10, g.tall ? 260 : 206);
  const qx = right - qr;
  const qy = top + (h - qr - chipH - 10) / 2 + (block.slanted ? 8 : 0);
  const lightQrTile = color === pal.paper || block.line || block.framed;
  drawQr(ctx, cardQr(kit, qrContent), qx, qy, qr, pal.ink, lightQrTile ? '#ffffff' : pal.paper);
  ctx.fillStyle = lightQrTile ? mix(pal.paper, pal.ink, 0.08) : pal.paper;
  roundRect(ctx, qx, qy + qr + 10, qr, chipH, block.sharp ? 0 : 12);
  ctx.fill();
  if (brand) drawContain(ctx, brand, qx + 8, qy + qr + 16, qr - 16, chipH - 12);

  const tw = qx - 36 - left;
  let ty = top + pad + (block.slanted ? 8 : 0);
  const badgeLabel = block.ticket ? (label || 'ADMIT ONE · SCAN PASS') : label;
  if (badgeLabel) {
    const lf = fitText(ctx, badgeLabel, tw, g.tall ? 30 : 24, 24, 1, 800, FONT);
    ctx.font = `800 ${lf.size}px ${FONT}`;
    ctx.fillStyle = block.ticket ? pal.secondary : alpha(on, 0.84);
    ctx.fillText(lf.lines[0], left, ty + lf.size * 0.9);
    ty += lf.size * 1.45;
  }
  ctx.fillStyle = on;
  const c = fitText(ctx, design === 'poster' ? cta.toUpperCase() : cta, tw, badgeLabel ? (g.tall ? 42 : (g.square ? 26 : 32)) : (g.tall ? 50 : (g.square ? 30 : 38)), 24, 2, 800, FONT);
  ctx.font = `800 ${c.size}px ${FONT}`;
  c.lines.forEach((l, i) => ctx.fillText(l, left, ty + c.size * (0.9 + i * 1.1)));
  const small = g.tall ? 28 : 24;
  ctx.font = `800 ${small}px ${FONT}`;
  ctx.fillStyle = alpha(on, 0.88);
  const tag = (kit.event.hashtags ?? '').split(' ')[2];
  const foot = [[kit.event.name, kit.event.dates, tag], [kit.event.name, kit.event.dates], [kit.event.name]]
    .map((parts) => parts.filter(Boolean).join('  ·  '))
    .find((line) => ctx.measureText(line).width <= tw) ?? kit.event.name;
  ctx.fillText(ellipsize(ctx, foot, tw), left, bottom - Math.max(pad, block.framed ? 32 : 46));
}

/**
 * Landscape: the foot block turned on its side — a panel down the right edge, in the block's colour, with
 * (top to bottom) who this is (people cards), the reason to scan, the QR with the lockup under it, and the
 * event line at the foot. Every line 24 px or more; the QR as big as the room allows.
 */
function paintSideBlock(ctx, g, block, pal, kit, brand, qrContent, cta, label = '') {
  const x0 = g.W;
  const pw = g.side;
  const H = g.H;
  const big = pw >= 500;
  const color = block.color;
  const on = textOn(color, pal.ink, pal.paper);
  ctx.save();
  ctx.fillStyle = color;
  ctx.fillRect(x0, 0, pw, H);
  if (ART.pattern && !block.line) fillWithPattern(ctx, ART.pattern, on, x0, 0, pw, H, 120, 0.07);
  ctx.restore();
  if (block.line) {
    ctx.fillStyle = alpha(pal.ink, 0.2);
    ctx.fillRect(x0, SAFE - 24, 2, H - 2 * (SAFE - 24));
  }
  const pad = big ? 56 : 44;
  const w = pw - 2 * pad;
  const left = x0 + pad;
  ctx.textAlign = 'left';
  let y = pad;
  if (label) {
    const lf = fitText(ctx, label, w, big ? 26 : 24, 24, 2, 800, FONT);
    ctx.font = `800 ${lf.size}px ${FONT}`;
    ctx.fillStyle = alpha(on, 0.82);
    lf.lines.forEach((l, i) => ctx.fillText(l, left, y + lf.size * (0.9 + i * 1.2)));
    y += lf.lines.length * lf.size * 1.2 + 12;
  }
  const c = fitText(ctx, cta, w, big ? 40 : 32, 24, 3, 800, FONT);
  ctx.font = `800 ${c.size}px ${FONT}`;
  ctx.fillStyle = on;
  c.lines.forEach((l, i) => ctx.fillText(l, left, y + c.size * (0.9 + i * 1.12)));
  y += c.lines.length * c.size * 1.12 + 22;
  // The event line at the foot, measured first: the QR takes the room left between.
  const tag = (kit.event.hashtags ?? '').split(' ')[2];
  const foot = fitText(ctx, [kit.event.name, kit.event.dates, tag].filter(Boolean).join('  ·  '), w, big ? 26 : 24, 24, 2, 800, FONT);
  const footH = foot.lines.length * foot.size * 1.25;
  const chipH = big ? 52 : 44;
  const qr = Math.max(120, Math.min(w, H - pad - footH - 22 - chipH - 10 - y));
  const qx = x0 + (pw - qr) / 2;
  drawQr(ctx, cardQr(kit, qrContent), qx, y, qr, pal.ink, color === pal.paper || block.line ? mix(pal.paper, '#ffffff', 0.5) : pal.paper);
  ctx.fillStyle = block.line || color === pal.paper ? mix(pal.paper, pal.ink, 0.06) : pal.paper;
  roundRect(ctx, qx, y + qr + 10, qr, chipH, 12);
  ctx.fill();
  if (brand) drawContain(ctx, brand, qx + 8, y + qr + 16, qr - 16, chipH - 12);
  ctx.font = `800 ${foot.size}px ${FONT}`;
  ctx.fillStyle = on;
  foot.lines.forEach((l, i) => ctx.fillText(l, left, H - pad - (foot.lines.length - 1 - i) * foot.size * 1.25));
}

/** The header: distinct layout per template (crest, masthead, museum rule, pass bar, brutalist tag, split column, minimal hairline). */
function paintTop(ctx, g, L, pal, logo, kicker, page) {
  const head = L.head;
  const design = L.design ?? 'classic';
  const lw = g.logo.w * (head.logoInSide ? 0.82 : (design === 'magazine' || design === 'minimal' ? 0.86 : 1));
  const lh = g.logo.h * (head.logoInSide ? 0.82 : (design === 'magazine' || design === 'minimal' ? 0.86 : 1));
  const h = g.square ? 48 : 56;
  const size = g.square ? 24 : 26;
  const y = head.y + (lh - h) / 2;
  const count = page.index === 1 ? `${page.index}/${page.total} · Swipe →` : `${page.index}/${page.total}`;

  if (design === 'minimal') {
    if (logo) logoTile(ctx, logo, head.x + head.w - lw, head.y, lw, lh, pal, 16);
    const maxW = head.w - lw - 24;
    ctx.fillStyle = pal.primary;
    ctx.beginPath(); ctx.arc(head.x + 10, y + h / 2, 10, 0, Math.PI * 2); ctx.fill();
    const labelText = [kicker, page.total > 1 ? count : null].filter(Boolean).join('  ·  ').toUpperCase();
    if (labelText) {
      ctx.font = `800 ${size}px ${FONT}`;
      ctx.fillStyle = pal.ink;
      ctx.fillText(ellipsize(ctx, labelText, maxW - 34), head.x + 32, y + h / 2 + size * 0.34);
    }
    ctx.fillStyle = alpha(pal.ink, 0.16);
    ctx.fillRect(head.x, head.y + lh + 14, head.w, 2);
    return;
  }

  if (design === 'poster') {
    if (logo) logoTile(ctx, logo, head.x, head.y, lw, lh, pal, 0);
    let right = head.x + head.w;
    if (page.total > 1) {
      ctx.font = `900 ${size}px ${FONT}`;
      const cw = ctx.measureText(count).width + 32;
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(right - cw, y, cw, h);
      ctx.fillStyle = pal.onSecondary;
      ctx.fillText(count, right - cw + 16, y + h / 2 + size * 0.34);
      right -= cw + 12;
    }
    if (kicker) {
      ctx.font = `900 ${size}px ${FONT}`;
      const text = ellipsize(ctx, String(kicker).toUpperCase(), right - (head.x + lw + 28) - 24);
      const kw = ctx.measureText(text).width + 36;
      ctx.strokeStyle = pal.paper;
      ctx.lineWidth = 3;
      ctx.strokeRect(right - kw, y, kw, h);
      ctx.fillStyle = pal.paper;
      ctx.fillText(text, right - kw + 18, y + h / 2 + size * 0.34);
    }
    ctx.fillStyle = alpha(pal.paper, 0.25);
    ctx.fillRect(head.x, head.y + lh + 14, head.w, 2);
    return;
  }

  if (design === 'frame') {
    // Centered small logo top-left or compact museum label with flanking hairlines
    if (logo) logoTile(ctx, logo, head.x, head.y, lw * 0.82, lh * 0.82, pal, 12);
    let right = head.x + head.w;
    if (page.total > 1) right -= pill(ctx, count, right, y, { bg: pal.ink, fg: pal.paper, size: 24, height: 46, pad: 18, align: 'right' }) + 12;
    if (kicker) {
      const lx = head.x + lw * 0.82 + 24;
      const midX = (lx + right) / 2;
      ctx.font = `800 ${size}px ${FONT}`;
      const text = ellipsize(ctx, String(kicker).toUpperCase(), right - lx - 40);
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = alpha(pal.primary, 0.35);
      ctx.fillRect(lx, y + h / 2 - 1, Math.max(16, (right - lx - tw - 24) / 2), 2);
      ctx.fillRect(midX + tw / 2 + 12, y + h / 2 - 1, Math.max(16, right - (midX + tw / 2 + 12)), 2);
      ctx.fillStyle = pal.primary;
      ctx.textAlign = 'center';
      ctx.fillText(text, midX, y + h / 2 + size * 0.34);
      ctx.textAlign = 'left';
    }
    return;
  }

  if (design === 'magazine') {
    if (logo) logoTile(ctx, logo, head.x, head.y, lw, lh, pal, 10);
    let right = head.x + head.w;
    if (page.total > 1) right -= pill(ctx, count, right, y, { bg: pal.ink, fg: pal.paper, size, height: h, pad: 18, align: 'right' }) + 12;
    if (kicker) {
      ctx.font = `900 ${size}px ${FONT}`;
      const text = ellipsize(ctx, String(kicker).toUpperCase(), right - (head.x + lw + 24));
      ctx.fillStyle = pal.primary;
      ctx.textAlign = 'right';
      ctx.fillText(text, right, y + h / 2 + size * 0.34);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = pal.ink;
    ctx.fillRect(head.x, L.mastH - 8, head.w, 4);
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(head.x, L.mastH - 2, head.w, 2);
    return;
  }

  if (design === 'ticket') {
    if (logo) logoTile(ctx, logo, head.x, head.y, lw * 0.85, lh * 0.85, pal, 16);
    let right = head.x + head.w;
    if (page.total > 1) right -= pill(ctx, count, right, y, { bg: pal.secondary, fg: pal.onSecondary, size: 24, height: 46, pad: 18, align: 'right' }) + 10;
    const passTag = kicker ? `PASS · ${String(kicker).toUpperCase()}` : 'EVENT PASS';
    ctx.font = `800 24px ${FONT}`;
    const labelTxt = ellipsize(ctx, passTag, right - (head.x + lw * 0.85 + 24) - 24);
    pill(ctx, labelTxt, right, y, { bg: mix(pal.paper, pal.ink, 0.08), fg: pal.ink, size: 24, height: 46, pad: 20, align: 'right' });
    ctx.strokeStyle = alpha(pal.ink, 0.18);
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(head.x, head.y + lh + 10); ctx.lineTo(head.x + head.w, head.y + lh + 10); ctx.stroke();
    ctx.setLineDash([]);
    return;
  }

  if (head.logoInSide) logoTile(ctx, logo, (L.split - lw) / 2, g.headerTop, lw, lh, pal, 18);
  else logoTile(ctx, logo, head.x, head.y, lw, lh, pal, 20);
  let right = head.x + head.w;
  const colors = head.onPicture ? { bg: pal.paper, fg: pal.ink } : { bg: pal.primary, fg: pal.onPrimary };
  const leftEdge = head.logoInSide ? head.x : head.x + lw + 24;
  if (page.total > 1) right -= pill(ctx, count, right, y, { ...colors, size, height: h, pad: 18, align: 'right' }) + 12;
  if (kicker) {
    ctx.font = `800 ${size}px ${FONT}`;
    const text = ellipsize(ctx, String(kicker).toUpperCase(), right - leftEdge - 44);
    if (head.logoInSide) pill(ctx, text, leftEdge, y, { ...colors, size, height: h, pad: 22 });
    else pill(ctx, text, right, y, { ...colors, size, height: h, pad: 22, align: 'right' });
  }
}

/** The big date of a save-the-date: "12–13" and "DEC 2026" (or the whole dates when they span months). */
function dateParts(dates) {
  const m = String(dates ?? '').match(/^(\d{1,2}(?:\s*[–-]\s*\d{1,2})?)\s+([A-Za-z]{3,})\s+(\d{4})$/);
  return m ? { big: m[1].replace(/\s+/g, ''), small: `${m[2]} ${m[3]}`.toUpperCase() } : { big: '', small: String(dates ?? '').toUpperCase() };
}

/** The words of a card, measured for `w`: headline (or the date / the number) and line. */
function measureHero(ctx, content, g, kit, w, top, bottom, picture = false) {
  // The sizes come down together (never under each part's own minimum) until the words fit the room
  // between the header and the foot; at the usual sizes they already do, so k stays 1.
  let m = null;
  for (const k of [1, 0.9, 0.8, 0.7, 0.6]) {
    m = measureHeroAt(ctx, content, g, kit, w, top, bottom, picture, k);
    if (m.textH <= bottom - top) break;
  }
  return m;
}

function measureHeroAt(ctx, content, g, kit, w, top, bottom, picture, k) {
  const body = content.body.type;
  const hasBody = !picture && !['none', 'countdown'].includes(body);
  const scale = Math.min(1, w / g.w);
  const S = (n) => Math.round(n * (0.6 + 0.4 * scale) * k);
  const parts = [];
  if (picture) {
    parts.push({ kind: 'head', fit: fitText(ctx, content.headline, w, S(g.tall ? 100 : (g.square ? 60 : 84)), 36, 2, 800, HEAD ?? FONT_DISPLAY), gap: 16 });
    const line = content.key === 'spotlight' && content.body.speakers?.length ? [content.line, content.body.speakers.join(', ')].filter(Boolean).join(' · ') : content.line;
    if (line) parts.push({ kind: 'line', fit: fitText(ctx, line, w, S(g.tall ? 40 : 32), 24, 2, 600), gap: 0 });
  } else if (content.key === 'save-the-date') {
    const d = dateParts(kit?.event?.dates);
    parts.push({ kind: 'head', fit: fitText(ctx, content.headline, w, S(g.tall ? 96 : (g.square ? 60 : 80)), 36, 2, 800, HEAD ?? FONT_DISPLAY), gap: 34 });
    if (d.big) parts.push({ kind: 'big', fit: fitText(ctx, d.big, w, S(g.tall ? 300 : (g.square ? 190 : 240)), 80, 1, 900, HEAD ?? FONT_DISPLAY), gap: 22 });
    parts.push({ kind: 'month', text: d.small, size: S(g.tall ? 64 : (g.square ? 42 : 52)), gap: 26 });
    const dates = kit?.event?.dates ?? '';
    const where = (dates ? String(content.line ?? '').replace(dates, '') : String(content.line ?? '')).replace(/^[\s·]+/, '');
    if (where) parts.push({ kind: 'line', fit: fitText(ctx, where, w, S(g.tall ? 40 : 32), 24, 2, 600), gap: 0 });
  } else if (body === 'countdown' && content.body.days) {
    parts.push({ kind: 'big', fit: fitText(ctx, String(content.body.days), w, S(g.tall ? 440 : (g.square ? 260 : 340)), 110, 1, 900, HEAD ?? FONT_DISPLAY), gap: 22 });
    parts.push({ kind: 'month', text: content.body.days === 1 ? 'DAY TO GO' : 'DAYS TO GO', size: S(g.tall ? 72 : (g.square ? 46 : 58)), gap: 26 });
    if (content.line) parts.push({ kind: 'line', fit: fitText(ctx, content.line, w, S(g.tall ? 40 : 32), 24, 2, 600), gap: 0 });
  } else {
    parts.push({ kind: 'head', fit: fitText(ctx, content.headline, w, S(g.tall ? 120 : (g.square ? (hasBody ? 64 : 84) : (hasBody ? 84 : 104))), 36, 3, 800, HEAD ?? FONT_DISPLAY), gap: 22 });
    parts.push({ kind: 'bar', gap: 22 });
    if (content.line) parts.push({ kind: 'line', fit: fitText(ctx, content.line, w, S(g.tall ? 40 : 32), 24, 2, 600), gap: 0 });
  }
  const heightOf = (p) => {
    if (p.kind === 'bar') return 10;
    if (p.kind === 'month') return p.size;
    if (p.kind === 'big') return p.fit.size * 0.78;
    if (p.kind === 'line') return p.fit.lines.length * p.fit.size * 1.25;
    return p.fit.lines.length * p.fit.size * 1.04;
  };
  const textH = parts.reduce((sum, p) => sum + heightOf(p) + p.gap, 0);
  const gap = hasBody ? (g.tall ? 64 : 40) : 0;
  return { parts, heightOf, textH, gap, room: bottom - top - textH - gap };
}

function bodyHeight(body, H, room) {
  const rows = (n, type) => Math.ceil(n / columns(type, H)) * ROWS[type](H);
  switch (body.type) {
    case 'list': return rows(body.items.length, 'list');
    case 'tables': return rows(body.tables.length, 'tables');
    case 'logos': return rows(body.logos.length, 'logos');
    case 'features': return Math.min(room, H >= 1900 ? 520 : (H < 1100 ? 240 : 340));
    default: return 0;
  }
}

/** The picture box of a picture-led card (above its words), in the design's area. */
function pictureBox(g, L) {
  const share = g.square ? 0.5 : (g.tall ? 0.62 : 0.56);
  const full = !L.panel && !L.ticket && !L.split && !L.frameLine;
  const x = full ? 0 : L.area.x;
  const w = full ? g.W : L.area.w;
  const y = L.area.y - (g.square ? 10 : 16);
  const h = Math.round((L.area.bottom - y) * share);
  return { x, y, w, h };
}

/** Faces on a speakers card: a grid whose cells are about as tall as wide. */
function mosaicGrid(n, w, h) {
  let best = { cols: 1, rows: n };
  let score = Infinity;
  for (let cols = 1; cols <= Math.min(n, 6); cols++) {
    const rows = Math.ceil(n / cols);
    const cell = (w / cols) / (h / rows);
    const waste = rows * cols - n;
    // An empty tile looks like a missing photo: it costs more than a slightly long one.
    const sc = Math.abs(Math.log(cell / 0.9)) + waste * 0.8;
    if (sc < score) { score = sc; best = { cols, rows }; }
  }
  return best;
}

/** Faces per speakers card: three side by side, so every face is big; four (two by two) on a tall story card. */
function mosaicPage(H = 1350) {
  return H >= 1900 ? 4 : 3;
}

/** Every card of a post at this size and design (measured with fonts loaded). */
export function planPost(content, size, styleName, colors) {
  const side = SIDE[size] ?? 0;
  const [FW, H] = SIZES[size];
  const W = FW - side;
  const g = grid(W, H, side);
  const design = POST_DESIGNS.includes(styleName) ? styleName : 'classic';
  // Blueprint, Daylight and Poster highlight *marked* words; the other designs show the words without the stars.
  if (design !== 'daylight' && design !== 'blueprint' && design !== 'poster') content = { ...content, headline: String(content.headline ?? '').replace(/\*/g, '') };
  const L = layoutFor(design, g, paletteOf(colors));
  const ctx = document.createElement('canvas').getContext('2d');
  useArt(content.artIndex ?? 0);

  if (design === 'blueprint') return planBlueprint(ctx, content, W, H, side, null, BLUEPRINT_TOOLS);
  if (design === 'daylight') {
    const d = daylightGrid(W, H, side);
    if (content.body.type === 'photos') {
      const all = content.body.people ?? [];
      if (!all.length) return [{ ...content, body: { type: 'none' } }];
      // As even as possible, so the last card is never one lonely face.
      const per = Math.ceil(all.length / Math.ceil(all.length / daylightPerPage(H)));
      const pages = [];
      for (let i = 0; i < all.length; i += per) pages.push({ ...content, body: { ...content.body, people: all.slice(i, i + per) } });
      return pages;
    }
    if (content.body.type === 'session') return [content];
    const dm = daylightMeasure(ctx, content, d, null, d.w, d.top, d.bottom);
    return paginate(content, dm.room, H);
  }

  if (content.body.type === 'photos') {
    const all = content.body.people ?? [];
    if (!all.length) return [{ ...content, body: { type: 'none' } }];
    const per = mosaicPage(H);
    const pages = [];
    for (let i = 0; i < all.length; i += per) pages.push({ ...content, body: { ...content.body, people: all.slice(i, i + per) } });
    return pages;
  }
  if (isPicture(content)) return [content];
  const m = measureHero(ctx, content, g, null, L.area.w, L.area.y, L.area.bottom);
  return paginate(content, m.room, H);
}

// ---- Painting a post --------------------------------------------------------

async function paintBody(ctx, body, x, y, w, h, pal, kit, H, ink, design = 'classic') {
  const tall = H >= 1900;
  // On a light card times are in the main colour; on a coloured one (Poster) in the accent, or the light colour when the accent wouldn't read.
  const onColour = ink !== pal.ink;
  const lineColor = alpha(ink, 0.16);
  const muted = alpha(ink, 0.7);
  const accent = !onColour ? pal.primary : (contrast(pal.secondary, pal.primary) >= 3 ? pal.secondary : pal.paper);

  if (body.type === 'features') {
    const n = body.items.length;
    const rowH = h / n;
    const r = Math.min(22, rowH * 0.3);
    body.items.forEach((item, i) => {
      const ry = y + i * rowH;
      const cy = ry + rowH / 2;
      if (design === 'poster') {
        // Brutalist 0px bordered blocks with inverted index box
        ctx.strokeStyle = alpha(ink, 0.28);
        ctx.lineWidth = 2;
        ctx.strokeRect(x, ry + 5, w, rowH - 10);
        const bw = Math.max(46, Math.round(rowH * 0.62));
        ctx.fillStyle = pal.secondary;
        ctx.fillRect(x, ry + 5, bw, rowH - 10);
        ctx.fillStyle = pal.onSecondary;
        ctx.textAlign = 'center';
        ctx.font = `900 ${Math.min(30, Math.round(bw * 0.45))}px ${FONT}`;
        ctx.fillText(String(i + 1).padStart(2, '0'), x + bw / 2, cy + 10);
        ctx.textAlign = 'left';
        ctx.fillStyle = ink;
        const t = fitText(ctx, item, w - bw - 34, Math.max(24, Math.min(tall ? 40 : 32, rowH * 0.4)), 24, rowH > 72 ? 2 : 1, 700);
        t.lines.forEach((l, k) => ctx.fillText(l, x + bw + 18, cy + t.size * 0.35 + (k - (t.lines.length - 1) / 2) * t.size * 1.15));
      } else if (design === 'magazine') {
        // Editorial callout card with left accent bar
        ctx.fillStyle = mix(pal.paper, pal.ink, 0.04);
        roundRect(ctx, x, ry + 6, w, rowH - 12, 8); ctx.fill();
        ctx.fillStyle = pal.primary;
        ctx.fillRect(x, ry + 6, 8, rowH - 12);
        ctx.fillStyle = pal.primary;
        ctx.font = `900 ${Math.min(34, Math.max(24, Math.round(rowH * 0.38)))}px ${HEAD ?? FONT_DISPLAY}`;
        ctx.fillText(`${i + 1}.`, x + 22, cy + 11);
        ctx.fillStyle = ink;
        const t = fitText(ctx, item, w - 76, Math.max(24, Math.min(tall ? 40 : 32, rowH * 0.4)), 24, rowH > 72 ? 2 : 1, 700);
        t.lines.forEach((l, k) => ctx.fillText(l, x + 62, cy + t.size * 0.35 + (k - (t.lines.length - 1) / 2) * t.size * 1.15));
      } else if (design === 'ticket') {
        // Conference pass tabular strip with dashed divider
        if (i % 2 === 0) {
          ctx.fillStyle = mix(pal.paper, pal.primary, 0.07);
          roundRect(ctx, x, ry + 4, w, rowH - 8, 8); ctx.fill();
        }
        ctx.strokeStyle = alpha(pal.ink, 0.16);
        ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
        if (i > 0) { ctx.beginPath(); ctx.moveTo(x, ry); ctx.lineTo(x + w, ry); ctx.stroke(); }
        ctx.setLineDash([]);
        ctx.fillStyle = pal.primary;
        ctx.font = `800 24px ${FONT}`;
        ctx.fillText(`0${i + 1}`, x + 16, cy + 8);
        ctx.fillStyle = ink;
        const t = fitText(ctx, item, w - 76, Math.max(24, Math.min(tall ? 40 : 32, rowH * 0.4)), 24, rowH > 72 ? 2 : 1, 700);
        t.lines.forEach((l, k) => ctx.fillText(l, x + 64, cy + t.size * 0.35 + (k - (t.lines.length - 1) / 2) * t.size * 1.15));
      } else if (design === 'minimal') {
        // Pure open borderless row with 1px hairline & tiny dot
        if (i > 0) { ctx.fillStyle = lineColor; ctx.fillRect(x, ry, w, 1.5); }
        ctx.fillStyle = pal.primary;
        ctx.beginPath(); ctx.arc(x + 8, cy, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ink;
        const t = fitText(ctx, item, w - 34, Math.max(24, Math.min(tall ? 42 : 33, rowH * 0.42)), 24, rowH > 72 ? 2 : 1, 600);
        t.lines.forEach((l, k) => ctx.fillText(l, x + 28, cy + t.size * 0.35 + (k - (t.lines.length - 1) / 2) * t.size * 1.15));
      } else if (design === 'frame') {
        // Framed museum rows with diamond accent & fine line
        if (i > 0) { ctx.fillStyle = alpha(pal.primary, 0.2); ctx.fillRect(x + 20, ry, w - 40, 1.5); }
        ctx.save(); ctx.translate(x + 16, cy); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = pal.secondary; ctx.fillRect(-7, -7, 14, 14);
        ctx.restore();
        ctx.fillStyle = ink;
        const t = fitText(ctx, item, w - 46, Math.max(24, Math.min(tall ? 40 : 32, rowH * 0.4)), 24, rowH > 72 ? 2 : 1, 700);
        t.lines.forEach((l, k) => ctx.fillText(l, x + 40, cy + t.size * 0.35 + (k - (t.lines.length - 1) / 2) * t.size * 1.15));
      } else {
        // Classic & Split: elevated subtle pill card + checkmark/numbered dot
        ctx.fillStyle = '#ffffff';
        roundRect(ctx, x, ry + 5, w, rowH - 10, 14); ctx.fill();
        ctx.strokeStyle = alpha(pal.ink, 0.1); ctx.lineWidth = 1.5; ctx.stroke();
        const cx = x + 16 + r;
        ctx.fillStyle = design === 'split' ? pal.primary : pal.secondary;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        if (design === 'split') {
          ctx.fillStyle = pal.onPrimary; ctx.textAlign = 'center';
          ctx.font = `800 ${Math.max(20, Math.round(r * 0.9))}px ${FONT}`;
          ctx.fillText(String(i + 1), cx, cy + 7);
          ctx.textAlign = 'left';
        } else {
          ctx.strokeStyle = pal.onSecondary; ctx.lineWidth = Math.max(3, r / 5); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(cx - r * 0.45, cy); ctx.lineTo(cx - r * 0.12, cy + r * 0.33); ctx.lineTo(cx + r * 0.45, cy - r * 0.33); ctx.stroke();
          ctx.lineCap = 'butt';
        }
        ctx.fillStyle = ink;
        const t = fitText(ctx, item, w - (r * 2 + 50), Math.max(24, Math.min(tall ? 40 : 32, rowH * 0.4)), 24, rowH > 72 ? 2 : 1, 700);
        t.lines.forEach((l, k) => ctx.fillText(l, x + r * 2 + 34, cy + t.size * 0.35 + (k - (t.lines.length - 1) / 2) * t.size * 1.15));
      }
    });
    return;
  }

  if (body.type === 'logos') {
    const cols = 3;
    const gap = 16;
    const cellW = (w - gap * (cols - 1)) / cols;
    const rowH = ROWS.logos(H);
    const radius = design === 'poster' || design === 'minimal' ? 0 : (design === 'frame' ? 8 : 18);
    const imgs = await Promise.all(body.logos.map((l) => loadRemote(kit, l.logo)));
    body.logos.forEach((l, i) => {
      const bx = x + (cellW + gap) * (i % cols);
      const by = y + rowH * Math.floor(i / cols);
      const look = logoLook(imgs[i]);
      ctx.fillStyle = logoGround(look, pal.ink, mix(pal.paper, '#ffffff', 0.88));
      roundRect(ctx, bx, by, cellW, rowH - gap, radius);
      ctx.fill();
      ctx.strokeStyle = design === 'poster' ? pal.secondary : alpha(pal.ink, 0.14);
      ctx.lineWidth = design === 'poster' ? 3 : 2;
      ctx.stroke();
      if (look.img) drawContain(ctx, look.img, bx + cellW * 0.12, by + (rowH - gap) * 0.18, cellW * 0.76, (rowH - gap) * 0.64);
      else {
        ctx.fillStyle = pal.ink;
        ctx.textAlign = 'center';
        const t = fitText(ctx, l.name, cellW - 30, 30, 24, 2, 800);
        t.lines.forEach((line, k) => ctx.fillText(line, bx + cellW / 2, by + (rowH - gap) / 2 + (k - (t.lines.length - 1) / 2) * t.size * 1.1 + t.size * 0.35));
        ctx.textAlign = 'left';
      }
    });
    return;
  }

  if (body.type === 'list') {
    const rowH = ROWS.list(H);
    ctx.font = `800 ${tall ? 30 : 26}px ${FONT}`;
    const timeW = Math.max(...body.items.map((it) => ctx.measureText(it.time).width)) + 28;
    body.items.forEach((it, i) => {
      const ry = y + i * rowH;
      if (i) {
        ctx.fillStyle = lineColor;
        ctx.fillRect(x, ry, w, 2);
      }
      ctx.fillStyle = accent;
      ctx.font = `800 ${tall ? 30 : 26}px ${FONT}`;
      ctx.fillText(it.time, x, ry + rowH * 0.42);
      ctx.fillStyle = ink;
      const t = fitText(ctx, it.title, w - timeW, tall ? 36 : 30, 24, 1, 800);
      ctx.fillText(t.lines[0], x + timeW, ry + rowH * 0.42);
      if (it.meta) {
        ctx.fillStyle = muted;
        const m = fitText(ctx, it.meta, w - timeW, tall ? 26 : 24, 24, 1, 600);
        ctx.fillText(m.lines[0], x + timeW, ry + rowH * 0.74);
      }
    });
    return;
  }

  if (body.type === 'tables') {
    const rowH = ROWS.tables(H);
    body.tables.forEach((t, i) => {
      const ry = y + i * rowH;
      if (i) {
        ctx.fillStyle = lineColor;
        ctx.fillRect(x, ry, w, 2);
      }
      ctx.fillStyle = pal.secondary;
      ctx.beginPath(); ctx.arc(x + 12, ry + rowH / 2, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ink;
      const n = fitText(ctx, t.name, w * 0.46, tall ? 36 : 32, 24, 1, 800);
      ctx.fillText(n.lines[0], x + 40, ry + rowH / 2 + n.size * 0.35);
      ctx.fillStyle = muted;
      ctx.textAlign = 'right';
      const p = fitText(ctx, t.place || (t.leads?.length ? `Leads: ${t.leads.join(', ')}` : ''), w * 0.48, 26, 24, 1, 600);
      ctx.fillText(p.lines[0] ?? '', x + w, ry + rowH / 2 + p.size * 0.35);
      ctx.textAlign = 'left';
    });
  }
}

function proxied(kit, url) {
  if (!url) return null;
  if (!kit?.imageUrl || url.startsWith('/') || url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `${kit.imageUrl}?u=${encodeURIComponent(url)}`;
}

/** The picture of a picture-led card, in its own box: speakers' faces, a session's speakers, or the site's photo of the place. */
async function paintPicture(ctx, box, content, pal, round, kit) {
  const body = content.body;
  const tones = [pal.primary, pal.deep, ...pal.extras];
  ctx.save();
  if (round) roundRect(ctx, box.x, box.y, box.w, box.h, 28);
  else { ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); }
  ctx.clip();
  if (body.type === 'photos' || body.type === 'session') {
    const people = body.type === 'photos'
      ? body.people
      : body.speakers.map((name, i) => ({ name, photo: body.photos[i] ?? null }));
    const list = people.length ? people : [{ name: content.headline, photo: null }];
    // One or two faces left for the last card: the same size as on the others, centred, space either side.
    const few = body.type === 'photos' && list.length < 3;
    const { cols, rows } = few ? { cols: list.length, rows: 1 } : mosaicGrid(list.length, box.w, box.h);
    const cw = few ? box.w / 3 : box.w / cols;
    const ch = box.h / rows;
    const x0 = box.x + (box.w - cw * cols) / 2;
    const imgs = await Promise.all(list.map((p) => loadRemote(kit, p.photo)));
    for (let i = 0; i < rows * cols; i++) {
      const cx = x0 + (i % cols) * cw;
      const cy = box.y + Math.floor(i / cols) * ch;
      ctx.save();
      ctx.beginPath(); ctx.rect(cx, cy, cw + 1, ch + 1); ctx.clip();
      const tone = tones[i % tones.length];
      if (imgs[i]) drawCover(ctx, imgs[i], cx, cy, cw + 1, ch + 1, 0.25);
      else {
        // No photo (or an empty place): a tile in a brand tone, the site's pattern, initials.
        ctx.fillStyle = tone;
        ctx.fillRect(cx, cy, cw + 1, ch + 1);
        if (ART.pattern) fillWithPattern(ctx, ART.pattern, textOn(tone, pal.ink, pal.paper), cx, cy, cw + 1, ch + 1, 110, 0.12);
        if (list[i]) {
          ctx.fillStyle = textOn(tone, pal.ink, pal.paper);
          ctx.textAlign = 'center';
          ctx.font = `900 ${Math.round(Math.min(cw, ch) * 0.34)}px ${HEAD ?? FONT_DISPLAY}`;
          ctx.fillText(initials(list[i].name), cx + cw / 2, cy + ch / 2 + Math.min(cw, ch) * 0.12);
          ctx.textAlign = 'left';
        }
      }
      if (list[i] && body.type === 'photos') {
        // The name on its own face, on a short shade at the bottom of the tile. A name too long for one
        // line at 24px takes two (and a taller shade) instead of a smaller font.
        let t = fitText(ctx, list[i].name, cw - 24, Math.min(28, Math.max(24, cw / 12)), 24, 1, 700);
        if (t.size < 24) t = fitText(ctx, list[i].name, cw - 24, 24, 24, 2, 700);
        const lineH = t.size * 1.15;
        const nh = Math.min(Math.max(70, lineH * t.lines.length + 34), ch * 0.5);
        const font = ctx.font;
        const grad = ctx.createLinearGradient(0, cy + ch - nh, 0, cy + ch);
        grad.addColorStop(0, alpha(pal.ink, 0));
        grad.addColorStop(1, alpha(pal.ink, 0.72));
        ctx.fillStyle = grad;
        ctx.fillRect(cx, cy + ch - nh, cw, nh);
        ctx.fillStyle = pal.paper;
        ctx.font = font;
        t.lines.forEach((line, k) => ctx.fillText(line, cx + 12, cy + ch - 12 - (t.lines.length - 1 - k) * lineH));
      }
      ctx.restore();
    }
    ctx.fillStyle = pal.paper;
    for (let c = 1; c < cols; c++) ctx.fillRect(x0 + c * cw - 2, box.y, 4, box.h);
    for (let r = 1; r < rows; r++) ctx.fillRect(x0, box.y + r * ch - 2, cw * cols, 4);
  } else if (ART.photo) {
    drawCover(ctx, ART.photo, box.x, box.y, box.w, box.h, 0.5);
  }
  ctx.restore();
}

/** The parts of the words, drawn from `y` in the area, adapted to the template's typography personality. */
function paintWords(ctx, m, x, y, L) {
  const design = L.design ?? 'classic';
  const centered = L.align === 'center';
  const cx = centered ? x + L.area.w / 2 : x;

  for (const p of m.parts) {
    if (p.kind === 'head') {
      const rawHeadline = p.fit.lines.join(' ');
      ctx.font = `800 ${p.fit.size}px ${HEAD ?? FONT_DISPLAY}`;
      ctx.textAlign = centered ? 'center' : 'left';
      if (design === 'magazine') {
        // Editorial vertical bar along left edge of headline
        const totalH = p.fit.lines.length * p.fit.size * 1.04;
        ctx.fillStyle = L.accent;
        ctx.fillRect(x, y + 6, 8, Math.max(24, totalH - 10));
      }
      p.fit.lines.forEach((l, i) => {
        const ly = y + p.fit.size * (0.86 + i * 1.04);
        if (design === 'poster') {
          // Highlighter ribbon block on alternating or marked last word/line
          const clean = l.replace(/\*/g, '');
          if (/\*[^*]+\*/.test(l) || (i === p.fit.lines.length - 1 && !/\*/.test(rawHeadline))) {
            const w = ctx.measureText(clean).width + 24;
            ctx.fillStyle = L.accent;
            ctx.fillRect(x - 10, ly - p.fit.size * 0.82, Math.min(L.area.w + 20, w), p.fit.size * 1.02);
            ctx.fillStyle = L.ink === '#ffffff' || textOn(L.accent, '#000', '#fff') === '#000' ? '#0f172a' : '#ffffff';
          } else {
            ctx.fillStyle = L.ink;
          }
          ctx.fillText(clean, x, ly);
        } else {
          ctx.fillStyle = L.ink;
          ctx.fillText(l, centered ? cx : (design === 'magazine' ? x + 22 : x), ly);
        }
      });
      ctx.textAlign = 'left';
    } else if (p.kind === 'big') {
      ctx.font = `900 ${p.fit.size}px ${HEAD ?? FONT_DISPLAY}`;
      ctx.fillStyle = L.accent;
      ctx.textAlign = centered ? 'center' : 'left';
      const mt = ctx.measureText(p.fit.lines[0]);
      const asc = mt.actualBoundingBoxAscent || p.fit.size * 0.72;
      const desc = mt.actualBoundingBoxDescent || 0;
      ctx.fillText(p.fit.lines[0], centered ? cx : x - p.fit.size * 0.04, y + asc);
      ctx.textAlign = 'left';
      y += asc + desc + p.gap;
      continue;
    } else if (p.kind === 'month') {
      ctx.font = `800 ${p.size}px ${FONT}`;
      ctx.fillStyle = L.ink;
      ctx.textAlign = centered ? 'center' : 'left';
      ctx.fillText(p.text, centered ? cx : x, y + p.size * 0.86);
      ctx.textAlign = 'left';
    } else if (p.kind === 'bar') {
      if (design === 'minimal' || design === 'frame') {
        ctx.fillStyle = alpha(L.ink, 0.25);
        ctx.fillRect(centered ? cx - 60 : x, y + 3, 120, 2);
      } else if (design === 'ticket') {
        ctx.strokeStyle = alpha(L.ink, 0.25); ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + L.area.w, y + 4); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = L.bar;
        roundRect(ctx, centered ? cx - 60 : x, y, 120, 10, design === 'poster' ? 0 : 5);
        ctx.fill();
      }
    } else if (p.kind === 'line') {
      ctx.font = `600 ${p.fit.size}px ${FONT}`;
      ctx.fillStyle = L.muted;
      ctx.textAlign = centered ? 'center' : 'left';
      p.fit.lines.forEach((l, i) => ctx.fillText(l, centered ? cx : x, y + p.fit.size * (0.9 + i * 1.25)));
      ctx.textAlign = 'left';
    }
    y += m.heightOf(p) + p.gap;
  }
  return y;
}

/**
 * Draws one card of a post in one of the seven designs (`styleName`). `page`
 * = {index, total}; `scale` 1 for social, 6 for print (the same design, six
 * times the pixels).
 */
export async function drawEventPost(canvas, size, styleName, content, kit, colors, page = { index: 1, total: 1 }, scale = 1) {
  // Landscape: the design is laid out in the left W px; the side panel takes the rest.
  const side = SIDE[size] ?? 0;
  const [FW, H] = SIZES[size];
  const W = FW - side;
  canvas.width = FW * scale;
  canvas.height = H * scale;
  RES = scale;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const pal = paletteOf(colors);
  const g = grid(W, H, side);
  const design = POST_DESIGNS.includes(styleName) ? styleName : 'classic';
  if (design === 'blueprint') {
    useArt(content.artIndex ?? 0);
    await drawBlueprintPost(ctx, W, H, content, kit, pal, page, side, BLUEPRINT_TOOLS);
    return;
  }
  if (design === 'daylight') {
    await drawDaylightPost(ctx, W, H, content, kit, pal, page, side);
    return;
  }
  const L = layoutFor(design, g, pal);
  const [logo, brand] = await Promise.all([loadRemote(kit, kit.event.logo || kit.event.mark), brandLockup()]);
  useArt(content.artIndex ?? 0);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const cta = CTA[content.key] ?? 'Scan to open CampBuddy';

  // Where the words (and the body) go, measured first, anchored under the
  // header (or under the picture) the same way on every card: the site's
  // artwork then takes only the room left below them, never the room under words.
  const picture = isPicture(content);
  let box = picture ? pictureBox(g, L) : null;
  let top = picture ? box.y + box.h + (g.square ? 24 : 40) : L.area.y;
  let m = measureHero(ctx, content, g, kit, L.area.w, top, L.area.bottom, picture);
  // Words under a picture must end above the foot block: the picture gives way (it ran into the block on Magazine).
  const over = picture ? top + m.textH - L.area.bottom : 0;
  if (over > 0) {
    const cut = Math.min(over, box.h * 0.4);
    box = { ...box, h: box.h - cut };
    top -= cut;
    m = measureHero(ctx, content, g, kit, L.area.w, top, L.area.bottom, picture);
  }
  const bH = picture ? 0 : bodyHeight(content.body, H, m.room);
  const withBody = bH > 0 && m.room >= 100;
  const wordsBottom = top + m.textH + (withBody ? m.gap + bH : 0);
  const below = (art) => {
    if (art.showcase || art.x >= L.area.x + L.area.w || art.x + art.w <= L.area.x) return art;
    const y = Math.max(art.y, wordsBottom + (g.square ? 20 : 32));
    return { ...art, y, h: art.y + art.h - y, free: true };
  };

  // Ground, the artwork, then template-specific architecture (slanted banner, grid/ribbons, mat frame, ticket punch, split panel).
  ctx.fillStyle = L.bg;
  ctx.fillRect(0, 0, W, H);
  if (L.topBand) {
    // Classic slanted diagonal top banner
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, L.topBand - 26); ctx.lineTo(0, L.topBand + 22);
    ctx.closePath(); ctx.fillStyle = pal.primary; ctx.fill();
    ctx.strokeStyle = pal.secondary; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(0, L.topBand + 26); ctx.lineTo(W, L.topBand - 22); ctx.stroke();
  }
  if (L.design === 'poster') {
    // Swiss brutalist vertical grid rules + corner flash
    ctx.strokeStyle = alpha(pal.paper, 0.1);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(W * 0.5, 0); ctx.lineTo(W * 0.5, g.blockTop); ctx.stroke();
    ctx.fillStyle = pal.secondary;
    ctx.beginPath(); ctx.moveTo(W - 140, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 140); ctx.closePath(); ctx.fill();
  }
  if (L.split) {
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, 0, L.split, g.side ? H : g.blockTop);
    // Decorative translucent concentric geometry inside Split's left column
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, L.split, g.side ? H : g.blockTop); ctx.clip();
    ctx.strokeStyle = alpha(pal.secondary, 0.35);
    ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(L.split * 0.2, g.blockTop * 0.65, L.split * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = alpha(pal.paper, 0.08);
    ctx.beginPath(); ctx.arc(L.split * 0.85, g.blockTop * 0.35, L.split * 0.5, 0, Math.PI * 2); ctx.fill();
    // Vertical rotated event name along left spine
    ctx.save();
    ctx.translate(L.split * 0.5, g.blockTop * 0.62);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = alpha(pal.onPrimary, 0.55);
    ctx.font = `900 ${Math.min(36, Math.round(L.split * 0.14))}px ${HEAD ?? FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(kit.short || kit.event.name).toUpperCase(), 0, 12);
    ctx.restore();
    ctx.restore();
  }
  const artBox = L.panel || L.ticket ? L.art : below(L.art);
  if (artBox.h > 40) paintArtBackground(ctx, artBox, pal);
  if (L.panel) {
    ctx.save();
    ctx.shadowColor = alpha(pal.ink, 0.32); ctx.shadowBlur = 32; ctx.shadowOffsetY = 12;
    ctx.fillStyle = pal.paper;
    roundRect(ctx, L.panel.x, L.panel.y, L.panel.w, L.panel.h, 22);
    ctx.fill();
    ctx.restore();
    // Double museum border & architectural corner L-brackets
    ctx.strokeStyle = alpha(pal.primary, 0.25);
    ctx.lineWidth = 2;
    roundRect(ctx, L.panel.x + 14, L.panel.y + 14, L.panel.w - 28, L.panel.h - 28, 14);
    ctx.stroke();
    const bx0 = L.panel.x + 24, bx1 = L.panel.x + L.panel.w - 24, by0 = L.panel.y + 24, by1 = L.panel.y + L.panel.h - 24, arm = 22;
    ctx.strokeStyle = pal.secondary; ctx.lineWidth = 4;
    for (const [cx, cy, dx, dy] of [[bx0, by0, 1, 1], [bx1, by0, -1, 1], [bx0, by1, 1, -1], [bx1, by1, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * arm, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * arm); ctx.stroke();
    }
    // The site's artwork on the panel too, below its words.
    const inner = below({ x: L.panel.x, y: L.panel.y, w: L.panel.w, h: g.blockTop - L.panel.y, on: pal.paper });
    if (inner.h > 40) {
      ctx.save();
      roundRect(ctx, L.panel.x, L.panel.y, L.panel.w, L.panel.h, 22);
      ctx.clip();
      paintArtBackground(ctx, inner, pal);
      ctx.restore();
    }
  }
  if (L.ticket) {
    ctx.save();
    ctx.shadowColor = alpha(pal.ink, 0.45); ctx.shadowBlur = 38; ctx.shadowOffsetY = 14;
    ctx.fillStyle = pal.paper;
    roundRect(ctx, L.ticket.x, L.ticket.y, L.ticket.w, L.ticket.h, 36);
    ctx.fill();
    ctx.restore();
    // Top lanyard punch hole on the ticket pass
    ctx.fillStyle = pal.deep;
    roundRect(ctx, L.ticket.x + L.ticket.w / 2 - 42, L.ticket.y + 16, 84, 16, 8);
    ctx.fill();
    const inner = below({ x: L.ticket.x, y: L.ticket.y, w: L.ticket.w, h: g.blockTop - L.ticket.y, on: pal.paper });
    if (inner.h > 40) {
      ctx.save();
      roundRect(ctx, L.ticket.x, L.ticket.y, L.ticket.w, L.ticket.h, 36);
      ctx.clip();
      paintArtBackground(ctx, inner, pal);
      ctx.restore();
    }
  }
  if (L.frameLine) {
    // Minimal Swiss crosshair corners & ultra-clean thin 1.5px frame
    const frameH = (g.side ? H - 36 : H - 36) - 36;
    ctx.strokeStyle = alpha(pal.ink, 0.14);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, W - 72, frameH);
  }
  paintTop(ctx, g, L, pal, logo, content.kicker, page);

  if (picture) {
    await paintPicture(ctx, box, content, pal, Boolean(L.panel || L.ticket || L.split || L.frameLine), kit);
    useArt(content.artIndex ?? 0);
    paintWords(ctx, m, L.area.x, top, L);
  } else {
    const y = paintWords(ctx, m, L.area.x, top, L);
    if (withBody) await paintBody(ctx, content.body, L.area.x, y + m.gap, L.area.w, bH, pal, kit, H, L.ink, L.design);
    useArt(content.artIndex ?? 0);
  }
  paintBlock(ctx, g, L.block, pal, kit, brand, content.key, cta);
}

// ---- Daylight (21 Oct 2026, owner confirmed twice) -------------------------
//
// The default design, after the owner's thumbnail guideline (spec/25 →
// Daylight): light, calm, not cluttered. A base of Paper (off-white to white),
// Ink (the main colour almost black) or Gradient (main to deep at 135°); a
// faint dot grid, one or two soft glows, thin waves above the foot. The kicker
// is uppercase and tracked with a small wave mark; one to three words of the
// headline are highlighted (*marked* words, else the last word). People are
// circles with a ring and their full name under them. The foot is always the
// same: a card with the reason to scan and the QR, then the brand bar — two
// pills of one height, CampBuddy left, campbuddy.club right, nothing else.

/** The Daylight grid: header, the words' column, the QR card, the brand bar. */
function daylightGrid(W, H, side = 0) {
  const square = H < 1100;
  const tall = H >= 1900;
  // Landscape: the QR card and the brand bar move to the side column (paintDaylightSide).
  const barH = side ? 0 : Math.round(H * (square ? 0.13 : (tall ? 0.1 : 0.12)));
  const pillH = Math.round(Math.min(W, H) * (square ? 0.074 : 0.08));
  // Tall enough for a QR of 190 px or more (1 Dec 2026: the 158 px one didn't scan off a phone screen).
  const cardH = side ? 0 : Math.round(H * (square ? 0.215 : (tall ? 0.138 : 0.19)));
  const barTop = H - barH;
  const cardTop = side ? H - SAFE + 26 : barTop - cardH - (square ? 6 : 12);
  const logo = H < 700 ? { w: 150, h: 82 } : (square ? { w: 190, h: 104 } : { w: 230, h: 126 });
  const headerTop = SAFE - 12;
  return {
    W, H, square, tall, side, x: SAFE, w: W - 2 * SAFE, barH, barTop, pillH, cardH, cardTop, logo, headerTop,
    top: headerTop + logo.h + (H < 700 ? 24 : (square ? 34 : 54)),
    bottom: cardTop - (square ? 26 : 42),
  };
}

/** Paper for type-led posts, Ink for people and the place's photo, Gradient for the big dates and numbers. */
function daylightBase(content, pal) {
  if (['photos', 'session'].includes(content.body.type) || (ART.photo && PHOTO_POSTS.includes(content.key))) return 'ink';
  if (['save-the-date', 'countdown'].includes(content.key) && contrast(pal.primary, pal.paper) >= 4.5) return 'gradient';
  return 'paper';
}

/** The first colour of `list` that reads on every one of `grounds` (WCAG AA, 4.5:1), else the last. */
function readableOn(list, grounds) {
  return list.find((c) => grounds.every((g) => contrast(c, g) >= 4.5)) ?? list[list.length - 1];
}

/** Every colour a Daylight card uses, from the event's palette. */
function daylightColors(base, pal) {
  const white = mix(pal.paper, '#ffffff', 0.85);
  if (base === 'paper') {
    const accent = readableOn([pal.primary, mix(pal.primary, pal.ink, 0.3), pal.ink], [white, pal.paper]);
    return {
      base, dark: false, from: mix(pal.paper, '#ffffff', 0.25), to: white, ink: pal.ink, muted: readableOn([mix(pal.ink, white, 0.25), pal.ink], [white]),
      accent, hlFrom: accent, hlTo: readableOn([mix(pal.primary, pal.ink, 0.5), pal.ink], [white]),
      dot: pal.primary, glowA: pal.secondary, glowB: pal.primary, card: white, white,
    };
  }
  const from = base === 'gradient' ? pal.primary : mix(pal.primary, '#050b09', 0.8);
  const to = base === 'gradient' ? mix(pal.primary, pal.ink, 0.55) : mix(pal.primary, '#050b09', 0.9);
  const light = readableOn([pal.secondary, mix(pal.secondary, white, 0.45), mix(pal.primary, white, 0.7), white], [from, to]);
  return {
    base, dark: true, from, to, ink: white, muted: readableOn([mix(white, from, 0.2), white], [from, to]),
    accent: light, hlFrom: light, hlTo: light, dot: white, glowA: pal.secondary, glowB: light, card: alpha(white, 0.1), white,
  };
}

/** The ground: the base, two soft glows, the dot grid (the right half on Paper, all of it on dark). */
function paintDaylightGround(ctx, g, c) {
  const { W, H } = g;
  const grad = c.base === 'gradient' ? ctx.createLinearGradient(0, 0, W, H) : ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, c.from);
  grad.addColorStop(1, c.to);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  const glow = (x, y, r, color, a) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, alpha(color, a));
    rg.addColorStop(1, alpha(color, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  };
  const fx = g.effects ?? EFFECTS_ON;
  if (fx.glow) {
    glow(W * 0.94, H * 0.02, W * 0.75, c.glowA, c.dark ? 0.3 : 0.22);
    glow(W * 0.02, g.cardTop, W * 0.65, c.glowB, c.dark ? 0.16 : 0.1);
  }
  if (!fx.dots) return;
  ctx.fillStyle = alpha(c.dot, 0.12);
  for (let y = 13; y < g.barTop; y += 26) {
    for (let x = c.dark ? 13 : W / 2 + 13; x < W; x += 26) ctx.fillRect(x - 1, y - 1, 2, 2);
  }
}

/** Thin parallel waves above the foot, fading upward (the signature). */
function paintWaves(ctx, g, c, baseY) {
  if (!(g.effects ?? EFFECTS_ON).waves) return;
  const color = c.dark ? c.accent : c.accent;
  ctx.save();
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const y0 = baseY - i * 22;
    const amp = 12 + i * 3;
    const len = g.W / 1.4;
    ctx.strokeStyle = alpha(color, (c.dark ? 0.34 : 0.26) * (1 - i * 0.22));
    ctx.beginPath();
    for (let x = 0; x <= g.W; x += 10) {
      const y = y0 + Math.sin((x / len) * Math.PI * 2 + i * 0.9) * amp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The little hand-drawn wave (~) in front of a kicker. */
function waveMark(ctx, x, y, w, color) {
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

/** One line at the largest size that fits (a name is never split over two lines, nor cut). */
function fitOneLine(ctx, text, maxWidth, size, weight = 800, family = FONT, min = 12) {
  let s = size;
  for (; s > min; s -= 1) {
    ctx.font = `${weight} ${s}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
  }
  ctx.font = `${weight} ${s}px ${family}`;
  return s;
}

/** The kicker: wave mark, UPPERCASE, tracked 0.16em, in the accent. Returns its height. */
function paintKicker(ctx, text, x, y, maxWidth, size, color, align = 'left') {
  const words = String(text ?? '').toUpperCase();
  if (!words) return 0;
  const mark = Math.round(size * 1.3);
  ctx.save();
  try { ctx.letterSpacing = '0.16em'; } catch { /* older browsers: no tracking */ }
  const s = fitOneLine(ctx, words, maxWidth - mark - 14, size, 700, FONT, 18);
  const tw = ctx.measureText(words).width;
  const total = mark + 14 + tw;
  const left = align === 'center' ? x + (maxWidth - total) / 2 : x;
  waveMark(ctx, left, y + s * 0.5, mark, color);
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(words, left + mark + 14, y + s * 0.86);
  ctx.restore();
  return s;
}

/**
 * The headline's words and which are highlighted: words between *stars*, or,
 * with none marked, the last word (and the one before it when the last is short).
 */
export function headlineMarks(text) {
  const raw = String(text ?? '');
  const marked = /\*[^*\s][^*]*\*/.test(raw);
  const words = [];
  let inside = false;
  for (const token of raw.split(/\s+/).filter(Boolean)) {
    const clean = token.replace(/\*/g, '');
    const hl = marked && (inside || token.startsWith('*'));
    if ((token.match(/\*/g) ?? []).length % 2 === 1) inside = !inside;
    if (clean) words.push({ text: clean, hl });
  }
  if (!marked && words.length) {
    words[words.length - 1].hl = true;
    if (words.length > 2 && words[words.length - 1].text.replace(/\W/g, '').length <= 3) words[words.length - 2].hl = true;
  }
  return { plain: words.map((w) => w.text).join(' '), hl: words.map((w) => w.hl) };
}

/** A fitted headline, word by word: highlighted words in the main-to-deep gradient (Paper) or the light accent (dark). */
function paintHeadline(ctx, fit, hl, x, y, w, c, family, align = 'left', lineHeight = 1.04) {
  ctx.font = `800 ${fit.size}px ${family}`;
  const space = ctx.measureText(' ').width;
  let k = 0;
  fit.lines.forEach((line, i) => {
    const ly = y + fit.size * (0.86 + i * lineHeight);
    const words = line.split(' ').filter(Boolean);
    const width = ctx.measureText(line).width;
    let cx = align === 'center' ? x + (w - width) / 2 : x;
    for (const word of words) {
      const ww = ctx.measureText(word).width;
      if (hl[k] && !c.dark) {
        const gr = ctx.createLinearGradient(cx, ly - fit.size, cx + ww, ly);
        gr.addColorStop(0, c.hlFrom);
        gr.addColorStop(1, c.hlTo);
        ctx.fillStyle = gr;
      } else ctx.fillStyle = hl[k] ? c.accent : c.ink;
      ctx.fillText(word, cx, ly);
      cx += ww + space;
      k++;
    }
  });
  return fit.lines.length * fit.size * lineHeight;
}

/** The words of a Daylight card: kicker, headline (highlighted), then what measureHero gives (date, number, line). */
function daylightMeasure(ctx, content, g, kit, w, top, bottom, picture = false) {
  const marks = headlineMarks(content.headline);
  const m = measureHero(ctx, { ...content, headline: marks.plain }, g, kit, w, top, bottom, picture);
  const kSize = g.tall ? 32 : (g.square ? 24 : 26); // never under 24px on a card
  // Under a list, the list is the support: no line of its own (8 Nov 2026, creative brief §1).
  const listed = ['features', 'list', 'tables'].includes(content.body?.type);
  // Three text levels at most (creative brief §1): the line, the month and "days to go" join the kicker's
  // small level (within 15% of it), under the headline and the hero number.
  const small = Math.round(kSize * 1.15);
  const parts = m.parts.filter((p) => p.kind !== 'bar' && !(listed && p.kind === 'line')).map((p) => {
    if (p.kind === 'month') return { ...p, size: small };
    if (p.kind === 'line') return { ...p, fit: fitText(ctx, p.fit.lines.join(' '), w, small, 24, 2, 600) };
    return p;
  });
  if (content.kicker) parts.unshift({ kind: 'kicker', size: kSize, gap: g.square ? 16 : 24 });
  const heightOf = (p) => (p.kind === 'kicker' ? p.size : m.heightOf(p));
  const textH = parts.reduce((sum, p) => sum + heightOf(p) + p.gap, 0);
  return { ...m, parts, heightOf, textH, hl: marks.hl, room: bottom - top - textH - m.gap };
}

function paintDaylightWords(ctx, m, content, x, y, w, c, align = 'left') {
  for (const p of m.parts) {
    if (p.kind === 'kicker') paintKicker(ctx, content.kicker, x, y, w, p.size, c.accent, align);
    else if (p.kind === 'head') paintHeadline(ctx, p.fit, m.hl, x, y, w, c, HEAD ?? FONT_DISPLAY, align);
    else if (p.kind === 'big') {
      ctx.font = `900 ${p.fit.size}px ${HEAD ?? FONT_DISPLAY}`;
      const mt = ctx.measureText(p.fit.lines[0]);
      const asc = mt.actualBoundingBoxAscent || p.fit.size * 0.72;
      const desc = mt.actualBoundingBoxDescent || 0;
      if (c.dark) ctx.fillStyle = c.accent;
      else {
        const gr = ctx.createLinearGradient(x, y, x + mt.width, y + asc);
        gr.addColorStop(0, c.hlFrom);
        gr.addColorStop(1, c.hlTo);
        ctx.fillStyle = gr;
      }
      ctx.textAlign = 'left';
      ctx.fillText(p.fit.lines[0], align === 'center' ? x + (w - mt.width) / 2 : x - p.fit.size * 0.04, y + asc);
      y += asc + desc + p.gap;
      continue;
    } else if (p.kind === 'month') {
      ctx.save();
      try { ctx.letterSpacing = '0.08em'; } catch { /* no tracking */ }
      fitOneLine(ctx, p.text, w, p.size, 700, FONT);
      ctx.fillStyle = c.ink;
      const mw = ctx.measureText(p.text).width;
      ctx.fillText(p.text, align === 'center' ? x + (w - mw) / 2 : x, y + p.size * 0.86);
      ctx.restore();
    } else if (p.kind === 'line') {
      ctx.font = `500 ${p.fit.size}px ${FONT}`;
      ctx.fillStyle = c.muted;
      p.fit.lines.forEach((l, i) => {
        const lw = ctx.measureText(l).width;
        ctx.fillText(l, align === 'center' ? x + (w - lw) / 2 : x, y + p.fit.size * (0.9 + i * 1.25));
      });
    }
    y += m.heightOf(p) + p.gap;
  }
  return y;
}

/** The header: the event's logo (left), the page chip (right). */
function paintDaylightHeader(ctx, g, c, pal, logo, page) {
  ctx.save();
  ctx.shadowColor = alpha('#000000', c.dark ? 0.3 : 0.12);
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 12;
  logoTile(ctx, logo, g.x, g.headerTop, g.logo.w, g.logo.h, pal, 30);
  ctx.restore();
  if (page.total > 1) {
    const text = page.index === 1 ? `${page.index}/${page.total} · SWIPE →` : `${page.index}/${page.total}`;
    const h = g.square ? 48 : 56;
    pill(ctx, text, g.x + g.w, g.headerTop + (g.logo.h - h) / 2, { bg: c.dark ? alpha(c.white, 0.14) : alpha(pal.primary, 0.1), fg: c.dark ? c.white : c.accent, size: 24, height: h, pad: 22, align: 'right' });
  }
}

/** The card above the brand bar: why scan (two lines at most), "free…", the event, and the QR. */
function paintQrCard(ctx, g, c, pal, kit, qrContent, cta) {
  const { x, w } = g;
  const y = g.cardTop;
  const h = g.cardH;
  ctx.save();
  ctx.shadowColor = alpha('#000000', c.dark ? 0.35 : 0.13);
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = c.card;
  roundRect(ctx, x, y, w, h, 34);
  ctx.fill();
  ctx.restore();
  if (c.dark) {
    ctx.strokeStyle = alpha(c.white, 0.3);
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 34);
    ctx.stroke();
  }
  const pad = g.square ? 18 : 22;
  const qr = h - 2 * pad;
  const qx = x + w - pad - qr;
  drawQr(ctx, cardQr(kit, qrContent), qx, y + pad, qr, pal.ink, c.white);
  const tx = x + (g.square ? 28 : 36);
  const tw = qx - 28 - tx;
  const small = g.tall ? 28 : 24;
  // The event: on one line when it fits at 24 px or more; else the short name; else name, then dates, on two
  // lines (it shrank to 22 px for a long name like Thiruvananthapuram).
  ctx.font = `700 ${small}px ${FONT}`;
  const fits = (t) => ctx.measureText(t).width <= tw;
  const join = (...parts) => parts.filter(Boolean).join(' · ');
  const event = [join(kit.event.name, kit.event.dates), join(kit.short, kit.event.dates)].find(fits)
    ?? [kit.event.name, kit.event.dates].filter(Boolean);
  const eventLines = Array.isArray(event) ? event : [event];
  let ctaFit = fitText(ctx, cta, tw, g.tall ? 44 : (g.square ? 30 : 34), 24, 2, 700, FONT);
  const stack = () => ctaFit.lines.length * ctaFit.size * 1.12 + 12 + eventLines.length * small * 1.25;
  if (stack() > h - 24) ctaFit = fitText(ctx, cta, tw, 28, 24, 1, 700, FONT);
  let ty = y + (h - stack()) / 2;
  ctx.font = `700 ${ctaFit.size}px ${FONT}`;
  ctx.fillStyle = c.ink;
  ctaFit.lines.forEach((l, i) => ctx.fillText(l, tx, ty + ctaFit.size * (0.9 + i * 1.12)));
  ty += ctaFit.lines.length * ctaFit.size * 1.12 + 12;
  ctx.fillStyle = c.ink;
  eventLines.forEach((l, i) => {
    fitOneLine(ctx, l, tw, small, 700, FONT, 24);
    ctx.fillText(l, tx, ty + small + i * small * 1.25);
  });
}

/**
 * Landscape Daylight: the QR card stood up in the side column (the reason to scan, the event, the QR,
 * campbuddy.club) and the CampBuddy × WPSimplified pill under it — the foot of the other sizes.
 */
function paintDaylightSide(ctx, g, c, pal, kit, qrContent, cta, brand) {
  const big = g.side >= 500;
  const margin = big ? SAFE : 48;
  const x = g.W;
  const w = g.side - margin;
  const top = g.headerTop;
  const pillH = g.pillH;
  const h = g.H - margin - pillH - 16 - top;
  ctx.save();
  ctx.shadowColor = alpha('#000000', c.dark ? 0.35 : 0.13);
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = c.card;
  roundRect(ctx, x, top, w, h, 34);
  ctx.fill();
  ctx.restore();
  if (c.dark) {
    ctx.strokeStyle = alpha(c.white, 0.3);
    ctx.lineWidth = 2;
    roundRect(ctx, x, top, w, h, 34);
    ctx.stroke();
  }
  const pad = big ? 30 : 22;
  const tx = x + pad;
  const tw = w - 2 * pad;
  ctx.textAlign = 'left';
  let y = top + pad;
  const ctaFit = fitText(ctx, cta, tw, big ? 34 : 28, 24, 3, 700, FONT);
  ctx.font = `700 ${ctaFit.size}px ${FONT}`;
  ctx.fillStyle = c.ink;
  ctaFit.lines.forEach((l, i) => ctx.fillText(l, tx, y + ctaFit.size * (0.9 + i * 1.12)));
  y += ctaFit.lines.length * ctaFit.size * 1.12 + 10;
  const ev = fitText(ctx, [kit.event.name, kit.event.dates].filter(Boolean).join(' · '), tw, 24, 24, 2, 700, FONT);
  ctx.font = `700 ${ev.size}px ${FONT}`;
  ctx.fillStyle = c.muted;
  ev.lines.forEach((l, i) => ctx.fillText(l, tx, y + ev.size * (0.9 + i * 1.25)));
  y += ev.lines.length * ev.size * 1.25 + 14;
  // campbuddy.club at the foot of the card, the QR in the room between.
  const size = 24;
  const url = 'campbuddy.club';
  ctx.font = `600 ${size}px ${FONT}`;
  const uw = ctx.measureText(url).width + size + 10;
  const uy = top + h - pad;
  globe(ctx, x + (w - uw) / 2 + size / 2, uy - size * 0.36, size / 2, c.ink);
  ctx.fillStyle = c.ink;
  ctx.fillText(url, x + (w - uw) / 2 + size + 10, uy);
  const qr = Math.max(120, Math.min(tw, uy - size - 16 - y));
  drawQr(ctx, cardQr(kit, qrContent), x + (w - qr) / 2, y, qr, pal.ink, c.white);
  // The lockup pill, centred under the card.
  if (brand) {
    const mh = pillH * 0.56;
    const mw = mh * (brand.width / brand.height);
    const lw = Math.min(w, mw + pillH * 0.8);
    const px = x + (w - lw) / 2;
    const py = g.H - margin - pillH;
    ctx.save();
    ctx.shadowColor = alpha('#000000', 0.12); ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
    ctx.fillStyle = alpha(c.white, 0.94);
    roundRect(ctx, px, py, lw, pillH, pillH / 2);
    ctx.fill();
    ctx.restore();
    drawContain(ctx, brand, px + pillH * 0.4, py + (pillH - mh) / 2, lw - pillH * 0.8, mh);
  }
}

/** The globe icon of the address pill (the line icons' globe). */
function globe(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r / 5);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.45, r, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.stroke();
  ctx.restore();
}

/** The brand bar, the same on every card: CampBuddy × WPSimplified (left) and campbuddy.club (right), one height, one baseline. */
function paintBrandBar(ctx, g, c0, pal, brand) {
  // The light version on every base: CampBuddy's mark keeps its own colours (a white copy of it lost its detail).
  const c = { ...c0, dark: false };
  const h = g.pillH;
  const y = g.barTop + (g.barH - h) / 2;
  const fill = c.dark ? alpha('#0b1f1a', 0.66) : alpha(c.white, 0.94);
  const text = c.dark ? c.white : pal.ink;
  const shape = (px, pw) => {
    ctx.save();
    if (!c.dark) { ctx.shadowColor = alpha('#000000', 0.12); ctx.shadowBlur = 30; ctx.shadowOffsetY = 8; }
    ctx.fillStyle = fill;
    roundRect(ctx, px, y, pw, h, h / 2);
    ctx.fill();
    ctx.restore();
    if (c.dark) {
      ctx.strokeStyle = alpha(c.white, 0.35);
      ctx.lineWidth = 2;
      roundRect(ctx, px, y, pw, h, h / 2);
      ctx.stroke();
    }
  };
  // Left: the wordmark (white on a dark bar).
  const mark = brand ? (c.dark ? recolour(brand, c.white) ?? brand : brand) : null;
  const mh = h * 0.56;
  const mw = mark ? mh * (mark.width / mark.height) : 0;
  const lw = mark ? mw + h * 0.8 : h * 3;
  shape(g.x, lw);
  if (mark) ctx.drawImage(mark, g.x + (lw - mw) / 2, y + (h - mh) / 2, mw, mh);
  // Right: globe + address.
  const size = Math.round(h * 0.36);
  ctx.font = `600 ${size}px ${FONT}`;
  const url = 'campbuddy.club';
  const uw = ctx.measureText(url).width;
  const icon = h * 0.36;
  const rw = h * 0.4 + icon + 14 + uw + h * 0.4;
  const rx = g.x + g.w - rw;
  shape(rx, rw);
  globe(ctx, rx + h * 0.4 + icon / 2, y + h / 2, icon / 2, text);
  ctx.fillStyle = text;
  ctx.fillText(url, rx + h * 0.4 + icon + 14, y + h / 2 + size * 0.36);
}

/** People per Daylight card: up to three as cards, more as an even grid of portraits. */
function daylightPerPage(H) {
  // Two on the short landscape card (1200 x 627), so each name keeps 24px on one line.
  return H >= 1900 ? 8 : (H < 700 ? 2 : (H < 1100 ? 3 : 6));
}

/** A portrait: a circle with a ring, or a gradient circle with initials when there is no photo. */
function portrait(ctx, img, cx, cy, r, ring, ringColor, pal, name) {
  ctx.save();
  ctx.shadowColor = alpha('#000000', 0.25);
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = ringColor;
  ctx.beginPath(); ctx.arc(cx, cy, r + ring, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  if (img) drawCover(ctx, img, cx - r, cy - r, 2 * r, 2 * r, 0.3);
  else {
    const gr = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    gr.addColorStop(0, pal.primary);
    gr.addColorStop(1, mix(pal.primary, pal.ink, 0.5));
    ctx.fillStyle = gr;
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    ctx.fillStyle = textOn(pal.primary, pal.ink, mix(pal.paper, '#ffffff', 0.85));
    ctx.textAlign = 'center';
    ctx.font = `800 ${Math.round(r * 0.72)}px ${HEAD ?? FONT_DISPLAY}`;
    ctx.fillText(initials(name), cx, cy + r * 0.26);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

/** Name (one line, whole) and role (muted) centred under a portrait. Returns the height used. */
function nameAndRole(ctx, person, cx, y, w, size, c) {
  ctx.textAlign = 'center';
  const s = fitOneLine(ctx, person.name, w, size, 700, FONT, 14);
  ctx.fillStyle = c.ink;
  ctx.fillText(person.name, cx, y + s * 0.9);
  let used = s * 1.15;
  if (person.role) {
    const rs = fitOneLine(ctx, person.role, w, Math.max(24, Math.round(size * 0.72)), 500, FONT, 20);
    ctx.fillStyle = c.muted;
    ctx.fillText(person.role, cx, y + used + rs * 0.95);
    used += rs * 1.3;
  }
  ctx.textAlign = 'left';
  return used;
}

/** The people of a speakers or session card in `box`: one hero, two or three cards, or an even grid. */
async function paintDaylightPeople(ctx, box, people, c, pal, g, kit) {
  const list = people.length ? people : [];
  if (!list.length) return;
  const imgs = await Promise.all(list.map((p) => loadRemote(kit, p.photo)));
  const ring = g.square ? 6 : 9;
  const ringColor = c.dark ? c.accent : c.white;
  const n = list.length;
  if (n === 1) {
    const nameSize = g.tall ? 56 : (g.square ? 38 : 46);
    const textH = nameSize * 2.3;
    const r = Math.max(60, Math.min(box.w * 0.3, (box.h - textH - 30) / 2 - ring));
    const cy = box.y + ring + r;
    portrait(ctx, imgs[0], box.x + box.w / 2, cy, r, ring, ringColor, pal, list[0].name);
    nameAndRole(ctx, list[0], box.x + box.w / 2, cy + r + ring + 22, box.w, nameSize, c);
    return;
  }
  if (n <= 3) {
    const gap = 24;
    const cw = (box.w - gap * (n - 1)) / n;
    // The short landscape size: smaller portraits and less padding, so every name stays on its card.
    const short = g.H < 700;
    const nameSize = short ? 24 : (g.tall ? 40 : (g.square ? 28 : 32));
    const textH = nameSize * 2.2;
    const pad = short ? 36 : 70;
    const r = Math.max(short ? 28 : 44, Math.min(cw * 0.36, (box.h - 28 - textH - pad) / 2 - ring));
    // Room for the ±3° tilt, so a corner never touches the card below.
    const ch = Math.min(box.h - 28, 2 * (r + ring) + textH + pad);
    const cy0 = box.y + (box.h - ch) / 2;
    list.forEach((p, i) => {
      const cx0 = box.x + i * (cw + gap);
      ctx.save();
      // A small tilt (±3°) adds energy.
      ctx.translate(cx0 + cw / 2, cy0 + ch / 2);
      ctx.rotate(((i % 2 ? 1 : -1) * 3 * Math.PI) / 180);
      ctx.translate(-(cx0 + cw / 2), -(cy0 + ch / 2));
      ctx.save();
      ctx.shadowColor = alpha('#000000', c.dark ? 0.3 : 0.12);
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = c.dark ? alpha(c.white, 0.08) : c.white;
      roundRect(ctx, cx0, cy0, cw, ch, 32);
      ctx.fill();
      ctx.restore();
      const cy = cy0 + (short ? 14 : 30) + ring + r;
      portrait(ctx, imgs[i], cx0 + cw / 2, cy, r, ring, ringColor, pal, p.name);
      nameAndRole(ctx, p, cx0 + cw / 2, cy + r + ring + 18, cw - 28, nameSize, c);
      ctx.restore();
    });
    return;
  }
  // Four to ten: an even grid, every portrait the same size, the name under each.
  const nameSize = g.tall ? 34 : (g.square ? 24 : 28);
  const textH = nameSize * 2.2;
  let best = { cols: 2, r: 0 };
  for (let cols = 2; cols <= 4; cols++) {
    const rows = Math.ceil(n / cols);
    const r = Math.min((box.w / cols) * 0.36, (box.h / rows - textH - 24) / 2 - ring);
    if (r > best.r) best = { cols, r };
  }
  const { cols } = best;
  const r = Math.max(36, best.r);
  const rows = Math.ceil(n / cols);
  const cellW = box.w / cols;
  const cellH = Math.min(box.h / rows, 2 * (r + ring) + textH + 40);
  const y0 = box.y + (box.h - cellH * rows) / 2;
  list.forEach((p, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const x0 = box.x + (box.w - inRow * cellW) / 2;
    const cx = x0 + (i % cols) * cellW + cellW / 2;
    const cy = y0 + row * cellH + ring + r + 6;
    portrait(ctx, imgs[i], cx, cy, r, ring, ringColor, pal, p.name);
    nameAndRole(ctx, p, cx, cy + r + ring + 14, cellW - 20, nameSize, c);
  });
}

/** One Daylight card of a post. */
async function drawDaylightPost(ctx, W, H, content, kit, pal, page, side = 0) {
  const g = { ...daylightGrid(W, H, side), effects: { ...EFFECTS_ON, ...(content.effects ?? {}) } };
  const c = daylightColors(daylightBase(content, pal), pal);
  const [logo, brand] = await Promise.all([loadRemote(kit, kit.event.logo || kit.event.mark), brandLockup()]);
  useArt(content.artIndex ?? 0);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const cta = CTA[content.key] ?? 'Scan to open CampBuddy';
  paintDaylightGround(ctx, side ? { ...g, W: W + side } : g, c);

  const people = content.body.type === 'photos'
    ? content.body.people.map((p) => ({ name: p.name, photo: p.photo, role: p.role ?? null }))
    : (content.body.type === 'session' ? content.body.speakers.map((name, i) => ({ name, photo: content.body.photos?.[i] ?? null, role: null })) : null);
  const placePhoto = !people && ART.photo && PHOTO_POSTS.includes(content.key);
  if (placePhoto) {
    // The place's photo under a strong colour veil and a soft blur: the headline stays clearly readable.
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, g.cardTop + g.cardH / 2); ctx.clip();
    try { ctx.filter = 'blur(6px)'; } catch { /* no filter: the veil alone */ }
    drawCover(ctx, ART.photo, -20, -20, W + 40, g.cardTop + g.cardH / 2 + 40, 0.5);
    ctx.filter = 'none';
    const veil = ctx.createLinearGradient(0, 0, 0, g.cardTop + g.cardH / 2);
    veil.addColorStop(0, alpha(c.from, 0.78));
    veil.addColorStop(1, alpha(c.to, 0.96));
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  paintDaylightHeader(ctx, g, c, pal, logo, page);

  const m = daylightMeasure(ctx, content, g, kit, g.w, g.top, g.bottom, Boolean(people));
  let y = paintDaylightWords(ctx, m, content, g.x, g.top, g.w, c);
  if (people) {
    const box = { x: g.x, y: y + (g.square ? 26 : 44), w: g.w, h: g.bottom - y - (g.square ? 26 : 44) };
    paintWaves(ctx, g, c, g.cardTop + g.cardH * 0.3);
    await paintDaylightPeople(ctx, box, people, c, pal, g, kit);
  } else {
    // Three points at most: one idea, a few reasons (the caption keeps the rest).
    const body = content.body.type === 'features' ? { ...content.body, items: content.body.items.slice(0, 3) } : content.body;
    const bH = bodyHeight(body, H, m.room);
    const withBody = bH > 0 && m.room >= 100;
    if (withBody) {
      await paintBody(ctx, body, g.x, y + m.gap, g.w, bH, pal, kit, H, c.ink);
      y += m.gap + bH;
    }
    // The site's artwork, faint, only in the room left between the words and the foot.
    const free = g.cardTop - 24 - (y + 36);
    if (!placePhoto && free > 150) paintArtBackground(ctx, { x: 0, y: y + 36, w: W, h: free, on: c.dark ? c.to : c.white, free: true }, pal);
    paintWaves(ctx, g, c, g.cardTop + g.cardH * 0.3);
    useArt(content.artIndex ?? 0);
  }
  if (side) paintDaylightSide(ctx, g, c, pal, kit, content.key, cta, brand);
  else {
    paintQrCard(ctx, g, c, pal, kit, content.key, cta);
    paintBrandBar(ctx, g, c, pal, brand);
  }
}

/** A Daylight people card: the portrait, the role chip, the name, why they matter, the QR card, the brand bar. */
async function drawDaylightPerson(ctx, W, H, person, kit, pal, colors, side = 0) {
  const g = { ...daylightGrid(W, H, side), effects: { ...EFFECTS_ON, ...(person.effects ?? {}) } };
  const rc = roleColor(person, colors);
  const c = daylightColors('paper', { ...pal, secondary: rc });
  const [photo, brand, logo] = await Promise.all([loadRemote(kit, person.photo), brandLockup(), loadRemote(kit, kit.event.logo || kit.event.mark)]);
  useArt(person.artIndex ?? 0);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  paintDaylightGround(ctx, side ? { ...g, W: W + side } : g, c);
  paintDaylightHeader(ctx, g, c, pal, logo, { index: 1, total: 1 });
  const { roles, talk } = personLines(person);
  const kSize = g.tall ? 32 : (g.square ? 24 : 26); // never under 24px on a card
  const nameSize = g.tall ? 104 : (g.square ? 60 : 80);
  const lineSize = g.tall ? 38 : (g.square ? 26 : 30);
  const lineFit = talk ? fitText(ctx, talk, g.w, lineSize, 24, 3, 500, FONT) : null;
  // The roles line only when they have more than the one the kicker names.
  const moreRoles = (person.role_labels?.length ?? 0) > 1 ? roles : '';
  const textH = kSize + 22 + nameSize * 1.1 + (moreRoles ? lineSize * 1.5 : 0) + (lineFit ? lineFit.lines.length * lineFit.size * 1.25 + 10 : 0);
  const ring = g.square ? 8 : 10;
  const room = g.bottom - g.top - textH - 40;
  const r = Math.max(H < 700 ? 48 : 70, Math.min(g.w * (g.square ? 0.22 : 0.3), room / 2 - ring));
  const cy = g.top + ring + r;
  portrait(ctx, photo, W / 2, cy, r, ring, c.white, pal, person.name);
  let y = cy + r + ring + 40;
  y += paintKicker(ctx, personHeadline(person, kit), g.x, y, g.w, kSize, c.accent, 'center') + 22;
  // The full name on one line, the first name highlighted.
  const marks = headlineMarks(`*${String(person.name ?? '').trim().split(/\s+/)[0] ?? ''}* ${String(person.name ?? '').trim().split(/\s+/).slice(1).join(' ')}`.trim());
  const ns = fitOneLine(ctx, marks.plain, g.w, nameSize, 800, HEAD ?? FONT_DISPLAY, 24);
  y += paintHeadline(ctx, { lines: [marks.plain], size: ns }, marks.hl, g.x, y, g.w, c, HEAD ?? FONT_DISPLAY, 'center', 1.1);
  if (moreRoles) {
    ctx.textAlign = 'center';
    const rs = fitOneLine(ctx, moreRoles, g.w, lineSize, 600, FONT, 24);
    ctx.fillStyle = c.ink;
    ctx.fillText(moreRoles, W / 2, y + rs * 1.1);
    ctx.textAlign = 'left';
    y += lineSize * 1.5;
  }
  if (lineFit) {
    ctx.font = `500 ${lineFit.size}px ${FONT}`;
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'center';
    lineFit.lines.forEach((l, i) => ctx.fillText(l, W / 2, y + 10 + lineFit.size * (0.95 + i * 1.25)));
    ctx.textAlign = 'left';
  }
  paintWaves(ctx, g, c, g.cardTop + g.cardH * 0.3);
  const qrContent = `people-${String(person.roles?.[0] ?? 'camp-card').replace(/_/g, '-')}`;
  if (side) paintDaylightSide(ctx, g, c, pal, kit, qrContent, personCta(person, kit), brand);
  else {
    paintQrCard(ctx, g, c, pal, kit, qrContent, personCta(person, kit));
    paintBrandBar(ctx, g, c, pal, brand);
  }
}

// ---- People cards (social posts, not the attendee app's Camp Card) --------

/** The footer line of a people card: why the reader would look for this person, by role. */
export function personCta(person, kit) {
  // Always the whole name (owner, 24 Oct 2026): never only the first name.
  const name = String(person.name ?? '').trim().replace(/\s+/g, ' ') || 'them';
  const event = kit?.short ?? kit?.event?.name ?? 'WordCamp';
  switch (person.roles?.[0]) {
    case 'organizer': return `Say hi to ${name}, one of the people making ${event} happen`;
    case 'speaker': return person.talk ? `Save ${name}'s talk and get a reminder` : `Catch ${name} on stage at ${event}`;
    case 'volunteer': return `Thank ${name}, a volunteer at ${event}`;
    case 'sponsor': return `Visit ${name} at the sponsor booth`;
    case 'media_partner': return `Follow ${name}'s coverage of ${event}`;
    case 'microsponsor': return `Thank ${name} for backing ${event}`;
    case 'table_lead': return `Join ${name}'s table on Contributor Day`;
    default: return `Meet ${name} at ${event}`;
  }
}

export function personHeadline(person, kit) {
  const event = kit?.short ?? 'WordCamp';
  if (person.roles?.length) return `${person.role_labels[0]} at ${event}`;
  return `See you at ${event}`;
}

/** A tone of the brand for someone's first role (organizer: main, speaker: accent…). */
export function roleColor(person, colors) {
  const { primary, secondary, ink } = colors;
  const extras = colors.extras ?? [];
  // With the site's own colours, each role takes one of them.
  const fromSite = { volunteer: extras[0], sponsor: extras[1], media_partner: extras[2], microsponsor: extras[3], table_lead: extras[0] }[person.roles?.[0]];
  if (fromSite) return fromSite;
  switch (person.roles?.[0]) {
    case 'speaker': return secondary;
    case 'volunteer': return mix(primary, ink, 0.45);
    case 'sponsor': return mix(secondary, ink, 0.5);
    case 'media_partner': return mix(primary, secondary, 0.5);
    case 'microsponsor': return mix(secondary, primary, 0.3);
    case 'table_lead': return mix(primary, ink, 0.25);
    default: return primary;
  }
}

function personLines(person) {
  return {
    roles: person.role_labels?.length ? person.role_labels.join(' · ') : (person.card?.role ?? ''),
    talk: person.talk ? `“${person.talk}”` : (person.card?.askMeAbout ? `Ask me about ${person.card.askMeAbout}` : ''),
  };
}

export async function drawPersonCard(canvas, size, design, person, kit, colors, scale = 1) {
  // Landscape: the card in the left W px, the side panel (the foot block on its side) in the rest.
  const side = SIDE[size] ?? 0;
  const [FW, H] = SIZES[size];
  const W = FW - side;
  canvas.width = FW * scale;
  canvas.height = H * scale;
  RES = scale;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (design === 'blueprint') {
    useArt(person.artIndex ?? 0);
    await drawBlueprintPerson(ctx, W, H, person, kit, paletteOf(colors), side, BLUEPRINT_TOOLS);
    return;
  }
  if (design === 'daylight') {
    await drawDaylightPerson(ctx, W, H, person, kit, paletteOf(colors), colors, side);
    return;
  }
  const [photo, mark, brand, eventLogo] = await Promise.all([loadRemote(kit, person.photo), loadRemote(kit, kit.event.mark), brandLockup(), loadRemote(kit, kit.event.logo || kit.event.mark)]);
  useArt(person.artIndex ?? 0);
  // The WordCamp's logo, on every people card.
  const LW = H < 1100 ? 150 : 180;
  const LH = H < 1100 ? 84 : 100;
  const topLogo = (x) => { if (eventLogo) logoTile(ctx, eventLogo, x, SAFE - 22, LW, LH, paletteOf(colors), 18); };
  const pal = paletteOf(colors);
  const look = eventLook(kit.event.seed);
  const rc = roleColor(person, colors);
  const onRc = textOn(rc, pal.ink, pal.paper);
  const { roles, talk } = personLines(person);
  const tall = H >= 1900;
  const square = H < 1100;
  // The posts' grid: a block at the foot in the role's tone (why scan, the
  // event, the QR) — on the right side in landscape; the site's artwork large in each design's background.
  const g = grid(W, H, side);
  const cta = personCta(person, kit);
  const footLabel = personHeadline(person, kit);
  const qrContent = `people-${String(person.roles?.[0] ?? 'camp-card').replace(/_/g, '-')}`;
  const fTop = g.blockTop - 20;
  // Distinct footer architecture per people design
  const foot = (under, extra = {}) => {
    const color = extra.color ?? (under === rc ? mix(rc, pal.ink, 0.32) : rc);
    paintBlock(ctx, g, { color, ...extra }, pal, kit, brand, qrContent, cta, footLabel);
  };
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  if (design === 'polaroid') {
    // A tilted instant photo taped onto a wall in the role's tone.
    ctx.fillStyle = rc;
    ctx.fillRect(0, 0, W, H);
    const room = fTop - (SAFE + 80) - (talk && !square ? (tall ? 220 : 120) : 30);
    const ph = Math.min(room, tall ? 1000 : 900);
    const pw = ph - 150;
    const cx = W / 2;
    const cy = SAFE + 80 + 20 + ph / 2;
    // The site's artwork behind the photo, ending above the talk's words.
    paintArtBackground(ctx, { x: 0, y: 0, w: W, h: talk && !square ? cy + ph / 2 + 10 : g.blockTop, on: rc }, pal);
    topLogo(SAFE);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.04 * look.tilt);
    ctx.shadowColor = alpha(pal.ink, 0.4); ctx.shadowBlur = 36; ctx.shadowOffsetY = 16;
    ctx.fillStyle = pal.paper;
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    ctx.shadowColor = 'transparent';
    const inner = pw - 50;
    ctx.save(); ctx.beginPath(); ctx.rect(-inner / 2, -ph / 2 + 25, inner, inner); ctx.clip();
    if (photo) drawCover(ctx, photo, -inner / 2, -ph / 2 + 25, inner, inner, 0.3);
    else { ctx.fillStyle = pal.soft; ctx.fillRect(-inner / 2, -ph / 2 + 25, inner, inner); ctx.fillStyle = pal.primary; ctx.textAlign = 'center'; ctx.font = `900 ${Math.round(inner * 0.4)}px ${FONT}`; ctx.fillText(initials(person.name), 0, -ph / 2 + 25 + inner * 0.64); }
    ctx.restore();
    ctx.fillStyle = pal.ink;
    ctx.textAlign = 'center';
    // One line, or two (a long name on a small photo) rather than a font under 26px.
    // The name in the display face (Baloo 2, or the site's heading font), never a serif (brand §4).
    let n = fitText(ctx, person.name, inner, 56, 28, 1, 800, HEAD ?? FONT_DISPLAY);
    if (n.size < 28) n = fitText(ctx, person.name, inner, 34, 26, 2, 800, HEAD ?? FONT_DISPLAY);
    ctx.font = `800 ${n.size}px ${HEAD ?? FONT_DISPLAY}`;
    n.lines.forEach((line, i) => ctx.fillText(line, 0, ph / 2 - 66 - (n.lines.length - 1 - i) * n.size * 1.05));
    ctx.font = `700 24px ${FONT}`;
    ctx.fillStyle = rc;
    ctx.fillText(ellipsize(ctx, roles, inner), 0, ph / 2 - 28);
    ctx.fillStyle = alpha(pal.secondary, 0.75);
    ctx.save(); ctx.rotate(0.07 * look.tilt); ctx.fillRect(-90, -ph / 2 - 24, 180, 50); ctx.restore();
    ctx.restore();
    if (talk && !square) {
      ctx.fillStyle = onRc;
      ctx.textAlign = 'center';
      const t = fitText(ctx, talk, W - 2 * SAFE, tall ? 42 : 30, 24, tall ? 3 : 2, 700);
      const ty = cy + ph / 2 + (tall ? 90 : 60);
      t.lines.forEach((l, i) => ctx.fillText(l, W / 2, ty + i * t.size * 1.25));
      ctx.textAlign = 'left';
    }
    foot(rc);
    return;
  }

  if (design === 'badge') {
    // A conference badge on a lanyard.
    const wall = pal.soft;
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, W, H);
    paintArtBackground(ctx, { x: 0, y: 0, w: W, h: g.blockTop, on: wall }, pal);
    const bw = W * (square ? 0.56 : 0.66);
    const bh = (fTop - 30) - (SAFE + 70);
    const bx = (W - bw) / 2;
    const by = SAFE + 70;
    ctx.fillStyle = rc;
    ctx.beginPath(); ctx.moveTo(W / 2 - 60, 0); ctx.lineTo(W / 2 + 60, 0); ctx.lineTo(W / 2 + 30, by + 20); ctx.lineTo(W / 2 - 30, by + 20); ctx.closePath(); ctx.fill();
    if (ART.pattern) {
      ctx.save();
      ctx.beginPath(); ctx.moveTo(W / 2 - 60, 0); ctx.lineTo(W / 2 + 60, 0); ctx.lineTo(W / 2 + 30, by + 20); ctx.lineTo(W / 2 - 30, by + 20); ctx.closePath(); ctx.clip();
      fillWithPattern(ctx, ART.pattern, onRc, W / 2 - 60, 0, 120, by + 20, 60, 0.35);
      ctx.restore();
    }
    ctx.fillStyle = alpha(pal.ink, 0.45);
    roundRect(ctx, W / 2 - 42, by - 16, 84, 46, 12); ctx.fill();
    ctx.save();
    ctx.shadowColor = alpha(pal.ink, 0.25); ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    ctx.fillStyle = pal.paper;
    roundRect(ctx, bx, by, bw, bh, 32); ctx.fill();
    ctx.restore();
    ctx.save(); roundRect(ctx, bx, by, bw, bh, 32); ctx.clip();
    ctx.fillStyle = pal.primary; ctx.fillRect(bx, by, bw, square ? 100 : 130);
    const hh = square ? 100 : 130;
    const lw = Math.min(bw * 0.36, 170);
    if (eventLogo) logoTile(ctx, eventLogo, bx + 22, by + (hh - (hh - 36)) / 2, lw, hh - 36, pal, 14);
    ctx.fillStyle = pal.onPrimary;
    const ev = fitText(ctx, kit.event.name, bw - lw - 66, 30, 24, 2, 800);
    ev.lines.forEach((l, i) => ctx.fillText(l, bx + lw + 44, by + hh / 2 + ev.size * 0.35 + (i - (ev.lines.length - 1) / 2) * ev.size * 1.1));
    const bandH = square ? 80 : 110;
    ctx.fillStyle = rc; ctx.fillRect(bx, by + bh - bandH, bw, bandH);
    ctx.fillStyle = onRc; ctx.textAlign = 'center';
    const rl = fitText(ctx, (person.role_labels?.[0] ?? 'Attendee').toUpperCase(), bw - 50, tall ? 56 : (square ? 36 : 46), 24, 1, 900);
    ctx.fillText(rl.lines[0], bx + bw / 2, by + bh - bandH / 2 + rl.size * 0.35);
    ctx.restore();
    ctx.fillStyle = wall;
    roundRect(ctx, W / 2 - 46, by + 16, 92, 20, 10); ctx.fill();
    const inner = bh - (square ? 100 : 130) - bandH;
    // The name is measured first, so a two-line name never runs into the role band: the photo gives way.
    const n = fitText(ctx, person.name, bw - 70, tall ? 84 : (square ? 46 : 64), 26, 1, 900);
    const nameH = n.lines.length * n.size * 1.06 + 14;
    const r = Math.max(40, Math.min(bw * (tall ? 0.34 : 0.26), inner * (talk ? 0.26 : 0.3), (inner - 26 - nameH - 22 - 8) / 2));
    const cy = by + (square ? 100 : 130) + 26 + r;
    circlePhoto(ctx, photo, W / 2, cy, r, 8, rc, pal.soft, pal.primary, person.name);
    ctx.fillStyle = pal.ink; ctx.textAlign = 'center';
    ctx.font = `900 ${n.size}px ${FONT}`;
    let y = cy + r + 14;
    n.lines.forEach((l) => { y += n.size; ctx.fillText(l, W / 2, y); y += n.size * 0.06; });
    const room = by + bh - bandH - 16 - y;
    if (talk && room > 40) {
      ctx.fillStyle = alpha(pal.ink, 0.75);
      const t = fitText(ctx, talk, bw - 90, tall ? 36 : 26, 24, Math.max(1, Math.min(3, Math.floor(room / 36))), 600);
      y += 8;
      t.lines.forEach((l) => { y += t.size * 1.2; ctx.fillText(l, W / 2, y); });
    }
    ctx.textAlign = 'left';
    foot(wall, { framed: true, color: mix(pal.paper, pal.ink, 0.06), x0: SAFE, x1: W - SAFE, bottom: H - 20, line: true });
    return;
  }

  if (design === 'spotlight') {
    // Dramatic dark concert stage: glowing radial beam from top-center behind a sharp duotone/color hero portrait.
    const small = tall ? 34 : (square ? 24 : 28);
    const subText = [roles, talk].filter(Boolean).join('  ·  ');
    const subFit = subText ? fitText(ctx, subText, W - 2 * SAFE, small, 24, 2, 700, FONT) : null;
    const bandH = (square ? 150 : (tall ? 270 : 210)) + (subFit && subFit.lines.length > 1 ? Math.round(subFit.size * 1.2) : 0);
    const bandTop = g.blockTop - bandH;
    const dark = mix(pal.ink, rc, 0.18);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, W, bandTop);
    // Stage spotlight cone glowing behind subject
    const beam = ctx.createRadialGradient(W / 2, bandTop * 0.28, 30, W / 2, bandTop * 0.45, Math.max(W, bandTop) * 0.72);
    beam.addColorStop(0, alpha(pal.secondary, 0.48));
    beam.addColorStop(0.55, alpha(rc, 0.25));
    beam.addColorStop(1, alpha(dark, 0));
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, W, bandTop);
    // Oversized faded background name watermark
    ctx.save();
    ctx.fillStyle = alpha(pal.paper, 0.06);
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(W * 0.16)}px ${HEAD ?? FONT_DISPLAY}`;
    ctx.fillText(String(person.name).split(' ')[0].toUpperCase(), W / 2, bandTop * 0.46);
    ctx.restore();

    const tone = photo ? duotone(photo, dark, mix(pal.paper, pal.secondary, 0.22)) : null;
    if (tone) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      drawCover(ctx, tone, 0, 0, W, bandTop, 0.25);
      ctx.restore();
    } else {
      ctx.fillStyle = pal.paper; ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(bandTop * 0.3)}px ${HEAD ?? FONT_DISPLAY}`;
      ctx.fillText(initials(person.name), W / 2, bandTop * 0.58);
      ctx.textAlign = 'left';
    }
    if (!tone) paintArtBackground(ctx, { x: 0, y: bandTop * 0.64, w: W, h: bandTop * 0.36, on: dark }, pal);
    const logo = await loadRemote(kit, kit.event.logo || kit.event.mark);
    if (logo) logoTile(ctx, logo, W - SAFE - (square ? 150 : 180), SAFE - 22, square ? 150 : 180, square ? 84 : 100, pal, 0);
    // Bold angled stage neon slash & name band
    ctx.fillStyle = rc;
    ctx.fillRect(0, bandTop, W, bandH);
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(0, bandTop - 8, W, 8);
    ctx.fillStyle = onRc;
    const n = fitText(ctx, person.name.toUpperCase(), W - 2 * SAFE, tall ? 104 : (square ? 56 : 76), 30, 1, 900, HEAD ?? FONT_DISPLAY);
    ctx.font = `900 ${n.size}px ${HEAD ?? FONT_DISPLAY}`;
    let y = bandTop + (square ? 28 : 44) + n.size * 0.86;
    ctx.fillText(n.lines[0], SAFE, y);
    if (subFit) {
      ctx.font = `700 ${subFit.size}px ${FONT}`;
      ctx.fillStyle = alpha(onRc, 0.9);
      subFit.lines.forEach((line, i) => ctx.fillText(line, SAFE, y + subFit.size + (square ? 12 : 20) + i * subFit.size * 1.2));
    }
    foot(rc, { sharp: true, color: mix(dark, pal.ink, 0.45) });
    return;
  }

  if (design === 'arch') {
    // Architectural jharokha doorway with concentric scalloped rings & centered editorial divider
    ctx.fillStyle = pal.paper;
    ctx.fillRect(0, 0, W, H);
    const logo = await loadRemote(kit, kit.event.logo || kit.event.mark);
    const n = fitText(ctx, person.name, W - 2 * SAFE, tall ? 104 : (square ? 56 : 76), 30, 1, 800, HEAD ?? FONT_DISPLAY);
    const nameH = n.lines.length * n.size * 1.04;
    const small = tall ? 34 : (square ? 24 : 28);
    const talkFit = talk ? fitText(ctx, talk, W - 2 * SAFE, Math.max(24, small - 2), 24, 2, 600) : null;
    const talkLines = talkFit && talkFit.size >= 24 ? talkFit : null;
    const textH = nameH + small * 1.8 + (talkLines ? small * 0.4 + talkLines.lines.length * talkLines.size * 1.25 : 0) + 30;
    const top = SAFE + (square ? 90 : 120);
    const room = fTop - top - textH - 24;
    const aw = Math.min(W * (square ? 0.44 : 0.58), room / 1.3);
    const ah = aw * 1.3;
    const ax = (W - aw) / 2;
    const arch = (inset) => {
      const x = ax - inset;
      const w = aw + 2 * inset;
      const yTop = top - inset;
      const r = w / 2;
      ctx.beginPath();
      ctx.moveTo(x, top + ah + inset);
      ctx.lineTo(x, yTop + r);
      ctx.arc(x + r, yTop + r, r, Math.PI, 0);
      ctx.lineTo(x + w, top + ah + inset);
      ctx.closePath();
    };
    paintArtBackground(ctx, { x: 0, y: 0, w: W, h: top + ah + 22, on: pal.paper }, pal);
    if (logo) logoTile(ctx, logo, SAFE, SAFE - 22, square ? 150 : 180, square ? 84 : 100, pal, 18);
    // Concentric dashed decorative outer halo
    ctx.save();
    ctx.strokeStyle = alpha(pal.secondary, 0.7);
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    arch(34); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.fillStyle = rc;
    arch(20); ctx.fill();
    ctx.fillStyle = pal.paper;
    arch(10); ctx.fill();
    ctx.save();
    arch(0); ctx.clip();
    if (photo) drawCover(ctx, photo, ax, top, aw, ah, 0.3);
    else {
      ctx.fillStyle = pal.soft; ctx.fillRect(ax, top, aw, ah);
      ctx.fillStyle = rc; ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(aw * 0.36)}px ${HEAD ?? FONT_DISPLAY}`;
      ctx.fillText(initials(person.name), W / 2, top + ah * 0.6);
      ctx.textAlign = 'left';
    }
    ctx.restore();
    let y = top + ah + 22 + (square ? 30 : 50);
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.ink;
    ctx.font = `800 ${n.size}px ${HEAD ?? FONT_DISPLAY}`;
    n.lines.forEach((l) => { y += n.size * 0.86; ctx.fillText(l, W / 2, y); y += n.size * 0.18; });
    ctx.font = `800 ${small}px ${FONT}`;
    ctx.fillStyle = rc;
    if (roles) {
      y += small * 1.3;
      const roleTxt = ellipsize(ctx, roles.toUpperCase(), W - 2 * SAFE - 80);
      const rw = ctx.measureText(roleTxt).width;
      ctx.fillStyle = alpha(rc, 0.35);
      ctx.fillRect(W / 2 - rw / 2 - 48, y - small * 0.32, 34, 2);
      ctx.fillRect(W / 2 + rw / 2 + 14, y - small * 0.32, 34, 2);
      ctx.fillStyle = rc;
      ctx.fillText(roleTxt, W / 2, y);
    }
    if (talkLines) {
      ctx.font = `600 ${talkLines.size}px ${FONT}`;
      ctx.fillStyle = alpha(pal.ink, 0.78);
      y += small * 0.4;
      talkLines.lines.forEach((line) => { y += talkLines.size * 1.25; ctx.fillText(line, W / 2, y); });
    }
    ctx.textAlign = 'left';
    foot(pal.paper, { framed: true, color: mix(pal.paper, pal.ink, 0.05), x0: SAFE - 16, x1: W - SAFE + 16, bottom: H - 16, line: true });
    return;
  }

  if (design === 'split') {
    // Left/Right 46/54 vertical editorial split on Square/Portrait (Photo full-height left, Typography + integrated QR right).
    if (!g.side) {
      const splitX = Math.round(W * 0.46);
      const logo = await loadRemote(kit, kit.event.logo || kit.event.mark);
      // Left 46%: Edge-to-edge full height portrait photo
      if (photo) drawCover(ctx, photo, 0, 0, splitX, H, 0.25);
      else {
        ctx.fillStyle = rc; ctx.fillRect(0, 0, splitX, H);
        if (ART.pattern) fillWithPattern(ctx, ART.pattern, onRc, 0, 0, splitX, H, 160, 0.14);
        ctx.fillStyle = onRc; ctx.textAlign = 'center';
        ctx.font = `900 ${Math.round(splitX * 0.38)}px ${HEAD ?? FONT_DISPLAY}`;
        ctx.fillText(initials(person.name), splitX / 2, H * 0.52);
        ctx.textAlign = 'left';
      }
      // Subtle vertical accent bar separating photo & editorial column
      ctx.fillStyle = rc;
      ctx.fillRect(splitX - 10, 0, 10, H);
      if (logo) logoTile(ctx, logo, SAFE - 12, SAFE - 22, square ? 140 : 170, square ? 78 : 94, pal, 16);

      // Right 54%: Paper editorial column + bottom QR dock
      const rx = splitX + 36;
      const rw = W - rx - SAFE;
      ctx.fillStyle = pal.paper;
      ctx.fillRect(splitX, 0, W - splitX, H);
      paintArtBackground(ctx, { x: splitX, y: 0, w: W - splitX, h: H, on: pal.paper, corner: true }, pal);

      // Role pill at top-right column
      let y = SAFE;
      if (roles) {
        y += pill(ctx, roles.toUpperCase(), rx, y, { bg: rc, fg: onRc, size: 24, height: 48, pad: 22 }) ? 48 + 30 : 0;
      }
      // Giant stacked name
      ctx.fillStyle = pal.ink;
      const nm = fitText(ctx, person.name, rw, tall ? 92 : (square ? 58 : 74), 30, 3, 900, HEAD ?? FONT_DISPLAY);
      ctx.font = `900 ${nm.size}px ${HEAD ?? FONT_DISPLAY}`;
      nm.lines.forEach((l) => { y += nm.size * 0.96; ctx.fillText(l, rx, y); y += nm.size * 0.08; });
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(rx, y + 14, 96, 8);
      y += 46;

      // QR + brand lockup docked cleanly at bottom-right
      const qr = Math.min(rw * 0.52, square ? 175 : (tall ? 230 : 200));
      const chipH = 44;
      const dockBottom = H - SAFE;
      const qy = dockBottom - qr - chipH - 12;
      const small = tall ? 28 : 24;
      const talkRoom = qy - 28 - y - 54;
      if (talk && talkRoom > 36) {
        ctx.fillStyle = alpha(pal.ink, 0.8);
        const tf = fitText(ctx, talk, rw, small + 4, 24, Math.max(1, Math.min(3, Math.floor(talkRoom / (small * 1.3)))), 600, FONT);
        tf.lines.forEach((l) => { y += tf.size * 1.25; ctx.fillText(l, rx, y); });
      } else if (cta && talkRoom > 36) {
        ctx.fillStyle = alpha(pal.ink, 0.78);
        const cf = fitText(ctx, cta, rw, small, 24, 2, 600, FONT);
        cf.lines.forEach((l) => { y += cf.size * 1.25; ctx.fillText(l, rx, y); });
      }

      drawQr(ctx, cardQr(kit, qrContent), rx, qy, qr, pal.ink, '#ffffff');
      ctx.fillStyle = mix(pal.paper, pal.ink, 0.06);
      roundRect(ctx, rx, qy + qr + 10, qr, chipH, 10); ctx.fill();
      if (brand) drawContain(ctx, brand, rx + 8, qy + qr + 16, qr - 16, chipH - 12);

      // Event & hashtag vertical info right of QR
      const tx = rx + qr + 22;
      const tw = W - SAFE - tx;
      if (tw > 80) {
        ctx.fillStyle = pal.ink;
        const ev = fitText(ctx, kit.event.name, tw, 24, 24, 3, 800, FONT);
        let ey = qy + 24;
        ev.lines.forEach((l) => { ctx.fillText(l, tx, ey); ey += 28; });
        ctx.fillStyle = rc;
        ctx.font = `700 24px ${FONT}`;
        if (kit.event.dates) ctx.fillText(ellipsize(ctx, kit.event.dates, tw), tx, ey + 6);
      }
      return;
    }
    // Landscape falls through to wide photo + band + side panel
    const ph = H - (H < 700 ? 150 : 180);
    const logo = await loadRemote(kit, kit.event.logo || kit.event.mark);
    if (photo) drawCover(ctx, photo, 0, 0, W, ph, 0.25);
    else {
      ctx.fillStyle = pal.soft; ctx.fillRect(0, 0, W, ph);
      if (ART.pattern) fillWithPattern(ctx, ART.pattern, rc, 0, 0, W, ph, 180, 0.12);
      ctx.fillStyle = rc; ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(ph * 0.34)}px ${HEAD ?? FONT_DISPLAY}`;
      ctx.fillText(initials(person.name), W / 2, ph * 0.5);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = rc; ctx.fillRect(0, ph, W, H - ph);
    if (logo) logoTile(ctx, logo, W - SAFE - 150, SAFE - 22, 150, 84, pal, 18);
    const bandH = H - ph;
    const nm = fitText(ctx, person.name, W - 2 * SAFE, 52, 30, 1, 900, HEAD ?? FONT_DISPLAY);
    ctx.font = `900 ${nm.size}px ${HEAD ?? FONT_DISPLAY}`;
    ctx.fillStyle = onRc;
    ctx.fillText(nm.lines[0], SAFE, ph + bandH / 2 + 10);
    foot(rc);
    return;
  }

  if (design === 'minimal') {
    // Pure Swiss gallery layout: sharp 0px square photo, huge asymmetrical bold name, 2px rules, bare paper footer.
    const paper = mix(pal.paper, '#ffffff', 0.55);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = alpha(pal.ink, 0.14);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    const photoSize = tall ? 380 : (square ? 210 : 270);
    const px = SAFE + 20, py = SAFE + 16;
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, photoSize, photoSize); ctx.clip();
    if (photo) drawCover(ctx, photo, px, py, photoSize, photoSize, 0.28);
    else {
      ctx.fillStyle = pal.soft; ctx.fillRect(px, py, photoSize, photoSize);
      ctx.fillStyle = pal.ink; ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(photoSize * 0.36)}px ${HEAD ?? FONT_DISPLAY}`;
      ctx.fillText(initials(person.name), px + photoSize / 2, py + photoSize * 0.62);
      ctx.textAlign = 'left';
    }
    ctx.restore();
    ctx.fillStyle = rc;
    ctx.fillRect(px, py + photoSize, photoSize, 8);
    topLogo(W - SAFE - 20 - LW);

    let y = py + photoSize + (tall ? 150 : (square ? 68 : 96));
    ctx.fillStyle = pal.ink;
    const n = fitText(ctx, person.name, W - 2 * SAFE - 40, tall ? 136 : (square ? 74 : 96), 38, 2, 800, HEAD ?? FONT_DISPLAY);
    ctx.font = `800 ${n.size}px ${HEAD ?? FONT_DISPLAY}`;
    n.lines.forEach((l) => { ctx.fillText(l, SAFE + 20, y); y += n.size * 1.02; });
    ctx.fillStyle = alpha(pal.ink, 0.22); ctx.fillRect(SAFE + 20, y + 4, 140, 2);
    y += 52;
    ctx.font = `700 28px ${FONT}`; ctx.fillStyle = rc;
    if (roles) { ctx.fillText(ellipsize(ctx, roles.toUpperCase(), W - 2 * SAFE - 40), SAFE + 20, y); y += 48; }
    const room = fTop - 30 - y;
    if (talk && room > 40) {
      const t = fitText(ctx, talk, W - 2 * SAFE - 40, tall ? 40 : 30, 24, Math.max(1, Math.min(3, Math.floor(room / 40))), 500, FONT);
      ctx.font = `500 ${t.size}px ${FONT}`; ctx.fillStyle = alpha(pal.ink, 0.78);
      t.lines.forEach((l) => { ctx.fillText(l, SAFE + 20, y); y += t.size * 1.3; });
    }
    foot(paper, { color: paper, line: true });
    return;
  }

  // Classic: slanted color crest, double concentric orbit ring around circular photo, name + elevated talk card below.
  const top = fTop * (square ? 0.46 : 0.44);
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, W, H);
  const s = look.tilt * 56;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, top - s); ctx.lineTo(0, top + s); ctx.closePath();
  ctx.fillStyle = rc; ctx.fill(); ctx.clip();
  if (ART.illustration || ART.pattern) paintArtBackground(ctx, { x: 0, y: 0, w: W, h: top + Math.abs(s), on: rc }, pal);
  else drawMotif(ctx, look.motif, SAFE, SAFE + 70, 260, 150, alpha(pal.paper, 0.3), alpha(pal.secondary, 0.8), seeded(kit.event.seed));
  ctx.restore();
  topLogo(SAFE);
  ctx.strokeStyle = rc === pal.secondary ? pal.primary : pal.secondary;
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(0, top + s + 16); ctx.lineTo(W, top - s + 16); ctx.stroke();
  const r = tall ? 280 : (square ? 150 : 205);
  const cy = top - (square ? 24 : 16);
  // Concentric orbit ring behind circular photo
  ctx.strokeStyle = alpha(pal.secondary, 0.55); ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(W / 2, cy, r + 24, 0, Math.PI * 2); ctx.stroke();
  circlePhoto(ctx, photo, W / 2, cy, r, 14, pal.paper, pal.soft, pal.primary, person.name);
  let y = cy + r + (square ? 68 : (tall ? 140 : 94));
  ctx.fillStyle = pal.ink; ctx.textAlign = 'center';
  const name = fitText(ctx, person.name, W - 2 * SAFE, square ? 58 : (tall ? 96 : 76), 34, 1, 900);
  name.lines.forEach((l) => { ctx.fillText(l, W / 2, y); y += name.size * 1.1; });
  ctx.fillStyle = mix(rc, pal.ink, 0.2);
  ctx.font = `800 30px ${FONT}`;
  if (roles) { ctx.fillText(ellipsize(ctx, roles, W - 2 * SAFE), W / 2, y + 2); y += 52; }
  const room = fTop - 30 - y;
  if (talk && room > 56) {
    const t = fitText(ctx, talk, W - 2 * SAFE - 80, tall ? 44 : 32, 24, Math.max(1, Math.min(3, Math.floor((room - 24) / 44))), 500);
    const boxH = t.lines.length * t.size * 1.3 + 28;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, SAFE + 20, y - t.size * 0.85 - 12, W - 2 * SAFE - 40, boxH, 16); ctx.fill();
    ctx.strokeStyle = alpha(pal.ink, 0.1); ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = pal.ink;
    t.lines.forEach((l) => { ctx.fillText(l, W / 2, y); y += t.size * 1.3; });
  }
  ctx.textAlign = 'left';
  if (g.blockTop - y > 80) paintArtBackground(ctx, { x: 0, y: y + 10, w: W, h: g.blockTop - y - 10, on: pal.paper, free: true }, pal);
  foot(pal.paper, { slanted: true, color: rc });
}

// ---- On screen ------------------------------------------------------------

const REVEAL_MS = 260;
const revealing = new WeakMap();

/**
 * Shows a card drawn off screen (`next`, every picture already in) on the studio's canvas: it fades
 * in over the card on show, so every edit replays the card without a blank or half-drawn moment.
 * Instant when the viewer asks for less motion.
 */
function reveal(canvas, next) {
  cancelAnimationFrame(revealing.get(canvas) ?? 0);
  let old = null;
  if (canvas.dataset.shown && canvas.width === next.width && canvas.height === next.height) {
    old = document.createElement('canvas');
    old.width = canvas.width;
    old.height = canvas.height;
    old.getContext('2d').drawImage(canvas, 0, 0);
  }
  canvas.width = next.width;
  canvas.height = next.height;
  canvas.dataset.shown = '1';
  delete canvas.dataset.drawing;
  const ctx = canvas.getContext('2d');
  const frame = (p) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (old && p < 1) ctx.drawImage(old, 0, 0);
    ctx.globalAlpha = p;
    ctx.drawImage(next, 0, 0);
    ctx.globalAlpha = 1;
  };
  if (!canvas.isConnected || canvas.offsetParent === null || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    frame(1);
    return;
  }
  const t0 = performance.now();
  const tick = () => {
    const p = Math.min(1, (performance.now() - t0) / REVEAL_MS);
    frame(1 - (1 - p) ** 3);
    if (p < 1) revealing.set(canvas, requestAnimationFrame(tick));
    else revealing.delete(canvas);
  };
  tick();
}

/** A studio canvas before its first card: the card's own shape, pulsing gently (app.css) until it is drawn. */
function awaitFirst(canvas, size) {
  if (canvas.dataset.shown) return;
  const [w, h] = SIZES[size] ?? SIZES['1080x1350'];
  canvas.width = w;
  canvas.height = h;
  canvas.dataset.drawing = '1';
}

// ---- Files ----------------------------------------------------------------

async function canvasBlob(canvas, quality = 'social') {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return withPngDpi(blob, (QUALITY[quality] ?? QUALITY.social).dpi);
}

function save(blob, filename) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}

export function slugify(text) {
  return String(text ?? '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'post';
}

/** `caption`: the captions (social-captions.js) or one text. X gets its own (cut only if an edit made it too long). */
export function shareLinks(caption, site) {
  const set = asCaptions(caption);
  const text = xLength(set.x) > 280 ? `${set.x.slice(0, 267)}…` : set.x;
  return [
    ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(site)}`],
    ['X', `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(site)}`],
    ['WhatsApp', `https://wa.me/?text=${encodeURIComponent(set.linkedin)}`],
  ];
}

/** A Copy button that says which network it copies for, and follows the caption boxes' choice. */
function copyButtonFollows(btn) {
  if (!btn) return;
  const label = () => {
    // A button taken off the page (another person picked) stops listening.
    if (!btn.isConnected && btn.dataset.followed) document.removeEventListener('caption:network', label);
    else if (!btn.disabled) btn.textContent = `Copy for ${networkLabel()}`;
  };
  label();
  btn.dataset.followed = '1';
  document.addEventListener('caption:network', label);
}

async function copy(text, btn) {
  const label = btn.textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copied ✓';
  } catch {
    btn.textContent = 'Select and copy';
  }
  setTimeout(() => { btn.textContent = label; }, 2000);
}

/** A row of buttons acting as one choice; `initial` selects one at start. */
function choiceGroup(attr, onChange, initial = null) {
  const buttons = [...document.querySelectorAll(`[data-${attr}]`)];
  const key = attr.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  let value = initial ?? buttons.find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset[key] ?? buttons[0]?.dataset[key];
  const paint = () => buttons.forEach((o) => {
    const on = o.dataset[key] === value;
    o.setAttribute('aria-pressed', String(on));
    o.classList.toggle('cb-btn-primary', on);
    o.classList.toggle('cb-btn-secondary', !on);
  });
  paint();
  buttons.forEach((b) => b.addEventListener('click', () => { value = b.dataset[key]; paint(); onChange(value); }));
  return () => value;
}

// ---- Page -----------------------------------------------------------------

/**
 * Loads the WordCamp site's heading and text fonts (through CampBuddy's
 * proxy, so the canvas may use them) under names of their own; resolves to
 * the font stacks, or null for a role that didn't load.
 */
async function loadSiteFonts(kit) {
  const out = {};
  // The heading and text fonts load side by side, not one after the other.
  await Promise.all(Object.entries(kit.site?.fonts ?? {}).map(async ([role, font]) => {
    const family = `CB Site ${role}`;
    const faces = (font.faces ?? []).map((f) => new FontFace(family, `url(${proxied(kit, f.url)})`, {
      weight: f.weight || '400',
      style: f.style || 'normal',
      ...(f.range ? { unicodeRange: f.range } : {}),
    }));
    const loaded = (await Promise.allSettled(faces.map((face) => face.load()))).filter((r) => r.status === 'fulfilled').map((r) => r.value);
    loaded.forEach((face) => document.fonts.add(face));
    if (loaded.length) out[role] = `"${family}", ${role === 'heading' ? FONT_DISPLAY : DEFAULT_FONT}`;
  }));
  return out;
}

function useSiteFonts(fonts, on) {
  FONT = on && fonts.body ? fonts.body : DEFAULT_FONT;
  HEAD = on && fonts.heading ? fonts.heading : null;
}

/** Loads every ticked piece of the site's artwork, by kind. */
async function setSiteArt(kit, enabled) {
  // Every kind at once, not one after the other.
  await Promise.all(['pattern', 'illustration', 'photo'].map(async (kind) => {
    const pieces = (kit.site?.art ?? []).filter((a, i) => a.kind === kind && enabled.has(i));
    // A site piece too small to stay sharp at card size (an old 20 px sprite, a thumbnail) is left out;
    // a pattern repeats, so it may be small; an upload was chosen by someone, so it stays.
    const minSide = kind === 'pattern' ? 48 : 400;
    const loaded = await Promise.all(pieces.map((a) => loadRemote(kit, a.url)));
    const kept = loaded.filter((img, i) => img && (pieces[i].uploaded || Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height) >= minSide));
    // An illustration without its empty margins, so it fills the room it gets (a pattern keeps its spacing, a photo is solid).
    SITE_ART[kind] = kind === 'illustration' ? kept.map(trimmed) : kept;
  }));
  useArt(0);
}

export function initSocialKit() {
  const dataEl = document.getElementById('social-kit-data');
  if (!dataEl) return;
  const kit = JSON.parse(dataEl.textContent);
  const colors = { ...kit.colors };
  const look = eventLook(kit.event.seed);
  const sizeEl = document.querySelector('[data-social-size]');
  const size = () => sizeEl?.value ?? '1080x1350';
  let people = null;
  let redrawAll = () => {};
  const style = choiceGroup('social-style', () => redrawAll(), look.style);
  const design = choiceGroup('people-design', () => people?.redraw(), look.design);
  const quality = choiceGroup('social-quality', () => {}, 'social');
  // Nothing is drawn on screen before the fonts, the site's artwork and the colours are in (the start
  // below), so no card shows first without them; after 30 s the cards are drawn whatever is missing.
  let kitIsReady = () => {};
  const kitReady = new Promise((resolve) => { kitIsReady = resolve; });
  setTimeout(() => kitIsReady(), 30000);

  // Each post and each person takes the next piece of the site's artwork.
  // Same role, same artwork: every organizer's card has one piece, every speaker's the next…
  const ROLE_ART = ['organizer', 'speaker', 'volunteer', 'sponsor', 'media_partner', 'microsponsor', 'table_lead'];
  kit.people.forEach((person) => { const i = ROLE_ART.indexOf(person.roles?.[0]); person.artIndex = i < 0 ? ROLE_ART.length : i; });
  // Background redraw queue: visible posts render immediately; hidden posts draw sequentially cleanly without stalling interaction.
  let bgChain = Promise.resolve();
  const yieldTick = () => new Promise((r) => setTimeout(r, 0));

  const allPosts = [];
  const posts = [...document.querySelectorAll('[data-social-post]')].map((card, cardIndex) => {
    const post = kit.posts.find((p) => p.key === card.dataset.socialPost);
    const field = (name) => card.querySelector(`[data-field="${name}"]`);
    const pickEl = card.querySelector('[data-pick]');
    const canvas = card.querySelector('[data-preview]');
    const pager = card.querySelector('[data-pager]');
    const pageLabel = card.querySelector('[data-page-label]');
    const fields = () => ({ kicker: field('kicker')?.value ?? '', headline: field('headline').value, line: field('line').value });
    let pageIndex = 0;

    // This post's own edits (colours, artwork, effects, words), kept in this browser per event and post.
    const store = `cb-social:${kit.event.slug}:${post.key}`;
    const saved = (() => { try { return JSON.parse(localStorage.getItem(store) ?? 'null') ?? {}; } catch { return {}; } })();
    // Its captions, one per network (social-captions.js); only the ones edited here are kept.
    // (A caption kept before 30 Oct 2026, one for every network, is left behind: the new ones show.)
    const captions = captionBox({ defaults: post.captions ?? post.caption, edited: saved.captions, onEdit: () => remember() });
    card.querySelector('[data-caption-slot]')?.replaceChildren(captions.root);
    const ownColorsEl = card.querySelector('[data-post-own-colors]');
    const colorEls = [...card.querySelectorAll('[data-post-color]')];
    const artEl = card.querySelector('[data-post-art]');
    const effectEls = [...card.querySelectorAll('[data-post-effect]')];
    const restore = () => {
      for (const name of ['kicker', 'headline', 'line']) if (typeof saved[name] === 'string' && field(name)) field(name).value = saved[name];
      if (ownColorsEl) ownColorsEl.checked = Boolean(saved.ownColors);
      colorEls.forEach((el) => { el.value = saved.colors?.[el.dataset.postColor] ?? colors[el.dataset.postColor]; });
      if (artEl && saved.art !== undefined && [...artEl.options].some((o) => o.value === String(saved.art))) artEl.value = String(saved.art);
      effectEls.forEach((el) => { el.checked = saved.effects?.[el.dataset.postEffect] ?? true; });
    };
    const remember = () => {
      const now = {
        ...fields(),
        captions: captions.edited(),
        ownColors: Boolean(ownColorsEl?.checked),
        colors: Object.fromEntries(colorEls.map((el) => [el.dataset.postColor, el.value])),
        art: artEl?.value ?? 'auto',
        effects: Object.fromEntries(effectEls.map((el) => [el.dataset.postEffect, el.checked])),
      };
      try { localStorage.setItem(store, JSON.stringify(now)); } catch { /* private mode: edits last the visit */ }
    };
    const postColors = () => (ownColorsEl?.checked ? { ...colors, ...Object.fromEntries(colorEls.map((el) => [el.dataset.postColor, el.value])) } : colors);
    const artIndex = () => (artEl?.value === 'none' ? -1 : artEl?.value && artEl.value !== 'auto' ? Number(artEl.value) : cardIndex);
    const effects = () => Object.fromEntries(effectEls.map((el) => [el.dataset.postEffect, el.checked]));
    const contentNow = () => {
      const c = { ...postContent(post, fields(), kit, pickEl?.value), artIndex: artIndex(), effects: effects() };
      const kicker = fields().kicker;
      if (kicker && kicker !== (post.kicker ?? '')) c.kicker = kicker;
      return c;
    };
    restore();
    let pages = [];
    let drawing = kitReady;

    // The countdown's headline and caption follow the number of days as it changes.
    let shownDays = post.key === 'countdown' ? post.days : null;
    const syncDays = () => {
      if (post.key !== 'countdown') return;
      const now = daysToGo(kit);
      if (!now || !shownDays || now === shownDays) return;
      const days = (text) => text.replace(new RegExp(`\\b${shownDays}\\b`, 'g'), String(now));
      const el = field('headline');
      if (el) el.value = days(el.value);
      captions.map(days);
      shownDays = now;
    };
    const replan = () => {
      syncDays();
      pages = planPost(contentNow(), size(), style(), postColors());
      pageIndex = Math.min(pageIndex, pages.length - 1);
      // A class, not `hidden`: the row's own `flex` would win over the attribute.
      if (pager) pager.classList.toggle('hidden', pages.length < 2);
      if (pageLabel) pageLabel.textContent = `Card ${pageIndex + 1} of ${pages.length}`;
    };
    const thumb = document.querySelector(`[data-studio-thumb="${post.key}"]`);
    const paintThumb = (from) => {
      if (!thumb || !from.width) return;
      const t = thumb.getContext('2d');
      const k = Math.min(thumb.width / from.width, thumb.height / from.height);
      t.clearRect(0, 0, thumb.width, thumb.height);
      t.drawImage(from, (thumb.width - from.width * k) / 2, (thumb.height - from.height * k) / 2, from.width * k, from.height * k);
    };
    // Each card is drawn off screen once the kit is ready (fonts, artwork, colours), then shown (reveal);
    // of a burst of edits (typing) only the last is drawn. `drawn` is the card as it stands, for Publish.
    let drawn = null;
    let wanted = 0;
    awaitFirst(canvas, size());
    const paintNow = async (mine) => {
      if (mine !== wanted) return;
      replan();
      const next = document.createElement('canvas');
      await drawEventPost(next, size(), style(), pages[pageIndex], kit, postColors(), { index: pageIndex + 1, total: pages.length });
      if (mine !== wanted) return;
      drawn = next;
      reveal(canvas, next);
      paintThumb(next);
    };
    const redraw = () => {
      const mine = ++wanted;
      const visible = !card.hidden && card.offsetParent !== null;
      if (visible) {
        drawing = drawing.then(() => paintNow(mine)).catch(() => { delete canvas.dataset.drawing; });
        return drawing;
      }
      bgChain = bgChain.then(async () => {
        await kitReady;
        if (mine !== wanted) return;
        await paintNow(mine);
        await yieldTick();
      }).catch(() => { delete canvas.dataset.drawing; });
      return bgChain;
    };

    pager?.querySelector('[data-prev]')?.addEventListener('click', () => { pageIndex = Math.max(0, pageIndex - 1); redraw(); });
    pager?.querySelector('[data-next]')?.addEventListener('click', () => { pageIndex = Math.min(pages.length - 1, pageIndex + 1); redraw(); });

    // Today / Spotlight: the caption follows the chosen day or session.
    const refreshCaption = () => {
      if (post.key === 'today') {
        captions.refresh(todayCaptions(kit, pickEl.value, sessionsOfDay(kit.schedule.sessions, pickEl.value)), true);
      } else if (post.key === 'spotlight') {
        const s = kit.schedule.sessions.find((x) => String(x.id) === String(pickEl.value));
        captions.refresh(spotlightCaptions(kit, s), true);
        field('headline').value = '';
        field('line').value = '';
        field('headline').placeholder = s?.title ?? '';
        field('line').placeholder = [s?.time, s?.track].filter(Boolean).join(' · ');
      } else if (post.key === 'news') {
        const item = (kit.news ?? []).find((n) => String(n.id) === String(pickEl.value));
        if (item) {
          field('kicker').value = item.date_label ? `Blog · ${item.date_label}` : 'Event news';
          field('headline').value = item.title ?? '';
          field('line').value = item.summary ?? '';
        }
      }
    };
    if (pickEl) {
      refreshCaption();
      pickEl.addEventListener('change', () => { pageIndex = 0; refreshCaption(); redraw(); });
    }

    const changed = () => { remember(); redraw(); };
    for (const name of ['kicker', 'headline', 'line']) field(name)?.addEventListener('input', changed);
    [ownColorsEl, artEl, ...colorEls, ...effectEls].filter(Boolean).forEach((el) => el.addEventListener(el.type === 'color' ? 'input' : 'change', changed));
    card.querySelector('[data-post-colors-reset]')?.addEventListener('click', () => { colorEls.forEach((el) => { el.value = colors[el.dataset.postColor]; }); changed(); });
    card.querySelector('[data-post-reset]')?.addEventListener('click', () => {
      try { localStorage.removeItem(store); } catch { /* nothing kept */ }
      window.location.reload();
    });

    // Every card of the post, at the chosen quality: one PNG, or a ZIP of them.
    const renderAll = async () => {
      await kitReady;
      replan();
      const q = QUALITY[quality()];
      const pool = [document.createElement('canvas'), document.createElement('canvas')];
      const slots = [Promise.resolve(), Promise.resolve()];
      const jobs = [];
      for (const [i, page] of pages.entries()) {
        const slot = i % pool.length;
        await slots[slot];
        const out = pool[slot];
        await drawEventPost(out, size(), style(), page, kit, postColors(), { index: i + 1, total: pages.length }, q.scale);
        const name = `${kit.event.slug}-${post.key}${pages.length > 1 ? `-${i + 1}` : ''}-${quality()}.png`;
        const encode = canvasBlob(out, quality()).then((blob) => ({ name, blob }));
        slots[slot] = encode;
        jobs.push(encode);
      }
      return Promise.all(jobs);
    };

    card.querySelector('[data-action="download"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      const files = await renderAll();
      if (files.length === 1) save(files[0].blob, files[0].name);
      else {
        const entries = await Promise.all(files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.blob.arrayBuffer()) })));
        entries.push({ name: 'caption.txt', data: new TextEncoder().encode(captionsText(captions.values())) });
        save(new Blob([zipStore(entries)], { type: 'application/zip' }), `${kit.event.slug}-${post.key}-${quality()}.zip`);
      }
      btn.disabled = false;
    });
    const copyBtn = card.querySelector('[data-action="copy"]');
    copyButtonFollows(copyBtn);
    copyBtn.addEventListener('click', (e) => copy(captions.current(), e.currentTarget));
    card.querySelector('[data-action="share"]').addEventListener('click', async () => {
      const caption = captions.current();
      const files = (await renderAll()).map((f) => new File([f.blob], f.name, { type: 'image/png' }));
      if (navigator.canShare?.({ files })) {
        try {
          await navigator.share({ files, text: caption });
          return;
        } catch {
          // Cancelled or refused: fall back to the links below.
        }
      }
      const linksEl = card.querySelector('[data-share-links]');
      linksEl.replaceChildren('Copy the caption and download the image, then: ', ...shareLinks(captions.values(), qrLink(kit.event.qr, post.key)).flatMap(([label, href], i) => {
        const a = document.createElement('a');
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener';
        a.className = 'font-medium underline';
        a.textContent = label;
        return i ? [' · ', a] : [a];
      }));
    });
    card.querySelector('[data-action="publish"]')?.addEventListener('click', (e) => publish(e.currentTarget, kit, () => drawn ?? canvas, redraw, () => ({ ...post, ...fields(), caption: captions.values().linkedin, captions: captions.values() })));

    // For the reels (social-reels.js): this post as it stands now, its words included.
    socialContext.posts.push({
      key: post.key,
      label: post.label,
      content: () => { syncDays(); return contentNow(); },
      colors: postColors,
      captions: () => captions.values(),
    });

    allPosts.push({ post, renderAll, captions: () => captions.values() });
    return redraw;
  });
  Object.assign(socialContext, { kit, colors, style, ready: kitReady });

  // Download all posts: every card of every post at the chosen quality, the captions and the posting plan, one ZIP.
  const zipBtns = [...document.querySelectorAll('[data-posts-zip]')];
  const zipStatus = document.querySelector('[data-posts-zip-status]');
  zipBtns.forEach((zipBtn) => zipBtn.addEventListener('click', async () => {
    if (zipBtn.disabled) return;
    zipBtns.forEach((b) => { b.disabled = true; });
    try {
      const entries = [];
      const captions = [];
      const plan = [`Posting plan for ${kit.event.name}${kit.event.dates ? ` (${kit.event.dates})` : ''}`, ''];
      for (const [i, item] of allPosts.entries()) {
        const note = `Making post ${i + 1} of ${allPosts.length}: ${item.post.label}…`;
        if (zipStatus) zipStatus.textContent = note;
        zipBtns.forEach((b) => { b.title = note; });
        const n = String(i + 1).padStart(2, '0');
        const files = await item.renderAll();
        for (const f of files) entries.push({ name: `${n}-${f.name}`, data: new Uint8Array(await f.blob.arrayBuffer()) });
        captions.push(`${n}. ${item.post.label}\n\n${captionsText(item.captions())}\n`);
        plan.push(`${n}. ${item.post.date_label ? `${item.post.date_label} — ` : ''}${item.post.label}${item.post.when ? ` (${item.post.when})` : ''}: ${files.map((f) => `${n}-${f.name}`).join(', ')}`);
      }
      entries.push({ name: 'captions.txt', data: new TextEncoder().encode(captions.join('\n')) });
      entries.push({ name: 'posting-plan.txt', data: new TextEncoder().encode(plan.join('\n')) });
      save(new Blob([zipStore(entries)], { type: 'application/zip' }), `${kit.event.slug}-posts-${quality()}.zip`);
      if (zipStatus) zipStatus.textContent = `${allPosts.length} posts saved in one ZIP, with captions.txt and posting-plan.txt.`;
    } catch (e) {
      if (zipStatus) zipStatus.textContent = `That didn't work: ${e?.message ?? e}.`;
    } finally {
      zipBtns.forEach((b) => { b.disabled = false; });
    }
  }));

  people = setUpPeople(kit, colors, size, design, quality, kitReady);
  redrawAll = () => { posts.forEach((r) => r()); people?.redraw(); };
  sizeEl?.addEventListener('change', redrawAll);

  // When switching studio tabs or picking a post, ensure the active canvas renders freshly:
  document.addEventListener('studio:post', (e) => {
    const idx = kit.posts.findIndex((p) => p.key === e.detail);
    if (idx >= 0 && posts[idx]) posts[idx]();
  });

  const redrawActivePost = () => {
    const dialog = document.querySelector('[data-studio]');
    const currentPost = dialog?.querySelector('[data-social-post]:not([hidden])')?.dataset.socialPost;
    if (currentPost) {
      const idx = kit.posts.findIndex((p) => p.key === currentPost);
      if (idx >= 0 && posts[idx]) posts[idx]();
    }
  };

  document.addEventListener('studio:tab', (e) => {
    if (e.detail === 'people') people?.redraw();
    else if (e.detail === 'posts') redrawActivePost();
  });

  document.addEventListener('studio:open', (e) => {
    if (e.detail === 'people') people?.redraw();
    else if (e.detail === 'posts') redrawActivePost();
  });

  const status = document.querySelector('[data-colors-status]');
  const contrastEl = document.querySelector('[data-contrast]');
  const showContrast = () => {
    if (!contrastEl) return;
    const checks = [
      ['Text on light', contrast(colors.ink, colors.paper), 7],
      ['Light on main', contrast(colors.paper, colors.primary), 4.5],
      ['Label on accent', Math.max(contrast(colors.ink, colors.secondary), contrast(colors.paper, colors.secondary)), 4.5],
    ];
    contrastEl.textContent = checks.map(([label, ratio, min]) => `${label} ${ratio.toFixed(1)}:1 ${ratio >= min ? '✓' : `✗ (needs ${min}:1)`}`).join('  ·  ');
    contrastEl.className = `mt-1 text-xs ${checks.every(([, r, m]) => r >= m) ? 'text-teal' : 'text-danger'}`;
  };
  const setColors = (palette, message) => {
    Object.assign(colors, palette);
    Object.entries(palette).forEach(([k, v]) => {
      const input = document.querySelector(`[data-color="${k}"]`);
      if (input) input.value = v;
    });
    if (message && status) status.textContent = message;
    showContrast();
    redrawAll();
  };
  document.querySelectorAll('[data-color]').forEach((input) => {
    input.addEventListener('input', () => { colors[input.dataset.color] = input.value; if (status) status.textContent = 'Not saved yet.'; showContrast(); redrawAll(); });
  });
  const sitePalette = paletteFromSite(kit.site?.colors);
  document.querySelector('[data-colors-from-site]')?.addEventListener('click', () => {
    if (sitePalette) setColors(sitePalette, 'Picked from the WordCamp site ✓ Save to keep them.');
    else if (status) status.textContent = 'The site has too few colours of its own: try Pick from logo.';
  });

  // The site's fonts: on by default when the site has them.
  let siteFonts = {};
  const fontsBox = document.querySelector('[data-site-fonts]');
  const fontsStatus = document.querySelector('[data-site-fonts-status]');
  fontsBox?.addEventListener('change', () => { useSiteFonts(siteFonts, fontsBox.checked); redrawAll(); });

  // The site's artwork: every piece ticked starts in use.
  const artBoxes = [...document.querySelectorAll('[data-site-art]')];
  const enabledArt = () => new Set(artBoxes.filter((b) => b.checked).map((b) => Number(b.dataset.siteArt)));
  artBoxes.forEach((b) => b.addEventListener('change', async () => { await setSiteArt(kit, enabledArt()); redrawAll(); }));
  // Their thumbnails: one that fails tries the image CDN and the file on its own site (remoteSources);
  // when nothing works it says so, instead of the browser's broken picture.
  document.querySelectorAll('img[data-art-thumb]').forEach((img) => {
    const sources = remoteSources(img.dataset.artThumb, (u) => proxied(kit, u)).filter((u) => u !== img.getAttribute('src'));
    const next = () => {
      const src = sources.shift();
      if (src) {
        img.src = src;
        return;
      }
      img.removeEventListener('error', next);
      img.hidden = true;
      const note = document.createElement('span');
      note.className = 'px-2 text-center text-xs text-muted';
      note.textContent = 'Picture not available';
      img.after(note);
    };
    img.addEventListener('error', next);
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) next();
  });
  const fromLogo = async (announce = true) => {
    const logo = await loadRemote(kit, kit.event.logo || kit.event.mark);
    let palette = null;
    if (logo) {
      const c = document.createElement('canvas');
      c.width = 120; c.height = 120;
      const ctx = c.getContext('2d');
      drawContain(ctx, logo, 0, 0, 120, 120);
      try {
        palette = paletteFromPixels(ctx.getImageData(0, 0, 120, 120).data);
      } catch {
        palette = null;
      }
    }
    if (!palette) {
      if (announce && status) status.textContent = logo ? 'The logo has no clear colours: keeping these.' : 'No logo for this event yet.';
      return false;
    }
    setColors({ ...palette, extras: [] }, announce ? 'Picked from the logo ✓ Save to keep them.' : null);
    return true;
  };
  document.querySelector('[data-colors-from-logo]')?.addEventListener('click', () => fromLogo(true));

  // Start: the site's fonts and artwork, and — until colours are saved — the
  // site's colours (or the logo's, when the site names none).
  (async () => {
    // The artwork loads while the fonts do.
    const art = setSiteArt(kit, enabledArt()).catch(() => {});
    try {
      siteFonts = await loadSiteFonts(kit);
      useSiteFonts(siteFonts, fontsBox?.checked ?? false);
      if (fontsStatus && kit.site?.fonts && Object.keys(kit.site.fonts).length && !Object.keys(siteFonts).length) fontsStatus.textContent = '(could not load them)';
    } catch {
      // CampBuddy's fonts then.
    }
    await art;
    await loadBrandFonts();
    await document.fonts?.ready;
    // The site's own colours come first; saved colours are for a site that names none.
    if (sitePalette) setColors(sitePalette, 'From the WordCamp site.');
    else if (!kit.colorsSaved) await fromLogo(false);
    showContrast();
  })().catch(() => {}).finally(() => { kitIsReady(); redrawAll(); });
  showContrast();
  redrawAll();
}

function setUpPeople(kit, colors, size, design, quality, kitReady) {
  const grid = document.querySelector('[data-people-grid]');
  if (!grid) return null;
  const roleEl = document.querySelector('[data-people-role]');
  const searchEl = document.querySelector('[data-people-search]');
  const rail = document.querySelector('[data-people-rail]');
  const status = document.querySelector('[data-people-status]');
  const idOf = (person) => String(person.id ?? slugify(person.name));
  let selected = null;

  const chosen = () => {
    const role = roleEl?.value ?? '';
    const q = (searchEl?.value ?? '').trim().toLowerCase();
    return kit.people.filter((p) => (!role || (role === 'card' ? Boolean(p.card) : p.roles.includes(role))) && (!q || p.name.toLowerCase().includes(q)));
  };

  // The studio's list of people on the left; the chosen one's card and edits on the right.
  const redraw = () => {
    const list = chosen();
    if (!list.some((p) => idOf(p) === selected)) selected = list[0] ? idOf(list[0]) : null;
    rail?.replaceChildren(...list.map((person) => {
      const li = document.createElement('li');
      li.className = 'shrink-0';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'flex w-44 sm:w-48 shrink-0 flex-col rounded-lg px-3 py-2 text-left hover:bg-paper-soft aria-[current=true]:bg-maroon/10 lg:w-full';
      b.setAttribute('aria-current', String(idOf(person) === selected));
      const name = document.createElement('span');
      name.className = 'truncate text-sm font-semibold text-ink';
      name.textContent = person.name;
      const role = document.createElement('span');
      role.className = 'truncate text-xs text-muted';
      role.textContent = person.role_labels?.[0] ?? person.roles?.[0] ?? '';
      b.append(name, role);
      b.addEventListener('click', () => { selected = idOf(person); redraw(); });
      li.append(b);
      return li;
    }));
    const person = list.find((p) => idOf(p) === selected);
    if (person) grid.replaceChildren(personRow(person, grid.querySelector('canvas')));
    else {
      const empty = document.createElement('p');
      empty.className = 'p-8 text-center text-sm text-muted';
      empty.textContent = kit.people.length ? 'Nobody matches.' : 'Nobody yet. Mark speakers, organizers, volunteers… on the attendee list first.';
      grid.replaceChildren(empty);
    }
    if (status) status.textContent = `${list.length} ${list.length === 1 ? 'card' : 'cards'}`;
  };

  // Each person's edits, kept in this browser per event and person; their captions as they stand (for the ZIP too).
  const storeOf = (person) => `cb-social:${kit.event.slug}:person:${person.id ?? slugify(person.name)}`;
  const savedOf = (person) => { try { return JSON.parse(localStorage.getItem(storeOf(person)) ?? 'null') ?? {}; } catch { return {}; } };
  const captionsOf = (person) => ({ ...asCaptions(person.captions ?? person.caption), ...(savedOf(person).captions ?? {}) });

  // One person per row: the card on the left; their caption, colours and effects on the right,
  // kept in this browser per event and person (like the posts above).
  // `before`: the card on show until now (another person, another design): the new one fades in over it.
  function personRow(person, before = null) {
    const store = storeOf(person);
    const saved = savedOf(person);
    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text !== undefined) n.textContent = text;
      return n;
    };
    const box = el('div', 'flex flex-col lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_24rem]');
    const canvas = el('canvas', 'block max-h-[45vh] sm:max-h-[55vh] lg:max-h-[calc(100dvh-11rem)] w-auto max-w-full rounded-xl border border-line bg-white shadow-lg');
    const side = el('div', 'space-y-4 border-t border-line bg-white p-4 lg:min-h-0 lg:space-y-4 lg:overflow-y-auto lg:border-t-0 lg:border-l');
    // Their captions, one per network (social-captions.js); only the ones edited here are kept.
    const captions = captionBox({ defaults: person.captions ?? person.caption, edited: saved.captions, onEdit: () => keep(), rows: 6 });
    const own = el('input', 'cb-check');
    own.type = 'checkbox';
    own.checked = Boolean(saved.ownColors);
    const ownLabel = el('label', 'flex items-center gap-2 text-sm');
    ownLabel.append(own, ' Own colours for this card');
    const swatches = el('div', 'flex flex-wrap items-end gap-3');
    const colorEls = ['primary', 'secondary', 'ink', 'paper'].map((key) => {
      const input = el('input', 'h-9 w-14 cursor-pointer rounded border border-line');
      input.type = 'color';
      input.value = saved.colors?.[key] ?? colors[key];
      input.dataset.key = key;
      const label = el('label', 'flex flex-col gap-1 text-xs text-muted', { primary: 'Main', secondary: 'Accent', ink: 'Text', paper: 'Light' }[key]);
      label.append(input);
      swatches.append(label);
      return input;
    });
    const fxRow = el('div', 'flex flex-wrap gap-x-4 gap-y-2 text-sm');
    const fxEls = ['glow', 'dots', 'waves'].map((key) => {
      const input = el('input', 'cb-check');
      input.type = 'checkbox';
      input.checked = saved.effects?.[key] ?? true;
      input.dataset.key = key;
      const label = el('label', 'flex items-center gap-2');
      label.append(input, ` ${key[0].toUpperCase()}${key.slice(1)}`);
      fxRow.append(label);
      return input;
    });
    const now = () => ({ ...person, caption: captions.values().linkedin, captions: captions.values(), effects: Object.fromEntries(fxEls.map((i) => [i.dataset.key, i.checked])) });
    const cardColors = () => (own.checked ? { ...colors, ...Object.fromEntries(colorEls.map((i) => [i.dataset.key, i.value])) } : colors);
    // Drawn off screen once the kit is ready, then shown (reveal); of a burst of edits only the last is drawn.
    if (before?.dataset.shown) {
      canvas.width = before.width;
      canvas.height = before.height;
      canvas.getContext('2d').drawImage(before, 0, 0);
      canvas.dataset.shown = '1';
    } else awaitFirst(canvas, size());
    let drawing = kitReady;
    let wanted = 0;
    const draw = () => {
      const mine = ++wanted;
      drawing = drawing.then(async () => {
        if (mine !== wanted) return;
        const next = document.createElement('canvas');
        await drawPersonCard(next, size(), design(), now(), kit, cardColors());
        reveal(canvas, next);
      }).catch(() => { delete canvas.dataset.drawing; });
      return drawing;
    };
    const keep = () => {
      try {
        localStorage.setItem(store, JSON.stringify({ captions: captions.edited(), ownColors: own.checked, colors: Object.fromEntries(colorEls.map((i) => [i.dataset.key, i.value])), effects: now().effects }));
      } catch {
        // Private mode: the edits last this visit.
      }
    };
    [own, ...fxEls].forEach((i) => i.addEventListener('change', () => { keep(); draw(); }));
    colorEls.forEach((i) => i.addEventListener('input', () => { keep(); draw(); }));
    const actions = el('div', 'flex flex-wrap gap-2 border-t border-line pt-4');
    const dl = el('button', 'cb-btn cb-btn-primary cb-btn-sm', 'Download');
    dl.type = 'button';
    dl.addEventListener('click', async () => {
      const out = document.createElement('canvas');
      await drawPersonCard(out, size(), design(), now(), kit, cardColors(), QUALITY[quality()].scale);
      save(await canvasBlob(out, quality()), `${slugify(person.name)}-${design()}-${quality()}.png`);
    });
    const cp = el('button', 'cb-btn cb-btn-secondary cb-btn-sm', 'Copy caption');
    cp.type = 'button';
    copyButtonFollows(cp);
    cp.addEventListener('click', () => copy(captions.current(), cp));
    actions.append(dl, cp);
    side.append(
      el('p', 'text-base font-semibold', person.name),
      captions.root,
      el('p', 'text-xs font-semibold uppercase tracking-wide text-muted', 'Colours'),
      ownLabel,
      swatches,
      el('p', 'text-xs font-semibold uppercase tracking-wide text-muted', 'Effects (Daylight)'),
      fxRow,
      actions,
    );
    const left = el('div', 'flex flex-col items-center justify-center bg-paper-soft p-3 sm:p-4 lg:min-h-0');
    left.append(canvas);
    box.append(left, side);
    draw();
    return box;
  }

  roleEl?.addEventListener('change', redraw);
  searchEl?.addEventListener('input', redraw);

  document.querySelector('[data-people-zip]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const list = chosen();
    if (!list.length || btn.disabled) return;
    btn.disabled = true;
    const pool = [document.createElement('canvas'), document.createElement('canvas')];
    const slots = [Promise.resolve(), Promise.resolve()];
    const jobs = [];
    const captions = [];
    const used = new Set();
    for (const [i, person] of list.entries()) {
      if (status) status.textContent = `Making ${i + 1} of ${list.length}…`;
      const slot = i % pool.length;
      await slots[slot];
      const canvas = pool[slot];
      await drawPersonCard(canvas, size(), design(), person, kit, colors, QUALITY[quality()].scale);
      let name = `${slugify(person.name)}.png`;
      for (let n = 2; used.has(name); n++) name = `${slugify(person.name)}-${n}.png`;
      used.add(name);
      const encode = canvasBlob(canvas, quality()).then(async (b) => ({ name, data: new Uint8Array(await b.arrayBuffer()) }));
      slots[slot] = encode;
      jobs.push(encode);
      captions.push(`${name}\n\n${captionsText(captionsOf(person))}\n`);
    }
    const files = await Promise.all(jobs);
    files.push({ name: 'captions.txt', data: new TextEncoder().encode(captions.join('\n')) });
    save(new Blob([zipStore(files)], { type: 'application/zip' }), `${kit.event.slug}-people-${roleEl?.value || 'all'}-${design()}-${quality()}.zip`);
    if (status) status.textContent = `${list.length} cards saved in one ZIP, with captions.txt.`;
    btn.disabled = false;
  });

  redraw();
  return { redraw };
}

// ---- Publish (webhook) ------------------------------------------------------

// `card`: the finished card (never the one on screen mid-fade).
async function publish(btn, kit, card, redraw, current) {
  if (!kit.publishUrl || btn.disabled) return;
  const post = current();
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = 'Publishing…';
  try {
    await redraw();
    const body = new FormData();
    body.append('image', await canvasBlob(card()), `${post.key}.png`);
    body.append('title', post.headline || post.label);
    body.append('caption', post.caption);
    // One per network too (social-captions.js), for a webhook that posts to each.
    for (const [network, text] of Object.entries(post.captions ?? {})) body.append(`captions[${network}]`, text);
    body.append('kind', post.key);
    const res = await fetch(kit.publishUrl, {
      method: 'POST',
      headers: { 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content ?? '', Accept: 'application/json' },
      body,
    });
    const reply = await res.json().catch(() => ({}));
    btn.textContent = res.ok ? 'Sent ✓' : (reply.message ?? 'Failed');
  } catch {
    btn.textContent = 'Failed';
  }
  setTimeout(() => { btn.textContent = label; btn.disabled = false; }, 4000);
}

// ---- For the reels (social-reels.js) ----------------------------------------
// The page's live state (filled by initSocialKit) and the drawing helpers the
// reels share with the cards, so a reel looks like the event's posts.
export const socialContext = { kit: null, colors: null, style: null, posts: [], ready: Promise.resolve() };

// What the Blueprint design (social-blueprint.js) draws with: the same fonts, images, QR and colour maths.
const BLUEPRINT_TOOLS = {
  loadRemote, brandLockup, drawQr, qrLink, cardQr, logoLook, logoGround, fitText, fitOneLine, roundRect, drawContain, drawCover, trimmed, isLightImage, initials,
  mix, alpha, readableOn, headlineMarks, seeded, personCta, personHeadline,
  fonts: () => ({ text: FONT, head: HEAD ?? FONT_DISPLAY }),
  cta: (key) => CTA[key] ?? 'Scan to open CampBuddy',
};

export const reelTools = {
  brandLockup, loadImage, loadRemote, drawContain, drawQr, roundRect, fitText, wrap, initials, paletteOf, recolour, duotone, artInfo, waveMark, globe, readableOn,
  proxied, logoTile, isLightImage, roleColor, trimmed, personCta, mix, textOn, seeded, alpha, readable, cardQr, logoLook, logoGround,
  fonts: () => ({ text: FONT, head: HEAD ?? FONT_DISPLAY }),
  siteArt: () => SITE_ART,
  features: FEATURES,
};
