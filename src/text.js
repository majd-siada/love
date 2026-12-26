// Sets straight, horizontal, whole phrases into the visible part of each shape.
// Every zoom level has its own arrangement at half the previous size, computed
// only for the rows on screen, so depth costs nothing until you look at it.
import { inside, subtract, touched, union } from './shapes.js';
import { PHRASES, mix } from './verses.js';

// The bouquet itself is set closely, so petals are full of words. Deeper layers
// fill the whole screen, so they are given much more air.
export const spacing = (level) => (level === 0 ? { pitch: 1.5, gap: 1.4 } : { pitch: 2.3, gap: 2.8 });
const PAD = 0.3; // clear air between words and any petal edge, in ems
const SEGMENT = 24; // long rows are set in stretches of about this many ems
const LABEL_LEVELS = 2; // names and mottoes belong to the first two levels

const overlaps = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

// Rows are centred on each shape, where a petal is widest.
const middle = (shape) => (shape.box[1] + shape.box[3]) / 2;

export function createLayout(shapes, labels, widthOf) {
  // What lies on top of each shape and can hide part of it.
  const above = shapes.map((s, i) => shapes.slice(i + 1).filter((o) => overlaps(s.box, o.box)));
  let cache = new Map();
  let cachedBase = 0;

  function room(level, i, j, size) {
    const shape = shapes[i];
    const mid = middle(shape) + j * size * spacing(level).pitch;
    const y0 = mid - size * 0.6, y1 = mid + size * 0.6;
    let free = inside(shape.points, y0, y1);
    if (free.length) {
      const hidden = [];
      for (const other of above[i]) {
        if (other.box[1] < y1 && other.box[3] > y0) hidden.push(...touched(other.points, y0, y1));
      }
      if (level < LABEL_LEVELS) {
        for (const { box } of labels) if (box[1] < y1 && box[3] > y0) hidden.push([box[0], box[2]]);
      }
      free = subtract(free, union(hidden));
    }
    // A long row is many stretches, but only those on screen are ever set.
    const runs = [];
    for (const [a, b] of free) {
      const from = a + size * PAD, width = b - a - size * PAD * 2;
      if (width < size * 2) continue;
      const count = Math.max(1, Math.round(width / (size * SEGMENT)));
      runs.push({ from, width: width / count, count, sets: new Map() });
    }
    return runs;
  }

  function compose(level, i, j, n, run, size) {
    const list = PHRASES[shapes[i].theme];
    // Where this place starts reading; neighbours start elsewhere.
    let turn = shapes[i].seed + j * 5 + n * 11 + level * 3;
    const { pitch, gap } = spacing(level);
    // Stretches of one row share a margin, so their words never meet.
    const space = run.width - (run.count > 1 ? size * gap : 0);
    const set = [];
    let used = 0;
    for (;;) {
      const lead = set.length ? size * gap : 0;
      const room = (space - used - lead) / size;
      // Choose evenly among everything that fits, so no short phrase dominates.
      const fits = list.filter((text) => widthOf(text) <= room && !set.some((p) => p.text === text));
      if (!fits.length) break;
      const text = fits[((turn % fits.length) + fits.length) % fits.length];
      const w = widthOf(text) * size;
      set.push({ text, x: used + lead + w / 2, w, tone: (turn >>> 0) % 3 });
      used += lead + w;
      turn += 7;
    }
    const start = run.from + run.width * n + (run.width - used) / 2;
    for (const p of set) {
      p.x += start;
      p.y = middle(shapes[i]) + j * size * pitch;
      p.size = size;
      p.shape = i;
    }
    return set;
  }

  /** Call `visit` for every phrase of `level` that falls inside `view`. */
  return function phrases(level, base, view, visit) {
    if (base !== cachedBase || cache.size > 20000) {
      cache = new Map();
      cachedBase = base;
    }
    const size = base / 2 ** level;
    const step = size * spacing(level).pitch;
    for (let i = 0; i < shapes.length; i++) {
      const { box } = shapes[i];
      if (!overlaps(box, view)) continue;
      const mid = middle(shapes[i]);
      const last = Math.floor((Math.min(box[3], view[3] + size) - mid) / step);
      for (let j = Math.ceil((Math.max(box[1], view[1] - size) - mid) / step); j <= last; j++) {
        const key = level + ':' + i + ':' + j;
        let row = cache.get(key);
        if (!row) cache.set(key, (row = room(level, i, j, size)));
        for (const run of row) {
          const first = Math.max(0, Math.floor((view[0] - run.from) / run.width));
          const end = Math.min(run.count - 1, Math.floor((view[2] - run.from) / run.width));
          for (let n = first; n <= end; n++) {
            let set = run.sets.get(n);
            if (!set) run.sets.set(n, (set = compose(level, i, j, n, run, size)));
            for (const phrase of set) visit(phrase);
          }
        }
      }
    }
  };
}
