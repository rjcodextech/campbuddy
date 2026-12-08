// What the studio's panels share on the page: building controls, showing a card,
// saving files, copying captions, choices that are remembered.

import { withPngDpi } from '../attendee/png-dpi.js';
import { asCaptions, networkLabel, xLength } from '../social-captions.js';
import { SIZES } from './layout.js';

/** Export qualities: HD is twice the platform's size, Print six times. */
export const QUALITY = { social: { scale: 2, dpi: 300 }, print: { scale: 6, dpi: 600 } };
export const COLOR_KEYS = { primary: 'Main', secondary: 'Accent', ink: 'Text', paper: 'Light' };

// ---- Controls ---------------------------------------------------------------

export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

export const heading = (text) => el('p', 'text-xs font-semibold uppercase tracking-wide text-muted', text);

export function button(label, kind = 'secondary') {
  const b = el('button', `cb-btn cb-btn-${kind} cb-btn-sm`, label);
  b.type = 'button';
  return b;
}

export function check(label, on, key = '') {
  const input = el('input', 'cb-check');
  input.type = 'checkbox';
  input.checked = on;
  input.dataset.key = key;
  const root = el('label', 'flex items-center gap-2 text-sm');
  root.append(input, ` ${label}`);
  return { input, root };
}

export function select(label, options, value = '') {
  const input = el('select', 'cb-input mt-1');
  options.forEach(([v, text]) => {
    const o = el('option', '', text);
    o.value = v;
    input.append(o);
  });
  input.value = value;
  if (input.selectedIndex < 0) input.selectedIndex = 0;
  const root = el('label', 'cb-label block', label);
  root.append(input);
  return { input, root };
}

/**
 * The four brand colours of one card or reel: "Own colours" and Reset. Until they are its own they follow
 * the event's (`brand`, live). `values()` is null while they do.
 */
export function ownColors(what, brand, saved = {}) {
  const own = check(`Own colours for this ${what}`, Boolean(saved.ownColors));
  const row = el('div', 'flex flex-wrap items-end gap-3');
  const inputs = Object.entries(COLOR_KEYS).map(([key, label]) => {
    const input = el('input', 'h-9 w-12 cursor-pointer rounded border border-line');
    input.type = 'color';
    input.value = saved.colors?.[key] ?? brand[key];
    input.dataset.key = key;
    const root = el('label', 'flex flex-col gap-1 text-xs text-muted', label);
    root.append(input);
    row.append(root);
    return input;
  });
  const reset = button('Reset');
  row.append(reset);
  return colorState(own.input, inputs, 'key', brand, { root: [own.root, row], reset });
}

/** The same, over controls the page already has (a post's). */
export function colorState(own, inputs, attr, brand, extra = {}) {
  const read = () => Object.fromEntries(inputs.map((i) => [i.dataset[attr], i.value]));
  const follow = () => inputs.forEach((i) => { i.value = brand[i.dataset[attr]]; });
  return {
    ...extra,
    inputs: [own, ...inputs],
    follow: () => { if (!own.checked) follow(); },
    clear: () => { own.checked = false; follow(); },
    // Its own colours are exactly these four: none of the site's other tones.
    values: () => (own.checked ? read() : null),
    saved: () => (own.checked ? { ownColors: true, colors: read() } : {}),
    onChange(work) {
      own.addEventListener('change', work);
      // Touching a colour is asking for it.
      inputs.forEach((i) => i.addEventListener('input', () => { own.checked = true; work(); }));
      extra.reset?.addEventListener('click', () => { follow(); work(); });
    },
  };
}

/** A row of buttons acting as one choice. */
export function choiceGroup(attr, onChange, initial = null) {
  const buttons = [...document.querySelectorAll(`[data-${attr}]`)];
  const key = attr.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  const known = (v) => buttons.some((b) => b.dataset[key] === v);
  let value = known(initial) ? initial : buttons.find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset[key] ?? buttons[0]?.dataset[key] ?? initial;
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

/** Runs `work` with the buttons off; whatever happens they come back, and a failure is said. */
export async function working(buttons, say, work) {
  if (buttons.some((b) => b.disabled)) return;
  buttons.forEach((b) => { b.disabled = true; });
  try {
    await work();
  } catch (e) {
    say(`That didn't work: ${e?.message ?? e}. Try again.`);
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
  }
}

/** A <progress> bar that shows itself while there is something to wait for (0–1), and hides on null. */
export const progressBar = (bar) => (p) => {
  if (!bar) return;
  bar.hidden = p === null;
  if (p !== null) bar.value = p;
};

/** Lets the page paint and take clicks between two heavy drawings. */
export const breathe = () => new Promise((r) => { setTimeout(r, 0); });

// ---- A card on screen ---------------------------------------------------------

const REVEAL_MS = 260;
const revealing = new WeakMap();

/**
 * Shows a card drawn off screen (`next`, every picture already in) on the studio's canvas: it fades
 * in over the card on show, so an edit never shows a blank or half-drawn moment. Instant when the
 * viewer asks for less motion.
 */
export function reveal(canvas, next) {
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
export function awaitFirst(canvas, size) {
  if (canvas.dataset.shown) return;
  const [w, h] = SIZES[size] ?? SIZES['1080x1350'];
  canvas.width = w;
  canvas.height = h;
  canvas.dataset.drawing = '1';
}

// ---- Files ----------------------------------------------------------------------

export async function canvasBlob(canvas, quality = 'social') {
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  // A browser out of memory gives no picture (Print is up to 75 megapixels).
  if (!blob) throw new Error('this picture is too large for this browser');
  return withPngDpi(blob, (QUALITY[quality] ?? QUALITY.social).dpi);
}

export function save(blob, filename) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}

export const textFile = (name, text) => ({ name, data: new TextEncoder().encode(text) });
export const fileOf = async ({ name, blob }) => ({ name, data: new Uint8Array(await blob.arrayBuffer()) });

export function slugify(text) {
  return String(text ?? '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'post';
}

// ---- Captions ---------------------------------------------------------------------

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
export function copyButton(btn, text) {
  const label = () => {
    // A button taken off the page (another person picked) stops listening.
    if (!btn.isConnected && btn.dataset.followed) document.removeEventListener('caption:network', label);
    else btn.textContent = `Copy for ${networkLabel()}`;
  };
  label();
  btn.dataset.followed = '1';
  document.addEventListener('caption:network', label);
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text());
      btn.textContent = 'Copied ✓';
    } catch {
      btn.textContent = 'Select and copy';
    }
    setTimeout(label, 2000);
  });
}
