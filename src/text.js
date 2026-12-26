// Sets straight, horizontal, whole phrases into the visible part of each shape.
// First one compliment to a petal; then, deeper still, airy layers at half the
// previous size, computed only for the rows on screen.
import { inside, subtract, touched, union } from './shapes.js';
import { PHRASES, mix } from './compliments.js';

// Deeper layers fill the whole screen, so they are given plenty of air.
export const PITCH = 3; // row spacing, in ems
const GAP = 4; // between neighbouring phrases, in ems
const PAD = 0.35; // clear air between words and any petal edge, in ems
const SEGMENT = 24; // long rows are set in stretches of about this many ems
const LABEL_LEVELS = 2; // names and mottoes belong to the first two levels

const overlaps = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

// Rows are centred on each shape, where a petal is widest.
const middle = (shape) => (shape.box[1] + shape.box[3]) / 2;

const overlapping = (shapes) => shapes.map((s, i) => shapes.slice(i + 1).filter((o) => overlaps(s.box, o.box)));

/** The x ranges of a line of type at `y` where shape `i` shows through. */
function visibleSpans(shapes, above, labels, i, y, size) {
  const y0 = y - size * 0.6, y1 = y + size * 0.6;
  const free = inside(shapes[i].points, y0, y1);
  if (!free.length) return free;
  const hidden = [];
  for (const other of above[i]) {
    if (other.box[1] < y1 && other.box[3] > y0) hidden.push(...touched(other.points, y0, y1));
  }
  for (const { box } of labels) if (box[1] < y1 && box[3] > y0) hidden.push([box[0], box[2]]);
  return subtract(free, union(hidden));
}

// Tried in this order: the widest part of a petal is usually near its middle.
const HEIGHTS = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.12, 0.88, 0.06, 0.94];

/**
 * One phrase for every petal, as large as that petal allows. Sizes are in world
 * units; `fit` is the overview scale, so the largest is 17px there and the
 * smallest becomes readable a few steps of zoom later.
 */
export function placePetals(shapes, labels, widthOf, fit) {
  const above = overlapping(shapes);
  const unused = {};
  const out = [];
  // Front petals choose first: they are the ones seen most.
  for (let i = shapes.length - 1; i >= 0; i--) {
    const shape = shapes[i];
    if (shape.kind !== 'petal') continue;
    if (!unused[shape.theme]?.length) unused[shape.theme] = [...PHRASES[shape.theme]];
    const left = unused[shape.theme];
    const [, top, , bottom] = shape.box;
    let found = null;
    for (let size = 19 / fit; !found && size > 1.8 / fit; size *= 0.9) {
      for (const h of HEIGHTS) {
        const y = top + (bottom - top) * h;
        let widest = null;
        for (const span of visibleSpans(shapes, above, labels, i, y, size)) {
          if (!widest || span[1] - span[0] > widest[1] - widest[0]) widest = span;
        }
        if (!widest) continue;
        const room = (widest[1] - widest[0]) / size - PAD * 2;
        const fits = left.filter((text) => widthOf(text) <= room);
        if (!fits.length) continue;
        const text = fits[shape.seed % fits.length];
        found = { text, x: (widest[0] + widest[1]) / 2, y, size, w: widthOf(text) * size, shape: i };
        left.splice(left.indexOf(text), 1);
        break;
      }
    }
    if (found) out.push(found);
  }
  return out;
}

export function createLayout(shapes, labels, widthOf) {
  // What lies on top of each shape and can hide part of it.
  const above = overlapping(shapes);
  let cache = new Map();
  let cachedBase = 0;

  function room(level, i, j, size) {
    const shape = shapes[i];
    const y = middle(shape) + j * size * PITCH;
    const free = visibleSpans(shapes, above, level < LABEL_LEVELS ? labels : [], i, y, size);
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
    // Stretches of one row share a margin, so their words never meet.
    const space = run.width - (run.count > 1 ? size * GAP : 0);
    const set = [];
    let used = 0;
    for (;;) {
      const lead = set.length ? size * GAP : 0;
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
      p.y = middle(shapes[i]) + j * size * PITCH;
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
    const step = size * PITCH;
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
