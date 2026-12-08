// The studio's Reels tab: the chosen reel plays by itself, silently and on a
// loop, while its template, animation, effects, hook, colours, music mood and
// captions are edited and kept in this browser; "Play with music", "Make
// video", every reel in one ZIP, and Stop, which ends whichever is running.

import { asCaptions, captionBox, captionsText, forReel } from '../social-captions.js';
import { zipStore } from '../zip-store.js';
import { soundtrack } from './audio.js';
import { fontsReady } from './fonts.js';
import { button, check, copyButton, el, fileOf, heading, ownColors, progressBar, save, select, textFile } from './page.js';
import { REEL_ANIMS, REEL_EFFECTS, REEL_TEMPLATES, drawFrame, prepare, templateOf } from './reels.js';
import { forget, keep, keyOf, load } from './store.js';
import { VIDEO, canEncode, encodeMp4, isAbort, recordRealtime } from './video.js';

const MOOD_LABELS = [['', 'Picked for this reel'], ['bright', 'Bright'], ['drive', 'Driving'], ['warm', 'Warm'], ['soft', 'Soft (no drums)']];
const seconds = (s) => `${Math.round(s)} s`;

/** One reel per post, in the campaign's order. `post` = { key, label, content(), captions() }: the post as it stands. */
export function reelList(posts) {
  return posts.map((post, i) => ({
    key: `post-${post.key}`,
    title: post.label,
    variant: i,
    // A thank-you is soft, whatever its template; any other reel sounds like its template.
    mood: post.key === 'thank-you' ? 'soft' : null,
    // The Instagram one points to the QR at the reel's end.
    captions: () => forReel(post.captions?.() ?? asCaptions('')),
    build: () => { const content = post.content(); return { content, label: post.label, utm: content.key ?? post.key }; },
  }));
}

/** `studio` = { kit, colors, ready }, `posts`: the posts panel's live list. */
export function setUpReels({ kit, colors, ready }, posts) {
  const root = document.querySelector('[data-social-reels]');
  if (!root) return null;
  const [listEl, rail, status, musicEl, fileEl, trackEl, volumeEl, allBtn, stopBtn] = ['list', 'rail', 'status', 'music', 'file', 'track', 'volume', 'all', 'stop'].map((name) => root.querySelector(`[data-reel-${name}]`));
  const bar = progressBar(root.querySelector('[data-reel-progress]'));
  const say = (text) => { if (status) status.textContent = text; };
  const rows = new Map();
  let current = null;
  // What is going on: the silent loop, a reel played with its music, or a video being made.
  let live = null;
  let playing = null;
  let making = null;

  const musicRows = () => {
    fileEl?.closest('[data-reel-file-row]')?.classList.toggle('hidden', musicEl?.value !== 'file');
    trackEl?.closest('[data-reel-track-row]')?.classList.toggle('hidden', musicEl?.value !== 'library');
  };
  musicRows();
  musicEl?.addEventListener('change', musicRows);
  const music = () => ({ mode: musicEl?.value ?? 'auto', file: fileEl?.files?.[0] ?? null, url: trackEl?.value ?? '', volume: Number(volumeEl?.value ?? 100) / 100 });

  const build = async (item) => {
    // The kit's fonts, artwork and colours first, so no reel is built without them.
    await ready;
    await fontsReady();
    return prepare(item, kit, item.colors ?? colors);
  };

  // ---- Playing
  const panelOpen = () => !root.hidden && root.closest('dialog')?.open !== false;
  const stopLive = () => { if (live) cancelAnimationFrame(live.raf); live = null; };
  const stopPlaying = () => {
    const run = playing;
    playing = null;
    if (!run) return;
    try { run.source?.stop(); } catch { /* not started yet */ }
    run.ac?.close();
  };
  const startLive = async () => {
    stopLive();
    const row = rows.get(current);
    if (!row || !panelOpen() || playing || making) return;
    const run = { raf: 0 };
    live = run;
    row.note.textContent = 'Getting the preview ready…';
    let reel;
    try {
      reel = await build(row.item);
    } catch (e) {
      row.note.textContent = `Preview failed: ${e?.message ?? e}`;
      return;
    }
    if (live !== run) return;
    row.note.textContent = `${seconds(reel.duration)} · ${reel.tpl.label} · live preview, no sound`;
    const ctx = row.canvas.getContext('2d');
    const t0 = performance.now();
    const tick = () => {
      if (live !== run) return;
      drawFrame(ctx, reel, ((performance.now() - t0) / 1000) % reel.duration);
      run.raf = requestAnimationFrame(tick);
    };
    tick();
  };
  const play = async ({ item, canvas }) => {
    stopPlaying();
    stopLive();
    const run = { key: item.key };
    playing = run;
    say(`Getting “${item.title}” ready…`);
    try {
      const reel = await build(item);
      const audio = await soundtrack(reel, music());
      if (playing !== run) return;
      if (audio) {
        run.ac = new AudioContext();
        run.source = run.ac.createBufferSource();
        run.source.buffer = audio;
        run.source.connect(run.ac.destination);
        run.source.start();
        run.from = run.ac.currentTime;
      }
      say(`Playing “${item.title}” (${seconds(reel.duration)}).`);
      const ctx = canvas.getContext('2d');
      const t0 = performance.now();
      const tick = () => {
        if (playing !== run) return;
        // With music its clock leads, so the cuts stay on the beat.
        const time = run.ac?.state === 'running' ? run.ac.currentTime - run.from : (performance.now() - t0) / 1000;
        drawFrame(ctx, reel, Math.min(time, reel.duration - 1 / VIDEO.fps));
        if (time < reel.duration) requestAnimationFrame(tick);
        else {
          stopPlaying();
          say(`“${item.title}”: ${seconds(reel.duration)}. Make the video to download it.`);
          startLive();
        }
      };
      tick();
    } catch (e) {
      if (playing !== run) return;
      stopPlaying();
      say(`Preview failed: ${e?.message ?? e}`);
      startLive();
    }
  };

  // ---- Making
  /** Runs `work(signal)` with every Make button off; Stop aborts it. */
  const guard = async (work) => {
    if (making) return;
    making = new AbortController();
    stopPlaying();
    stopLive();
    const buttons = [allBtn, ...root.querySelectorAll('[data-reel-make]')].filter(Boolean);
    buttons.forEach((b) => { b.disabled = true; });
    try {
      await work(making.signal);
    } catch (e) {
      say(isAbort(e) ? 'Stopped. Nothing was downloaded.' : `That didn't work: ${e?.message ?? e}. Try again, or in Chrome on a computer.`);
    } finally {
      making = null;
      bar(null);
      buttons.forEach((b) => { b.disabled = false; });
      startLive();
    }
  };
  const make = async (item, signal, onProgress) => {
    const halt = () => { if (signal.aborted) throw new DOMException('Stopped', 'AbortError'); };
    const reel = await build(item);
    halt();
    const audio = await soundtrack(reel, music());
    halt();
    const film = await canEncode() ? encodeMp4 : recordRealtime;
    const blob = await film(reel, (ctx, time) => drawFrame(ctx, reel, time), audio, { onProgress, signal });
    return { blob, silent: Boolean(reel.silent), name: `${kit.event.slug}-reel-${item.key}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}` };
  };

  // Every edit replays the chosen reel from its start, with the edit in: with music when the music is what
  // changed (`sound`) or when it was playing with music, else the silent loop. Not while a video is made.
  let soon = 0;
  const replay = (key, sound = false) => {
    if (key !== current || making) return;
    clearTimeout(soon);
    soon = setTimeout(() => {
      const row = rows.get(key);
      if (!row || key !== current || making || !panelOpen()) return;
      if (sound || playing?.key === key) play(row);
      else startLive();
    }, 350);
  };

  // ---- One reel: its preview on the left, its edits on the right.
  const reelRow = (item) => {
    const store = keyOf(kit.event.slug, 'reel', item.key);
    const saved = load(store);
    const its = REEL_TEMPLATES[templateOf({ ...item, template: null })].label;
    const canvas = el('canvas', 'block aspect-[9/16] max-h-[45vh] sm:max-h-[55vh] lg:max-h-full lg:h-[calc(100dvh-11rem)] w-auto max-w-full rounded-xl border border-line bg-paper-soft shadow-lg');
    canvas.width = VIDEO.width;
    canvas.height = VIDEO.height;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `${item.title} preview`);
    const note = el('p', 'text-xs text-muted', '');

    const tpl = select('Template', [['', `Its own (${its})`], ...Object.entries(REEL_TEMPLATES).map(([key, t]) => [key, t.label])], saved.template);
    const anim = select('Animation', [['', "The template's"], ...Object.entries(REEL_ANIMS)], saved.anim);
    const tplNow = () => REEL_TEMPLATES[templateOf({ ...item, template: tpl.input.value || null })];
    const fx = Object.entries(REEL_EFFECTS).map(([key, label]) => check(label, saved.effects?.[key] ?? Boolean(tplNow().effects[key]), key));
    const fxNow = () => Object.fromEntries(fx.map(({ input }) => [input.dataset.key, input.checked]));
    // A template brings its own effects, until they are set by hand.
    let ownFx = Boolean(saved.effects);
    const showFx = () => fx.forEach(({ input }) => { input.checked = Boolean(tplNow().effects[input.dataset.key]); });
    const hook = el('input', 'cb-input mt-1');
    hook.type = 'text';
    hook.maxLength = 120;
    hook.placeholder = 'The words of the first three seconds';
    hook.value = saved.hook ?? '';
    const hookLabel = el('label', 'cb-label block', 'Hook (opening words, *word* = highlighted)');
    hookLabel.append(hook);
    const own = ownColors('reel', colors, saved);
    const mood = select('Music mood', MOOD_LABELS, saved.mood);
    const pics = check('Photos and logos (off: initials and names)', saved.pictures ?? true);
    const captions = captionBox({ defaults: item.captions(), edited: saved.captions, onEdit: () => remember(), rows: 6 });

    // What the reel is made with: these edits on top of the page's.
    const apply = () => Object.assign(item, {
      hook: hook.value,
      colors: own.values(),
      moodOverride: mood.input.value || null,
      noPictures: !pics.input.checked,
      template: tpl.input.value || null,
      anim: anim.input.value || null,
      effects: ownFx ? fxNow() : null,
      captionsNow: () => captions.values(),
    });
    const remember = () => {
      apply();
      keep(store, { hook: hook.value, ...own.saved(), mood: mood.input.value, pictures: pics.input.checked, template: tpl.input.value, anim: anim.input.value, effects: ownFx ? fxNow() : undefined, captions: captions.edited() });
    };
    apply();
    const changed = () => { remember(); replay(item.key); };
    hook.addEventListener('input', changed);
    own.onChange(changed);
    [anim.input, pics.input].forEach((input) => input.addEventListener('change', changed));
    fx.forEach(({ input }) => input.addEventListener('change', () => { ownFx = true; changed(); }));
    tpl.input.addEventListener('change', () => { if (!ownFx) showFx(); changed(); });
    mood.input.addEventListener('change', () => { remember(); replay(item.key, true); });

    const row = { item, canvas, note, captions, follow: own.follow };
    const [playBtn, makeBtn, copyBtn, undoBtn] = [button('Play with music'), button('Make video', 'primary'), button(''), button('Undo my edits')];
    playBtn.addEventListener('click', () => { if (!making) play(row); });
    makeBtn.dataset.reelMake = item.key;
    makeBtn.addEventListener('click', () => guard(async (signal) => {
      say(`Making “${item.title}”…`);
      const out = await make(item, signal, (p) => { bar(p); say(`Making “${item.title}”… ${Math.round(p * 100)} %`); });
      save(out.blob, out.name);
      say(`“${item.title}” downloaded (${(out.blob.size / 1048576).toFixed(1)} MB)${out.silent ? ', without music: this browser would not play sound here' : ''}.`);
    }));
    copyButton(copyBtn, () => captions.current());
    undoBtn.addEventListener('click', () => {
      forget(store);
      ownFx = false;
      hook.value = tpl.input.value = anim.input.value = mood.input.value = '';
      pics.input.checked = true;
      own.clear();
      showFx();
      captions.refresh(item.captions(), true);
      apply();
      replay(item.key);
    });
    const buttons = el('div', 'flex flex-wrap gap-2 border-t border-line pt-4');
    buttons.append(playBtn, makeBtn, copyBtn, undoBtn);
    const fxRow = el('div', 'flex flex-wrap gap-x-4 gap-y-2');
    fxRow.append(...fx.map((f) => f.root));

    const side = el('div', 'space-y-4 border-t border-line bg-white p-4 lg:min-h-0 lg:overflow-y-auto lg:border-t-0 lg:border-l');
    side.append(el('p', 'font-display text-lg font-bold', item.title), tpl.root, anim.root, heading('Effects'), fxRow, hookLabel, heading('Colours'), ...own.root, mood.root, pics.root, captions.root, buttons);
    const left = el('div', 'flex flex-col items-center justify-center gap-2 bg-paper-soft p-3 sm:p-4 lg:min-h-0');
    left.append(canvas, note);
    row.root = el('li', 'flex flex-col lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_24rem]');
    row.root.append(left, side);

    row.tab = el('button', 'flex w-44 sm:w-48 shrink-0 flex-col rounded-lg px-3 py-2 text-left hover:bg-paper-soft aria-[current=true]:bg-maroon/10 lg:w-full');
    row.tab.type = 'button';
    row.tab.append(el('span', 'truncate text-sm font-semibold text-ink', item.title), el('span', 'truncate text-xs text-muted', its));
    row.tab.addEventListener('click', () => { stopPlaying(); pick(item.key); });
    const li = el('li', 'shrink-0');
    li.append(row.tab);
    rail?.append(li);
    listEl.append(row.root);
    return row;
  };
  const pick = (key) => {
    current = key;
    // Its captions follow the post's as they stand now (where they weren't edited here).
    const chosen = rows.get(key);
    chosen?.captions.refresh(chosen.item.captions());
    rows.forEach((row, k) => { row.root.hidden = k !== key; row.tab.setAttribute('aria-current', String(k === key)); });
    startLive();
  };

  const items = reelList(posts);
  items.forEach((item) => rows.set(item.key, reelRow(item)));
  if (items[0]) pick(items[0].key);

  // Another choice of music, track, file or volume replays the chosen reel with it ("My own track" once a file is chosen).
  [musicEl, trackEl, fileEl, volumeEl].forEach((input) => input?.addEventListener('change', () => {
    if (musicEl?.value !== 'file' || fileEl?.files?.[0]) replay(current, true);
  }));
  document.addEventListener('studio:tab', (e) => { if (e.detail === 'reels') pick(current); else { stopPlaying(); stopLive(); } });
  document.addEventListener('studio:close', () => { stopPlaying(); stopLive(); });

  allBtn?.addEventListener('click', () => guard(async (signal) => {
    const files = [];
    const captions = [];
    for (const [i, item] of items.entries()) {
      const out = await make(item, signal, (p) => { bar((i + p) / items.length); say(`Reel ${i + 1} of ${items.length}: “${item.title}”… ${Math.round(p * 100)} %`); });
      files.push(await fileOf(out));
      captions.push(`${out.name}\n\n${captionsText(item.captionsNow())}\n`);
    }
    files.push(textFile('captions.txt', captions.join('\n')));
    save(new Blob([zipStore(files)], { type: 'application/zip' }), `${kit.event.slug}-reels.zip`);
    say(`All ${items.length} reels downloaded as one ZIP.`);
  }));
  stopBtn?.addEventListener('click', () => {
    if (making) {
      say('Stopping…');
      making.abort();
      return;
    }
    stopPlaying();
    say('Stopped.');
    startLive();
  });
  canEncode().then((ok) => {
    if (!ok) say('This browser records reels in real time (as long as each reel): keep this tab in front. Chrome on a computer makes them faster.');
  });

  return { follow: () => rows.forEach((row) => row.follow()), replay: () => replay(current) };
}
