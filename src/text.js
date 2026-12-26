// Sets straight, horizontal, whole phrases into the visible part of each shape.
// These are the deeper layers: airy rows inside each rose, at half the size of
// the layer before, computed only for what is on screen.
import { inside, subtract, touched, union } from './shapes.js';

// Deeper layers fill the whole screen, so they are given plenty of air.
export const PITCH = 3; // row spacing, in ems
const GAP = 4; // between neighbouring lines, in ems
const PAD = 0.35; // clear air between words and the edge of a rose, in ems
const SEGMENT = 24; // long rows are set in stretches of about this many ems

const overlaps = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

// Rows are centred on each rose, where it is widest.
const middle = (shape) => (shape.box[1] + shape.box[3]) / 2;

/** `choose(shape, maxEm)` supplies each new line, or null when none fits. */
export function createLayout(shapes, widthOf, choose) {
  // What lies on top of each shape and can hide part of it.
  const above = shapes.map((s, i) => shapes.slice(i + 1).filter((o) => overlaps(s.box, o.box)));
  let cache = new Map();
  let cachedBase = 0;

  function room(i, j, size) {
    const y = middle(shapes[i]) + j * size * PITCH;
    const y0 = y - size * 0.6, y1 = y + size * 0.6;
    const hidden = [];
    for (const other of above[i]) {
      if (other.box[1] < y1 && other.box[3] > y0) hidden.push(...touched(other.points, y0, y1));
    }
    // A long row is many stretches, but only those on screen are ever set.
    const runs = [];
    for (const [a, b] of subtract(inside(shapes[i].points, y0, y1), union(hidden))) {
      const from = a + size * PAD, width = b - a - size * PAD * 2;
      if (width < size * 2) continue;
      const count = Math.max(1, Math.round(width / (size * SEGMENT)));
      const step = width / count;
      // Alternate rows step half a stretch aside, so lines never form columns.
      const aside = j % 2 && count > 1;
      runs.push({ from: aside ? from + step / 2 : from, width: step, count: aside ? count - 1 : count, sets: new Map() });
    }
    return runs;
  }

  function compose(i, j, n, run, size) {
    // Stretches of one row share a margin, so their words never meet.
    const space = run.width - (run.count > 1 ? size * GAP : 0);
    const set = [];
    let used = 0;
    for (;;) {
      const lead = set.length ? size * GAP : 0;
      const text = choose(shapes[i], (space - used - lead) / size);
      if (!text) break;
      const w = widthOf(text) * size;
      set.push({ text, x: used + lead + w / 2, w });
      used += lead + w;
    }
    const start = run.from + run.width * n + (run.width - used) / 2;
    for (const p of set) {
      p.x += start;
      p.y = middle(shapes[i]) + j * size * PITCH;
      p.size = size;
      p.shape = i;
    }
    return set;
  }

  /** Call `visit` for every line of `level` that falls inside `view`. */
  return function lines(level, base, view, visit) {
    if (base !== cachedBase || cache.size > 20000) {
      cache = new Map();
      cachedBase = base;
    }
    const size = base / 2 ** level;
    const step = size * PITCH;
    for (let i = 0; i < shapes.length; i++) {
      const { box } = shapes[i];
      if (!overlaps(box, view)) continue;
      const mid = middle(shapes[i]);
      const last = Math.floor((Math.min(box[3], view[3] + size) - mid) / step);
      for (let j = Math.ceil((Math.max(box[1], view[1] - size) - mid) / step); j <= last; j++) {
        const key = level + ':' + i + ':' + j;
        let row = cache.get(key);
        if (!row) cache.set(key, (row = room(i, j, size)));
        for (const run of row) {
          const first = Math.max(0, Math.floor((view[0] - run.from) / run.width));
          const end = Math.min(run.count - 1, Math.floor((view[2] - run.from) / run.width));
          for (let n = first; n <= end; n++) {
            let set = run.sets.get(n);
            if (!set) run.sets.set(n, (set = compose(i, j, n, run, size)));
            for (const line of set) visit(line);
          }
        }
      }
    }
  };
}
