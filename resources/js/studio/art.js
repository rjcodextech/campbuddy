// The WordCamp site's artwork (the Brand kit's five slots): every ticked piece by
// kind, and which pieces one card uses. Left on "auto", a card only takes pieces
// that work as decoration (a skyline, a pattern, a photo of the place); picking a
// set by hand uses that set whatever it is.

import { artInfo, loadRemote, setFocus, trimmed } from './images.js';

const KINDS = ['pattern', 'illustration', 'photo'];
const site = { pattern: [], illustration: [], photo: [] };

/** Every loaded piece, by kind. */
export const siteArt = () => site;

/** Loads the ticked pieces (`enabled`: their places in kit.site.art). `focus(piece)` gives a focal point picked for one. */
export async function loadSiteArt(kit, enabled, focus = () => null) {
  await Promise.all(KINDS.map(async (kind) => {
    const pieces = (kit.site?.art ?? []).filter((a, i) => a.kind === kind && enabled.has(i));
    // A site piece too small to stay sharp at card size (an old sprite, a thumbnail) is left out; a pattern
    // repeats, so it may be small; an upload was chosen by someone, so it stays.
    const minSide = kind === 'pattern' ? 48 : 400;
    const loaded = await Promise.all(pieces.map((a) => loadRemote(kit, a.url)));
    site[kind] = loaded.map((img, i) => {
      if (!img || !(pieces[i].uploaded || Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height) >= minSide)) return null;
      const point = focus(pieces[i]) ?? pieces[i].focus ?? null;
      if (point) setFocus(img, point);
      // An illustration without its empty margins, so it fills the room it gets.
      return kind === 'illustration' ? trimmed(img) : img;
    }).filter(Boolean);
  }));
}

/** The pieces card number `index` uses (-1 = none). `auto`: nobody picked this set, so only decoration that fits any card. */
export function artSet(index = 0, auto = true) {
  const out = { pattern: null, illustration: null, photo: null };
  if (index === -1) return out;
  for (const kind of KINDS) {
    // A wide, cut-out drawing stands at a card's foot; a mascot or a poster of its own would fight the words.
    const list = auto && kind === 'illustration' ? site[kind].filter((img) => { const a = artInfo(img); return a.aspect >= 1.5 && !a.opaque; }) : site[kind];
    out[kind] = list.length ? list[Math.abs(index) % list.length] : null;
  }
  return out;
}
