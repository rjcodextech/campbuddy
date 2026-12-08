// The studio's People cards tab: a role filter and a search on the left, the
// chosen person's card with their captions, colours and effects on the right,
// kept in this browser per person, and everyone on the list in one ZIP.

import { asCaptions, captionBox, captionsText } from '../social-captions.js';
import { zipStore } from '../zip-store.js';
import { QUALITY, awaitFirst, breathe, button, canvasBlob, check, copyButton, el, fileOf, heading, ownColors, progressBar, reveal, save, slugify, textFile, working } from './page.js';
import { drawPersonCard } from './people.js';
import { forget, keep, keyOf, load } from './store.js';

const EFFECTS = { glow: 'Glow', dots: 'Dots', waves: 'Waves' };
// Same role, same artwork: every organizer's card has one piece, every speaker's the next…
const ROLE_ART = ['organizer', 'speaker', 'volunteer', 'sponsor', 'media_partner', 'microsponsor', 'table_lead'];

export function setUpPeople({ kit, colors, size, design, quality, ready }) {
  const grid = document.querySelector('[data-people-grid]');
  if (!grid) return null;
  const [roleEl, searchEl, rail, status, zipBtn] = ['role', 'search', 'rail', 'status', 'zip'].map((name) => document.querySelector(`[data-people-${name}]`));
  const bar = progressBar(document.querySelector('[data-people-progress]'));
  const say = (text) => { if (status) status.textContent = text; };
  kit.people.forEach((person) => { const i = ROLE_ART.indexOf(person.roles?.[0]); person.artIndex = i < 0 ? ROLE_ART.length : i; });
  const idOf = (person) => String(person.id ?? slugify(person.name));
  const storeOf = (person) => keyOf(kit.event.slug, 'person', idOf(person));
  let selected = null;
  let follow = () => {};

  const chosen = () => {
    const role = roleEl?.value ?? '';
    const q = (searchEl?.value ?? '').trim().toLowerCase();
    return kit.people.filter((p) => (!role || (role === 'card' ? Boolean(p.card) : p.roles.includes(role))) && (!q || p.name.toLowerCase().includes(q)));
  };

  // The card on the left; captions, colours and effects on the right. `before`: the card on show until now
  // (another person, another design): the new one fades in over it.
  function personRow(person, before) {
    const saved = load(storeOf(person));
    const captions = captionBox({ defaults: person.captions ?? person.caption, edited: saved.captions, onEdit: () => remember(), rows: 6 });
    const own = ownColors('card', colors, saved);
    const fx = Object.entries(EFFECTS).map(([key, label]) => check(label, saved.effects?.[key] ?? true, key));
    const effects = () => Object.fromEntries(fx.map(({ input }) => [input.dataset.key, input.checked]));
    const remember = () => keep(storeOf(person), { captions: captions.edited(), ...own.saved(), ...(Object.values(effects()).includes(false) ? { effects: effects() } : {}) });
    const paint = (canvas, scale = 1) => drawPersonCard(canvas, size(), design(), { ...person, effects: effects() }, kit, own.values() ?? colors, scale);

    const canvas = el('canvas', 'block max-h-[45vh] sm:max-h-[55vh] lg:max-h-[calc(100dvh-11rem)] w-auto max-w-full rounded-xl border border-line bg-white shadow-lg');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `${person.name}'s card`);
    if (before?.dataset.shown) {
      canvas.width = before.width;
      canvas.height = before.height;
      canvas.getContext('2d').drawImage(before, 0, 0);
      canvas.dataset.shown = '1';
    } else awaitFirst(canvas, size());
    let drawing = ready;
    let wanted = 0;
    const draw = () => {
      const mine = ++wanted;
      drawing = drawing.then(async () => {
        if (mine !== wanted) return;
        const next = document.createElement('canvas');
        await paint(next);
        if (mine === wanted) reveal(canvas, next);
      }).catch((e) => { delete canvas.dataset.drawing; console.error(`Studio: ${person.name}`, e); });
    };
    const changed = () => { remember(); draw(); };
    fx.forEach(({ input }) => input.addEventListener('change', changed));
    own.onChange(changed);
    follow = own.follow;

    const actions = el('div', 'flex flex-wrap gap-2 border-t border-line pt-4');
    const [dl, cp, undo] = [button('Download', 'primary'), button('Copy caption'), button('Undo my edits')];
    const note = el('p', 'text-xs text-muted');
    note.setAttribute('aria-live', 'polite');
    dl.addEventListener('click', () => working([dl], (text) => { note.textContent = text; }, async () => {
      note.textContent = 'Making the picture…';
      await ready;
      await breathe();
      const out = document.createElement('canvas');
      await paint(out, QUALITY[quality()].scale);
      save(await canvasBlob(out, quality()), `${slugify(person.name)}-${design()}-${quality()}.png`);
      out.width = out.height = 1;
      note.textContent = '';
    }));
    copyButton(cp, () => captions.current());
    undo.addEventListener('click', () => {
      forget(storeOf(person));
      captions.refresh(person.captions ?? person.caption, true);
      own.clear();
      fx.forEach(({ input }) => { input.checked = true; });
      draw();
    });
    actions.append(dl, cp, undo);

    const fxRow = el('div', 'flex flex-wrap gap-x-4 gap-y-2');
    fxRow.append(...fx.map((f) => f.root));
    const side = el('div', 'space-y-4 border-t border-line bg-white p-4 lg:min-h-0 lg:overflow-y-auto lg:border-t-0 lg:border-l');
    side.append(el('p', 'text-base font-semibold', person.name), captions.root, heading('Colours'), ...own.root, heading('Effects'), fxRow, actions, note);
    const left = el('div', 'flex flex-col items-center justify-center bg-paper-soft p-3 sm:p-4 lg:min-h-0');
    left.append(canvas);
    const box = el('div', 'flex flex-col lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_24rem]');
    box.append(left, side);
    draw();
    return box;
  }

  const redraw = () => {
    const list = chosen();
    if (!list.some((p) => idOf(p) === selected)) selected = list[0] ? idOf(list[0]) : null;
    rail?.replaceChildren(...list.map((person) => {
      const b = el('button', 'flex w-44 sm:w-48 shrink-0 flex-col rounded-lg px-3 py-2 text-left hover:bg-paper-soft aria-[current=true]:bg-maroon/10 lg:w-full');
      b.type = 'button';
      b.setAttribute('aria-current', String(idOf(person) === selected));
      b.append(el('span', 'truncate text-sm font-semibold text-ink', person.name), el('span', 'truncate text-xs text-muted', person.role_labels?.[0] ?? person.roles?.[0] ?? ''));
      b.addEventListener('click', () => { selected = idOf(person); redraw(); });
      const li = el('li', 'shrink-0');
      li.append(b);
      return li;
    }));
    const person = list.find((p) => idOf(p) === selected);
    grid.replaceChildren(person ? personRow(person, grid.querySelector('canvas')) : el('p', 'p-8 text-center text-sm text-muted', kit.people.length ? 'Nobody matches.' : 'Nobody yet. Mark speakers, organizers, volunteers… on the attendee list first.'));
    say(`${list.length} ${list.length === 1 ? 'card' : 'cards'}`);
  };

  roleEl?.addEventListener('change', redraw);
  searchEl?.addEventListener('input', redraw);

  // Everyone on the list, each with their own colours, effects and captions.
  zipBtn?.addEventListener('click', () => {
    const list = chosen();
    if (list.length) working([zipBtn], say, async () => {
      try {
        await ready;
        const [wantedSize, look, grade] = [size(), design(), quality()];
        const files = [];
        const captions = [];
        const used = new Set();
        const out = document.createElement('canvas');
        for (const [i, person] of list.entries()) {
          say(`Making ${i + 1} of ${list.length}…`);
          bar(i / list.length);
          await breathe();
          const saved = load(storeOf(person));
          await drawPersonCard(out, wantedSize, look, { ...person, effects: saved.effects }, kit, saved.ownColors && saved.colors ? saved.colors : colors, QUALITY[grade].scale);
          let name = `${slugify(person.name)}.png`;
          for (let n = 2; used.has(name); n++) name = `${slugify(person.name)}-${n}.png`;
          used.add(name);
          files.push(await fileOf({ name, blob: await canvasBlob(out, grade) }));
          captions.push(`${name}\n\n${captionsText({ ...asCaptions(person.captions ?? person.caption), ...(saved.captions ?? {}) })}\n`);
        }
        out.width = out.height = 1;
        files.push(textFile('captions.txt', captions.join('\n')));
        save(new Blob([zipStore(files)], { type: 'application/zip' }), `${kit.event.slug}-people-${roleEl?.value || 'all'}-${look}-${grade}.zip`);
        say(`${list.length} cards saved in one ZIP, with captions.txt.`);
      } finally {
        bar(null);
      }
    });
  });

  document.addEventListener('studio:tab', (e) => { if (e.detail === 'people') redraw(); });
  return { redraw, follow: () => follow() };
}
