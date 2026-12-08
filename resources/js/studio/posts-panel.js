// The studio's Posts tab: each campaign post's words, captions, colours, artwork
// and effects, kept in this browser as they are edited, its cards one by one,
// and Download, Share, Publish, Undo, or every post in one ZIP.

import { captionBox, captionsText } from '../social-captions.js';
import { zipStore } from '../zip-store.js';
import { pickedPost, postContent } from './content.js';
import { QUALITY, awaitFirst, breathe, canvasBlob, colorState, copyButton, fileOf, progressBar, reveal, save, shareLinks, textFile, working } from './page.js';
import { drawEventPost, planPost } from './posts.js';
import { qrLink } from './shapes.js';
import { forget, keep, keyOf, load } from './store.js';

const WORDS = ['kicker', 'headline', 'line'];

/**
 * One post's card on the page. `studio` = { kit, colors, style, size, quality, ready, later }: the live event,
 * brand colours and choices; `later(work)` queues the drawing of posts nobody is looking at.
 */
function postPanel(card, index, studio) {
  const { kit, colors, style, size, quality, ready, later } = studio;
  const post = kit.posts.find((p) => p.key === card.dataset.socialPost);
  const q = (selector) => card.querySelector(selector);
  const field = Object.fromEntries(WORDS.map((name) => [name, q(`[data-field="${name}"]`)]));
  const [newsEl, modeEl, dayEl, sessionEl] = ['[data-pick]', '[data-pick-mode]', '[data-pick-day]', '[data-pick-session]'].map(q);
  const artEl = q('[data-post-art]');
  const effectEls = [...card.querySelectorAll('[data-post-effect]')];
  const own = colorState(q('[data-post-own-colors]'), [...card.querySelectorAll('[data-post-color]')], 'postColor', colors, { reset: q('[data-post-colors-reset]') });
  const canvas = q('[data-preview]');
  const pager = q('[data-pager]');
  const store = keyOf(kit.event.slug, post.key);
  const saved = load(store);

  // ---- What is picked: the whole schedule, a day or a talk; a blog post.
  const setPick = (pick = {}) => {
    const put = (input, value) => { if (input && [...input.options].some((o) => o.value === String(value))) input.value = String(value); };
    put(modeEl, pick.mode ?? '');
    put(dayEl, pick.day);
    put(sessionEl, pick.session);
    put(newsEl, pick.news);
  };
  const pickNow = () => ({ ...(modeEl ? { mode: modeEl.value, day: dayEl?.value, session: sessionEl?.value } : {}), ...(newsEl ? { news: newsEl.value } : {}) });
  const picked = () => {
    const mode = modeEl?.value ?? '';
    dayEl?.closest('[data-pick-row]').classList.toggle('hidden', mode !== 'today');
    sessionEl?.closest('[data-pick-row]').classList.toggle('hidden', mode !== 'spotlight');
    return pickedPost(post, kit, { mode, pick: { today: dayEl?.value, spotlight: sessionEl?.value }[mode] ?? newsEl?.value ?? null });
  };
  const firstPick = pickNow();
  setPick(saved.pick);
  let now = picked();

  // ---- The words, colours, artwork and effects; only what differs from CampBuddy's own is kept.
  const captions = captionBox({ defaults: now.captions, edited: saved.captions, onEdit: () => remember() });
  q('[data-caption-slot]')?.replaceChildren(captions.root);
  const fill = (edits = {}) => {
    for (const name of WORDS) if (field[name]) field[name].value = typeof edits[name] === 'string' ? edits[name] : now.fields[name];
    if (artEl) artEl.value = [...artEl.options].some((o) => o.value === String(edits.art)) ? String(edits.art) : 'auto';
    effectEls.forEach((input) => { input.checked = edits.effects?.[input.dataset.postEffect] ?? true; });
  };
  fill(saved);
  if (saved.ownColors) {
    own.inputs[0].checked = true;
    own.inputs.slice(1).forEach((input) => { input.value = saved.colors?.[input.dataset.postColor] ?? input.value; });
  }
  const fields = () => Object.fromEntries(WORDS.map((name) => [name, field[name]?.value ?? now.fields[name]]));
  const effects = () => Object.fromEntries(effectEls.map((input) => [input.dataset.postEffect, input.checked]));
  const remember = () => {
    const words = Object.fromEntries(Object.entries(fields()).filter(([name, value]) => value !== now.fields[name]));
    const fx = effects();
    keep(store, {
      ...words,
      captions: captions.edited(),
      ...own.saved(),
      ...(artEl && artEl.value !== 'auto' ? { art: artEl.value } : {}),
      ...(Object.values(fx).includes(false) ? { effects: fx } : {}),
      ...(modeEl?.value || newsEl ? { pick: pickNow() } : {}),
    });
  };
  const postColors = () => own.values() ?? colors;
  const content = () => {
    const art = artEl?.value ?? 'auto';
    return { ...postContent(now.post, fields(), kit, now.pick), artIndex: art === 'none' ? -1 : (art === 'auto' ? index : Number(art)), artAuto: art === 'auto', effects: effects() };
  };

  // ---- The card on show. Each is drawn off screen once the kit is ready, then shown; of a burst of edits
  // (typing) only the last is drawn. `drawn` is the card as it stands, for Publish.
  let pages = [];
  let pageIndex = 0;
  let drawn = null;
  let wanted = 0;
  let drawing = ready;
  const thumb = document.querySelector(`[data-studio-thumb="${post.key}"]`);
  const plan = () => {
    pages = planPost(content(), size(), style(), postColors(), kit);
    pageIndex = Math.min(pageIndex, pages.length - 1);
    // A class, not `hidden`: the row's own `flex` would win over the attribute.
    pager?.classList.toggle('hidden', pages.length < 2);
    const label = q('[data-page-label]');
    if (label) label.textContent = `Card ${pageIndex + 1} of ${pages.length}`;
  };
  const paint = async (mine) => {
    if (mine !== wanted) return;
    plan();
    const next = document.createElement('canvas');
    await drawEventPost(next, size(), style(), pages[pageIndex], kit, postColors(), { index: pageIndex + 1, total: pages.length });
    if (mine !== wanted) return;
    drawn = next;
    reveal(canvas, next);
    if (!thumb) return;
    const t = thumb.getContext('2d');
    const k = Math.min(thumb.width / next.width, thumb.height / next.height);
    t.clearRect(0, 0, thumb.width, thumb.height);
    t.drawImage(next, (thumb.width - next.width * k) / 2, (thumb.height - next.height * k) / 2, next.width * k, next.height * k);
  };
  const redraw = () => {
    const mine = ++wanted;
    const work = () => paint(mine).catch((e) => { delete canvas.dataset.drawing; console.error(`Studio: ${post.key}`, e); });
    if (card.hidden || card.offsetParent === null) return later(work);
    drawing = drawing.then(work);
    return drawing;
  };
  awaitFirst(canvas, size());

  // ---- Edits
  const changed = () => { remember(); redraw(); };
  Object.values(field).filter(Boolean).forEach((input) => input.addEventListener('input', changed));
  [artEl, ...effectEls].filter(Boolean).forEach((input) => input.addEventListener('change', changed));
  own.onChange(changed);
  // Another day, talk or blog post: its own words and captions.
  [modeEl, dayEl, sessionEl, newsEl].filter(Boolean).forEach((input) => input.addEventListener('change', () => {
    now = picked();
    pageIndex = 0;
    for (const name of WORDS) if (field[name]) field[name].value = now.fields[name];
    captions.refresh(now.captions, true);
    changed();
  }));
  q('[data-post-reset]')?.addEventListener('click', () => {
    forget(store);
    setPick(firstPick);
    now = picked();
    pageIndex = 0;
    fill();
    own.clear();
    captions.refresh(now.captions, true);
    redraw();
  });
  pager?.querySelector('[data-prev]')?.addEventListener('click', () => { pageIndex = Math.max(0, pageIndex - 1); redraw(); });
  pager?.querySelector('[data-next]')?.addEventListener('click', () => { pageIndex = Math.min(pages.length - 1, pageIndex + 1); redraw(); });

  // ---- Out of the studio
  const links = q('[data-share-links]');
  const say = (text) => { if (links) links.textContent = text; };
  /** Every card of the post at the chosen quality, as PNG files. `onCard(done, total)`. */
  const render = async (onCard = () => {}) => {
    await ready;
    plan();
    const files = [];
    const [list, wantedSize, design, tones, grade] = [pages, size(), style(), postColors(), quality()];
    const out = document.createElement('canvas');
    for (const [i, page] of list.entries()) {
      onCard(i, list.length);
      await breathe();
      await drawEventPost(out, wantedSize, design, page, kit, tones, { index: i + 1, total: list.length }, QUALITY[grade].scale);
      files.push({ name: `${kit.event.slug}-${now.post.key}${list.length > 1 ? `-${i + 1}` : ''}-${grade}.png`, blob: await canvasBlob(out, grade) });
    }
    // A print canvas holds up to 300 MB: let it go now, not at the next clean-up.
    out.width = out.height = 1;
    return files;
  };
  const card1 = (i, n) => say(n > 1 ? `Making card ${i + 1} of ${n}…` : 'Making the picture…');

  q('[data-action="download"]').addEventListener('click', (e) => working([e.currentTarget], say, async () => {
    const files = await render(card1);
    if (files.length === 1) save(files[0].blob, files[0].name);
    else save(new Blob([zipStore([...await Promise.all(files.map(fileOf)), textFile('caption.txt', captionsText(captions.values()))])], { type: 'application/zip' }), `${kit.event.slug}-${now.post.key}-${quality()}.zip`);
    say('');
  }));
  copyButton(q('[data-action="copy"]'), () => captions.current());
  q('[data-action="share"]').addEventListener('click', (e) => working([e.currentTarget], say, async () => {
    const files = (await render(card1)).map((f) => new File([f.blob], f.name, { type: 'image/png' }));
    say('');
    if (navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files, text: captions.current() });
        return;
      } catch {
        // Cancelled or refused: the links below.
      }
    }
    links?.replaceChildren('Copy the caption and download the image, then: ', ...shareLinks(captions.values(), qrLink(kit.event.qr, now.post.key)).flatMap(([label, href], i) => {
      const a = document.createElement('a');
      Object.assign(a, { href, target: '_blank', rel: 'noopener', className: 'font-medium underline', textContent: label });
      return i ? [' · ', a] : [a];
    }));
  }));
  q('[data-action="publish"]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (!kit.publishUrl || btn.disabled) return;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Publishing…';
    try {
      await redraw();
      btn.textContent = await publish(kit, post, fields().headline || post.label, captions.values(), drawn ?? canvas);
    } catch {
      btn.textContent = 'Failed';
    }
    setTimeout(() => { btn.textContent = label; btn.disabled = false; }, 4000);
  });

  return { post, redraw, render, follow: own.follow, content, captions: () => captions.values() };
}

/** Hands the card on show to the event's webhook (the server adds image_url, hashtags and the event). Returns what to say. */
async function publish(kit, post, title, captions, canvas) {
  const body = new FormData();
  body.append('image', await canvasBlob(canvas), `${post.key}.png`);
  body.append('title', title);
  body.append('caption', captions.linkedin);
  // One per network too, for a webhook that posts to each.
  for (const [network, text] of Object.entries(captions)) body.append(`captions[${network}]`, text);
  body.append('kind', post.key);
  const res = await fetch(kit.publishUrl, {
    method: 'POST',
    headers: { 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content ?? '', Accept: 'application/json' },
    body,
  });
  const reply = await res.json().catch(() => ({}));
  return res.ok ? 'Sent ✓' : reply.message ?? 'Failed';
}

export function setUpPosts(studio) {
  const { kit, quality } = studio;
  // Posts nobody is looking at are drawn one after the other, the page free in between.
  let queue = studio.ready;
  const later = (work) => { queue = queue.then(work).then(breathe); return queue; };
  const panels = [...document.querySelectorAll('[data-social-post]')].map((card, i) => postPanel(card, i, { ...studio, later }));

  // Download all posts: every card of every post at the chosen quality, the captions and the posting plan, one ZIP.
  const zipBtns = [...document.querySelectorAll('[data-posts-zip]')];
  const notes = [...document.querySelectorAll('[data-posts-zip-status]')];
  const bars = [...document.querySelectorAll('[data-posts-zip-progress]')].map(progressBar);
  const say = (text) => notes.forEach((n) => { n.textContent = text; });
  const show = (p) => bars.forEach((bar) => bar(p));
  zipBtns.forEach((btn) => btn.addEventListener('click', () => working(zipBtns, say, async () => {
    try {
      const entries = [];
      const captions = [];
      const plan = [`Posting plan for ${kit.event.name}${kit.event.dates ? ` (${kit.event.dates})` : ''}`, ''];
      for (const [i, { post, ...panel }] of panels.entries()) {
        const n = String(i + 1).padStart(2, '0');
        const files = await panel.render((k, total) => {
          show((i + k / total) / panels.length);
          say(`Making post ${i + 1} of ${panels.length}: ${post.label}${total > 1 ? `, card ${k + 1} of ${total}` : ''}…`);
        });
        for (const f of files) entries.push(await fileOf({ name: `${n}-${f.name}`, blob: f.blob }));
        captions.push(`${n}. ${post.label}\n\n${captionsText(panel.captions())}\n`);
        plan.push(`${n}. ${post.date_label ? `${post.date_label} — ` : ''}${post.label}${post.when ? ` (${post.when})` : ''}: ${files.map((f) => `${n}-${f.name}`).join(', ')}`);
      }
      entries.push(textFile('captions.txt', captions.join('\n')), textFile('posting-plan.txt', plan.join('\n')));
      save(new Blob([zipStore(entries)], { type: 'application/zip' }), `${kit.event.slug}-posts-${quality()}.zip`);
      say(`${panels.length} posts saved in one ZIP, with captions.txt and posting-plan.txt.`);
    } finally {
      show(null);
    }
  })));

  const redrawOne = (key) => panels.find((p) => p.post.key === key)?.redraw();
  document.addEventListener('studio:post', (e) => redrawOne(e.detail));
  const onTab = (e) => { if (e.detail === 'posts') redrawOne(document.querySelector('[data-studio] [data-social-post]:not([hidden])')?.dataset.socialPost); };
  document.addEventListener('studio:tab', onTab);

  return {
    redraw: () => panels.forEach((p) => p.redraw()),
    follow: () => panels.forEach((p) => p.follow()),
    // For the reels: each post as it stands now, its words included.
    list: panels.map(({ post, content, captions }) => ({ key: post.key, label: post.label, content, captions })),
  };
}
