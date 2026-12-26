// Sets whole, straight, horizontal phrases inside outlines. A row is fitted to
// its petal by choosing phrases and then sizing them evenly, never by bending
// or stretching letters.
import { inside, subtract, touched, union } from './shapes.js';

const PITCH = 1.24; // row spacing, in ems
const ABOVE = 0.5, BELOW = 0.7; // the room a row and its finer line take, in ems
const GAP = 0.45; // between phrases of one row, in ems
const SMALLEST = 0.62; // how far a phrase may shrink to fit a narrow place
const LARGEST = 1.12;
const CLEAR = 2.6; // dark air between one petal and the next, in world units
export const CHILD = 0.14; // the size of the finer line beneath a line
const DROP = 0.55; // and how far beneath, both in ems of the line above

/** Where the vertical line at `x` first enters and last leaves the outline. */
function span(points, x) {
  let top = Infinity, bottom = -Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j], [bx, by] = points[i];
    if (ax > x === bx > x) continue;
    const y = ay + ((x - ax) / (bx - ax)) * (by - ay);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return [top, bottom];
}

/** 0 at the lit upper lip, 2 in the shadow below. */
function shade(points, tones, x, y) {
  const [top, bottom] = span(points, x);
  const depth = bottom > top ? (y - top) / (bottom - top) : 0.5;
  return tones[depth < 0.19 ? 0 : depth < 0.62 ? 1 : 2];
}

/** Phrases for a stretch `width` wide at about `size`; empty if none can fit. */
export function row(width, size, take, widthOf) {
  const lines = [];
  let used = 0; // in ems
  const room = width / size;
  for (;;) {
    const lead = lines.length ? GAP : 0;
    const left = room - used - lead;
    // The first may be shrunk to fit; later ones only squeeze in a little.
    const text = take(lines.length ? left * 1.08 : left / SMALLEST);
    if (!text) break;
    const em = widthOf(text);
    lines.push({ text, em, x: used + lead + em / 2 });
    used += lead + em;
  }
  if (!lines.length) return lines;
  const scale = Math.max(SMALLEST, Math.min(LARGEST, room / used));
  const start = (width - used * size * scale) / 2;
  for (const line of lines) {
    line.size = size * scale;
    line.x = start + line.x * size * scale;
  }
  return lines;
}

/** Every line of the picture. Front shapes are set first, to get fresh words. */
export function typeset(shapes, take, widthOf) {
  const out = [];
  for (let i = shapes.length - 1; i >= 0; i--) {
    const { points, box, size, tones, theme } = shapes[i];
    const above = shapes.slice(i + 1).filter((o) =>
      o.box[0] < box[2] && o.box[2] > box[0] && o.box[1] < box[3] && o.box[3] > box[1]);
    const up = size * ABOVE, down = size * BELOW;
    for (let y = box[1] + up; y <= box[3] - down; y += size * PITCH) {
      const hidden = [];
      for (const other of above) {
        if (other.box[1] < y + down && other.box[3] > y - up) {
          for (const [a, b] of touched(other.points, y - up, y + down)) hidden.push([a - CLEAR, b + CLEAR]);
        }
      }
      for (const [a, b] of subtract(inside(points, y - up * 0.6, y + down * 0.95), union(hidden))) {
        for (const line of row(b - a, size, (maxEm) => take(theme, maxEm), widthOf)) {
          line.x += a;
          line.y = y;
          line.theme = theme;
          line.color = shade(points, tones, line.x, y);
          out.push(line);
        }
      }
    }
  }
  return out;
}

/** The finer phrases hidden beneath one line, set the first time they are wanted. */
export function finer(line, take, widthOf) {
  if (!line.under) {
    const width = line.em * line.size;
    const size = line.size * CHILD;
    line.under = row(width, size, (maxEm) => take(line.theme, maxEm), widthOf);
    for (const child of line.under) {
      child.x += line.x - width / 2;
      child.y = line.y + line.size * DROP;
      child.theme = line.theme;
      child.color = line.color;
    }
  }
  return line.under;
}
