// The studio's two fonts: a heading and a text family, the WordCamp site's own or
// CampBuddy's. Each knows which weights it really has, so a canvas never draws a
// faked bold (Yatra One, for one, only comes in regular).

import { FONT_DISPLAY, FONT_TEXT, loadBrandFonts } from '../brand.js';
import { proxied } from './images.js';

const BRAND = {
  head: { family: FONT_DISPLAY, weights: [[600, 800]] },
  text: { family: FONT_TEXT, weights: [[400, 700]] },
};
const now = { ...BRAND };

/** The nearest weight a font has: the one asked for, else the closest, heavier first. */
export function nearest(weights, want) {
  let best = null;
  for (const [lo, hi] of weights) {
    const w = Math.min(hi, Math.max(lo, want));
    if (best === null || Math.abs(w - want) < Math.abs(best - want) || (Math.abs(w - want) === Math.abs(best - want) && w > best)) best = w;
  }
  return best ?? want;
}

/** The CSS font of a role at a size: font('head', 80), font('text', 28, 600). */
export function font(role, size, weight = role === 'head' ? 800 : 500) {
  const f = now[role] ?? now.text;
  return `${nearest(f.weights, weight)} ${size}px ${f.family}`;
}

/** The families in use (the reels, the usage post). */
export const families = () => ({ text: now.text.family, head: now.head.family });

const range = (value) => {
  const [lo, hi] = String(value || '400').split(/\s+/).map((v) => ({ normal: 400, bold: 700 }[v] ?? (Number(v) || 400)));
  return [lo, hi ?? lo];
};

/**
 * Loads the WordCamp site's heading and text fonts (through CampBuddy's proxy, so the canvas may use them)
 * under names of their own; resolves to what loaded, by role.
 */
export async function loadSiteFonts(kit) {
  const out = {};
  await Promise.all(Object.entries(kit.site?.fonts ?? {}).map(async ([role, spec]) => {
    const family = `CB Site ${role}`;
    const faces = (spec.faces ?? []).map((f) => ({
      weight: range(f.weight),
      face: new FontFace(family, `url(${proxied(kit, f.url)})`, { weight: f.weight || '400', style: f.style || 'normal', ...(f.range ? { unicodeRange: f.range } : {}) }),
    }));
    const done = await Promise.allSettled(faces.map(({ face }) => face.load()));
    const loaded = faces.filter((_, i) => done[i].status === 'fulfilled');
    loaded.forEach(({ face }) => document.fonts.add(face));
    if (loaded.length) out[role === 'heading' ? 'head' : 'text'] = { family: `"${family}", ${role === 'heading' ? FONT_DISPLAY : FONT_TEXT}`, weights: loaded.map((l) => l.weight) };
  }));
  return out;
}

/** The site's fonts (what loadSiteFonts gave) or CampBuddy's, for everything drawn from now on. */
export function useFonts(site, on = true) {
  now.head = (on && site?.head) || BRAND.head;
  now.text = (on && site?.text) || BRAND.text;
}

/** Every font is in before a card is drawn or exported (a canvas doesn't wait for one by itself). */
export async function fontsReady() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await loadBrandFonts();
  await document.fonts.ready;
}
