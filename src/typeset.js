// Sets whole, straight, horizontal phrases inside outlines. A row is fitted to
// its petal by choosing phrases and then sizing them evenly, never by bending
// or stretching letters.
import { contains, inside, subtract, touched, union } from './shapes.js';

const PITCH = 1.16; // row spacing, in ems
const ABOVE = 0.52, BELOW = 0.74; // the room a row and its finer line take, in ems
const GAP = 0.45; // between phrases of one row, in ems
const SMALLEST = 0.62; // how far a phrase may shrink to fit a narrow place
const LARGEST = 1.12;
const CLEAR = 2.6; // dark air between one petal and the next, in world units
// Larger words mean fewer rows, so the library has to repeat itself less.
export const WORDS = 1.25;
export const CHILD = 0.12; // the size of the finer line beneath a line
const DROP = 0.53; // and how far beneath, both in ems of the line above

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

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The colour `depth` of the way down a petal: lit lip, body, shadowed base. */
export function tint(tones, depth, light = 1) {
  const [lip, body, base] = tones.map(channels);
  const d = Math.min(1, Math.max(0, depth));
  const [from, to, t] = d < 0.45 ? [lip, body, Math.max(0, d - 0.1) / 0.35] : [body, base, (d - 0.45) / 0.55];
  // Stepped, so that neighbouring words share a colour exactly.
  const step = Math.round(t * 6) / 6;
  return `rgb(${from.map((c, i) => Math.min(255, Math.round((c + (to[i] - c) * step) * light))).join(',')})`;
}

/**
 * How much light reaches a point of a rose: a rounded head lit from the upper
 * left, dim down among the inner petals, and shaded by whatever overhangs it.
 */
function lit({ form, light = 1 }, above, x, y) {
  if (!form) return light;
  const u = (x - form.x) / form.rx, v = (y - form.y) / form.ry;
  const round = 1.04 - 0.4 * Math.max(-0.7, Math.min(1, u * 0.6 + v * 0.8));
  const hollow = 0.74 + 0.26 * Math.min(1, Math.hypot(u, v + 0.2) / 0.6);
  const reach = form.ry * 0.07;
  const cast = above.some((o) => o.form === form && contains(o.points, x - reach * 0.6, y - reach)) ? 0.46 : 1;
  return Math.round(light * round * hollow * cast * 12) / 12;
}

/** One colour, or two where the petal's curve carries the light across a line. */
function shade({ points, tones }, light, x, y, half) {
  const at = (px) => {
    const [top, bottom] = span(points, px);
    return tint(tones, bottom > top ? (y - top) / (bottom - top) : 0.5, light);
  };
  const left = at(x - half * 0.8), right = at(x + half * 0.8);
  return left === right ? left : [left, right];
}

/** Phrases for a stretch `width` wide at about `size`; empty if none can fit. */
export function row(width, size, take, widthOf, largest = LARGEST) {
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
  const scale = Math.max(SMALLEST, Math.min(largest, room / used));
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
    const { points, box, theme } = shapes[i];
    const size = shapes[i].size * WORDS;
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
      for (const [a, b] of subtract(inside(points, y - up, y + down), union(hidden))) {
        for (const line of row(b - a, size, (maxEm) => take(theme, maxEm), widthOf)) {
          line.x += a;
          line.y = y;
          line.theme = theme;
          line.color = shade(shapes[i], lit(shapes[i], above, line.x, y), line.x, y, (line.em * line.size) / 2);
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
    line.under = row(width, size, (maxEm) => take(line.theme, maxEm), widthOf, 1);
    for (const child of line.under) {
      child.x += line.x - width / 2;
      child.y = line.y + line.size * DROP;
      child.theme = line.theme;
      child.color = line.color;
    }
  }
  return line.under;
}
