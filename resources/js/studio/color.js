// Colour maths for the Social media studio: reading colours, WCAG contrast, the
// event's palette (from its site or its logo), and `surface()`, the set of
// colours that read on one ground. Every word the studio draws takes its colour
// from a surface, so no template can put unreadable text on a card.

export function hexToRgb(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]) {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

export function rgbToHsl([r, g, b]) {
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

export function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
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

export function alpha(hex, a) {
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
  // A dark accent (a navy) can't light up a dark card: the site's brightest other colour does, for shapes and highlights.
  if (luminance(hexToRgb(palette.secondary)) < 0.18) {
    const light = chroma.filter((c) => c.lum >= 0.3 && hueGap(c.h, primaryPick.h) >= 18).sort((a, b) => b.s - a.s)[0];
    if (light) palette.bright = light.hex;
  }
  palette.extras = [...chroma].filter((c) => !used.has(c.hex)).sort((a, b) => b.s - a.s).slice(0, 4).map((c) => c.hex);
  return palette;
}

/** The palette as the designs use it: readable, with an accent bright enough to stand out on the main colour. */
export function designPalette(colors) {
  const pal = paletteOf(readable(colors));
  if (!colors.extras?.length) pal.extras = [];
  if (luminance(hexToRgb(pal.secondary)) < 0.18) pal.secondary = colors.bright ?? mix(pal.secondary, '#ffffff', 0.5);
  return pal;
}

/** The colours a card may use: the four brand colours, the site's other colours, and tones between them. */
export function paletteOf(colors) {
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

/** The first colour of `list` that reads on every one of `grounds` (WCAG AA, 4.5:1), else the last. */
export function readableOn(list, grounds) {
  return list.find((c) => grounds.every((g) => contrast(c, g) >= 4.5)) ?? list[list.length - 1];
}

/** `color` taken toward white or near-black (whichever is further from `bg`) until it reads on it at `ratio`. */
export function toned(color, bg, ratio = 4.5) {
  const toward = luminance(hexToRgb(bg)) > 0.3 ? '#0b0f19' : '#ffffff';
  let out = color;
  for (let i = 1; i <= 20 && contrast(out, bg) < ratio; i++) out = mix(color, toward, i * 0.05);
  return out;
}

/** A brand colour as a full ground: a touch deeper (or lighter) where its best words would read at less than 6.5:1. */
export function solid(pal, color = pal.primary) {
  const words = textOn(color, pal.ink, '#ffffff');
  let bg = color;
  for (let i = 1; i <= 12 && contrast(words, bg) < 6.5; i++) bg = mix(color, words === '#ffffff' ? '#000000' : '#ffffff', i * 0.04);
  return surface(pal, bg);
}

const surfaces = new Map();

/**
 * Every colour a template may use on the flat ground `bg`:
 *   text, muted    words (7:1 where the brand allows, always 4.5:1);
 *   accent, onAccent    highlighted words (5.4:1, so a pattern under them leaves 4.5:1), and the words on a block of the accent;
 *   fill, onFill    the strongest brand colour that stands out from the ground, and the words on it;
 *   deco, deco2    shapes only (never words); line    hairlines; card    a raised box and its own surface().
 */
export function surface(pal, bg) {
  const key = [bg, pal.primary, pal.secondary, pal.ink, pal.paper].join();
  if (surfaces.has(key)) return surfaces.get(key);
  const white = mix(pal.paper, '#ffffff', 0.7);
  const text = textOn(bg, pal.ink, white);
  const dark = text === white;
  const strong = toned(text, bg, 5);
  // On a light ground the main colour leads, on a dark one the accent does.
  const [first, second] = dark ? [pal.secondary, pal.primary] : [pal.primary, pal.secondary];
  const apart = (c) => contrast(c, bg) >= 1.9;
  const fill = [first, second].find(apart) ?? strong;
  const s = {
    pal, bg, dark, white,
    text: strong,
    muted: toned(mix(strong, bg, 0.17), bg, 6),
    accent: toned(apart(first) ? first : second, bg, 5.4),
    fill,
    onFill: toned(textOn(fill, pal.ink, '#ffffff'), fill, 4.5),
    deco: first,
    deco2: second,
    line: alpha(strong, dark ? 0.26 : 0.16),
    soft: mix(bg, dark ? '#ffffff' : first, dark ? 0.08 : 0.07),
    card: dark ? mix(bg, '#ffffff', 0.1) : mix(bg, '#ffffff', 0.8),
  };
  s.onAccent = toned(textOn(s.accent, pal.ink, '#ffffff'), s.accent, 4.5);
  if (surfaces.size > 400) surfaces.clear();
  surfaces.set(key, s);
  return s;
}
