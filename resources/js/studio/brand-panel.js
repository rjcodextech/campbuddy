// The Brand kit tab's live side: the event's four colours (from its site, its
// logo, or by hand), its fonts and its artwork. `colors` is the one live palette
// the posts, people cards and reels all draw with; `changed` redraws them.

import { loadSiteArt } from './art.js';
import { contrastRatio, paletteFromPixels, paletteFromSite } from './color.js';
import { fontsReady, loadSiteFonts, useFonts } from './fonts.js';
import { drawContain, loadRemote, proxied, remoteSources } from './images.js';
import { keep, keyOf, load } from './store.js';
import { forgetMetrics } from './text.js';

/** Wires the Brand kit and resolves once the fonts, artwork and colours are in. */
export async function setUpBrand(kit, colors, changed) {
  const status = document.querySelector('[data-colors-status]');
  const contrastEl = document.querySelector('[data-contrast]');
  const say = (text) => { if (status && text) status.textContent = text; };

  // ---- Colours
  const showContrast = () => {
    if (!contrastEl) return;
    const checks = [
      ['Text on light', contrastRatio(colors.ink, colors.paper), 7],
      ['Light on main', contrastRatio(colors.paper, colors.primary), 4.5],
      ['Label on accent', Math.max(contrastRatio(colors.ink, colors.secondary), contrastRatio(colors.paper, colors.secondary)), 4.5],
    ];
    contrastEl.textContent = checks.map(([label, ratio, min]) => `${label} ${ratio.toFixed(1)}:1 ${ratio >= min ? '✓' : `✗ (needs ${min}:1; the cards deepen it themselves)`}`).join('  ·  ');
    contrastEl.className = `mt-1 text-xs ${checks.every(([, r, m]) => r >= m) ? 'text-teal' : 'text-danger'}`;
  };
  const setColors = (palette, message) => {
    delete colors.bright;
    Object.assign(colors, palette);
    Object.entries(palette).forEach(([key, value]) => {
      const input = document.querySelector(`[data-color="${key}"]`);
      if (input) input.value = value;
    });
    say(message);
    showContrast();
    changed();
  };
  document.querySelectorAll('[data-color]').forEach((input) => input.addEventListener('input', () => {
    colors[input.dataset.color] = input.value;
    // An accent picked by hand is used as it is, not swapped for the site's brighter one.
    if (input.dataset.color === 'secondary') delete colors.bright;
    say('Not saved yet.');
    showContrast();
    changed();
  }));
  const sitePalette = paletteFromSite(kit.site?.colors);
  document.querySelector('[data-colors-from-site]')?.addEventListener('click', () => {
    if (sitePalette) setColors(sitePalette, 'Picked from the WordCamp site ✓ Save to keep them.');
    else say('The site has too few colours of its own: try Pick from logo.');
  });
  const fromLogo = async (announce) => {
    const logo = await loadRemote(kit, kit.event.logo || kit.event.mark);
    let palette = null;
    if (logo) {
      const c = document.createElement('canvas');
      c.width = c.height = 120;
      const ctx = c.getContext('2d');
      drawContain(ctx, logo, 0, 0, 120, 120);
      try {
        palette = paletteFromPixels(ctx.getImageData(0, 0, 120, 120).data);
      } catch {
        palette = null;
      }
    }
    if (palette) setColors({ ...palette, extras: [] }, announce && 'Picked from the logo ✓ Save to keep them.');
    else if (announce) say(logo ? 'The logo has no clear colours: keeping these.' : 'No logo for this event yet.');
  };
  document.querySelector('[data-colors-from-logo]')?.addEventListener('click', () => fromLogo(true));

  // ---- Fonts: the site's, on by default when it has them.
  let siteFonts = {};
  const fontsBox = document.querySelector('[data-site-fonts]');
  const setFonts = () => { useFonts(siteFonts, fontsBox?.checked ?? false); forgetMetrics(); };
  fontsBox?.addEventListener('change', () => { setFonts(); changed(); });

  // ---- Artwork: the ticked pieces, each photo with the part of it that stays in view (kept in this browser).
  const boxes = [...document.querySelectorAll('[data-site-art]')];
  const focusKey = keyOf(kit.event.slug, 'focus');
  const focus = load(focusKey);
  const loadArt = () => loadSiteArt(kit, new Set(boxes.filter((b) => b.checked).map((b) => Number(b.dataset.siteArt))), (piece) => focus[piece.url] ?? null);
  boxes.forEach((b) => b.addEventListener('change', async () => { await loadArt(); changed(); }));
  document.querySelectorAll('[data-art-focus]').forEach((input) => {
    const url = kit.site?.art?.[Number(input.dataset.artFocus)]?.url;
    input.value = focus[url]?.join() ?? '';
    input.addEventListener('change', async () => {
      if (input.value) focus[url] = input.value.split(',').map(Number);
      else delete focus[url];
      keep(focusKey, focus);
      await loadArt();
      changed();
    });
  });
  // A thumbnail that fails tries the image CDN and the file on its own site; when nothing works it says so.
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

  // ---- The start: the artwork loads while the fonts do. The site's own colours come first; saved colours
  // are for a site that names none.
  showContrast();
  const art = loadArt().catch(() => {});
  try {
    siteFonts = await loadSiteFonts(kit);
    const fontsStatus = document.querySelector('[data-site-fonts-status]');
    if (fontsStatus && Object.keys(kit.site?.fonts ?? {}).length && !Object.keys(siteFonts).length) fontsStatus.textContent = '(could not load them)';
  } catch {
    // CampBuddy's fonts then.
  }
  setFonts();
  await art;
  await fontsReady();
  forgetMetrics();
  if (sitePalette) setColors(sitePalette, 'From the WordCamp site.');
  else if (!kit.colorsSaved) await fromLogo(false);
}
