// The guide as a game (owner-approved, 1 Dec 2026): a WordCamp passport with a stamp per chapter,
// a level from the stamps, a "words I knew" quiz on the glossary and a packing checklist.
// Everything stays on this device (localStorage, guarded) and nothing is sent anywhere — no
// analytics events. Without this script the guide reads as before: the passport stays hidden,
// the glossary is plain <details>, the checklist boxes still tick.
//
// Markup: attendee/partials/guide-body.blade.php ([data-guide-passport], [data-guide-chapter],
// [data-guide-words], [data-guide-bag]). Styles: components/_guide.scss (.guide-passport …).

const KEY = 'cb:guide-play:v1';

/** The level for `stamped` of `total` chapters: Newcomer, Explorer from 3, WordCamp-ready when all are stamped. */
export function levelFor(stamped, total) {
  if (total > 0 && stamped >= total) return 'WordCamp-ready';
  return stamped >= 3 ? 'Explorer' : 'Newcomer';
}

export function load(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    return {
      stamps: saved?.stamps && typeof saved.stamps === 'object' ? saved.stamps : {},
      words: saved?.words && typeof saved.words === 'object' ? saved.words : {},
      bag: saved?.bag && typeof saved.bag === 'object' ? saved.bag : {},
    };
  } catch {
    return { stamps: {}, words: {}, bag: {} };
  }
}

export function save(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private mode or storage full: the game still works for this visit.
  }
}

export function initGuidePlay(doc = globalThis.document, win = globalThis.window) {
  const passport = doc.querySelector('[data-guide-passport]');
  if (!passport) return null;

  const state = load(win?.localStorage);
  const chapters = Array.from(doc.querySelectorAll('[data-guide-chapter]'));
  const total = chapters.length;
  const words = Array.from(doc.querySelectorAll('[data-guide-words] details[data-track-term]'));
  const bagItems = Array.from(doc.querySelectorAll('[data-guide-bag] input[type="checkbox"]'));
  const live = passport.querySelector('[data-guide-live]');

  const persist = () => save(state, win?.localStorage);
  const count = (name, value) => {
    const el = passport.querySelector(`[data-guide-count="${name}"]`);
    if (el) el.textContent = String(value);
  };

  function paint() {
    const stamped = chapters.filter((c) => state.stamps[c.dataset.guideChapter]).length;
    const level = levelFor(stamped, total);

    passport.querySelectorAll('[data-guide-stamp]').forEach((seal) => {
      seal.classList.toggle('is-stamped', Boolean(state.stamps[seal.dataset.guideStamp]));
    });
    doc.querySelectorAll('.guide-jump a[href^="#"]').forEach((a) => {
      const id = a.getAttribute('href').slice(1);
      const chapter = chapters.find((c) => c.id === id);
      a.classList.toggle('is-stamped', Boolean(chapter && state.stamps[chapter.dataset.guideChapter]));
    });

    const levelEl = passport.querySelector('[data-guide-level]');
    if (levelEl) levelEl.textContent = level;
    passport.dataset.level = level.toLowerCase().replace(/[^a-z]+/g, '-');
    count('stamps', stamped);
    count('words', words.filter((d) => state.words[d.dataset.trackTerm]).length);
    count('bag', bagItems.filter((i) => state.bag[i.dataset.guideBagItem]).length);

    const done = total > 0 && stamped >= total;
    passport.classList.toggle('is-complete', done);
    const doneEl = passport.querySelector('[data-guide-done]');
    if (doneEl) doneEl.hidden = !done;
  }

  function stamp(chapter) {
    const key = chapter.dataset.guideChapter;
    if (state.stamps[key]) return;
    state.stamps[key] = Date.now();
    persist();
    paint();
    const seal = passport.querySelector(`[data-guide-stamp="${key}"]`);
    seal?.classList.add('is-fresh');
    win?.setTimeout?.(() => seal?.classList.remove('is-fresh'), 900);
    const stamped = chapters.filter((c) => state.stamps[c.dataset.guideChapter]).length;
    if (live) live.textContent = `Stamped: ${chapter.dataset.guideChapterLabel || key}. ${stamped} of ${total}.`;
  }

  // A chapter is stamped once its end has been on screen (a sentinel at its foot).
  if (typeof win?.IntersectionObserver === 'function') {
    const observer = new win.IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const chapter = entry.target.closest('[data-guide-chapter]');
        if (chapter) stamp(chapter);
        observer.unobserve(entry.target);
      }
    });
    chapters.forEach((chapter) => {
      if (state.stamps[chapter.dataset.guideChapter]) return;
      const end = doc.createElement('span');
      end.className = 'guide-chapter-end';
      end.setAttribute('aria-hidden', 'true');
      chapter.append(end);
      observer.observe(end);
    });
  }

  // Words quiz: an answer row inside each open term; the summary shows the answer.
  words.forEach((details) => {
    const term = details.dataset.trackTerm;
    const row = doc.createElement('div');
    row.className = 'guide-term__answer';
    const ask = doc.createElement('span');
    ask.className = 'guide-term__ask';
    ask.textContent = 'Did you know this one?';
    row.append(ask);
    for (const [answer, label] of [['knew', 'I knew it'], ['new', 'New to me']]) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'guide-term__btn';
      button.dataset.answer = answer;
      button.textContent = label;
      button.addEventListener('click', () => {
        state.words[term] = answer;
        details.dataset.guideWord = answer;
        persist();
        paint();
      });
      row.append(button);
    }
    details.append(row);
    if (state.words[term]) details.dataset.guideWord = state.words[term];
  });

  // Packing checklist: each box remembers itself.
  bagItems.forEach((input) => {
    input.checked = Boolean(state.bag[input.dataset.guideBagItem]);
    input.addEventListener('change', () => {
      if (input.checked) state.bag[input.dataset.guideBagItem] = true;
      else delete state.bag[input.dataset.guideBagItem];
      persist();
      paint();
    });
  });

  passport.querySelector('[data-guide-reset]')?.addEventListener('click', () => {
    state.stamps = {};
    state.words = {};
    state.bag = {};
    persist();
    words.forEach((d) => delete d.dataset.guideWord);
    bagItems.forEach((i) => { i.checked = false; });
    if (live) live.textContent = 'Your passport is blank again.';
    paint();
  });

  paint();
  passport.hidden = false;

  return { state, paint };
}
