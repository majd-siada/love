// Hands out pre-written lines, never the same one twice while there are others
// left, preferring lines this visitor has not seen on any earlier visit.
//
// Lines live in data/phrases as numbered collections per theme. Only the first
// is fetched at the start; the next is fetched when a theme runs low.

const KEY = 'ilu.seen';
const LOW = 40; // fetch the next collection when fewer never-seen lines remain

export function createPhraseBook({ manifest, load, store, random = Math.random }) {
  const themes = Object.fromEntries(Object.keys(manifest).map((theme) =>
    [theme, { lines: [], files: [...manifest[theme]], loading: null }]));
  const used = new Set(); // taken during this visit
  const pinned = new Set(); // on the roses for good, never recycled

  // Every line ever shown, least recently shown first.
  let history = [];
  try {
    history = JSON.parse(store?.getItem(KEY)) ?? [];
  } catch {
    history = [];
  }
  const seen = new Map(history.map((text, i) => [text, i]));
  let clock = history.length;
  let dirty = false;

  const unheard = (t) => t.lines.filter((line) => !used.has(line) && !seen.has(line)).length;

  /** Open collections until the theme has enough new things to say. */
  async function stock(theme, enough) {
    const t = themes[theme];
    do {
      const before = t.lines.length;
      await more(theme);
      if (t.lines.length === before) return;
    } while (t.files.length && unheard(t) < enough);
  }

  function more(theme) {
    const t = themes[theme];
    if (!t.files.length) return t.loading ?? Promise.resolve();
    const file = t.files.shift();
    t.loading = load(file).then(
      (lines) => { t.lines.push(...lines); },
      // A failed fetch is retried the next time the theme runs low.
      () => { t.files.unshift(file); },
    );
    return t.loading;
  }

  /** A line of `theme` no wider than `maxEm`, or null if none is that short. */
  function take(theme, maxEm, widthOf, { pin = false, fresh: onlyNew = false } = {}) {
    const t = themes[theme];
    const fitting = t.lines.filter((text) => widthOf(text) <= maxEm);
    if (!fitting.length) return null;
    let open = fitting.filter((text) => !used.has(text));
    if (!open.length) {
      // The theme has said everything: start again, except what is on the roses.
      for (const text of t.lines) if (!pinned.has(text)) used.delete(text);
      open = fitting.filter((text) => !used.has(text));
      if (!open.length) return null;
    }
    const fresh = open.filter((text) => !seen.has(text));
    if (onlyNew && !fresh.length) return null;
    const text = fresh.length
      ? fresh[Math.floor(random() * fresh.length)]
      : open.reduce((a, b) => (seen.get(a) <= seen.get(b) ? a : b));
    used.add(text);
    if (pin) pinned.add(text);
    if (t.files.length && unheard(t) < LOW) more(theme);
    return text;
  }

  /** Record that a line really appeared on screen. */
  function shown(text) {
    if (seen.has(text) && seen.get(text) >= history.length) return;
    seen.set(text, clock++);
    dirty = true;
  }

  function save() {
    if (!dirty) return;
    dirty = false;
    const order = [...seen].sort((a, b) => a[1] - b[1]).map(([text]) => text);
    try {
      store?.setItem(KEY, JSON.stringify(order));
    } catch {
      // Private windows may refuse; repeats are then only tracked for this visit.
    }
  }

  return {
    take, shown, save,
    ready: (enough = LOW) => Promise.all(Object.keys(themes).map((theme) => stock(theme, enough))),
    get size() { return Object.values(themes).reduce((n, t) => n + t.lines.length, 0); },
  };
}
