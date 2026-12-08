// What the studio remembers, in this browser, per event: every post's, person's
// and reel's edits, and the choices of the page (design, size, quality).

export const keyOf = (slug, ...parts) => ['cb-social', slug, ...parts].join(':');

/** The saved value of a key ({} when there is none, or it can't be read). */
export function load(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? {};
  } catch {
    return {};
  }
}

/** Keeps a value; false in private mode or with a full store (the edits then last this visit). */
export function keep(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function forget(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing was kept.
  }
}
