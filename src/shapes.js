// Flat geometry: organic outlines, and the horizontal room inside them.

/** Flatten a path of cubic segments: [start, c1, c2, end, c1, c2, end, ...]. */
export function bezierPath(points, steps = 10) {
  const out = [points[0]];
  for (let i = 0; i + 3 < points.length; i += 3) {
    const [a, b, c, d] = points.slice(i, i + 4);
    for (let n = 1; n <= steps; n++) {
      const t = n / steps, u = 1 - t;
      out.push([0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]));
    }
  }
  return out;
}

export function boxOf(points) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of points) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

// Intervals are arrays of [from, to], sorted and disjoint.
export function union(list) {
  const out = [];
  for (const [a, b] of list.sort((p, q) => p[0] - q[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

export function subtract(from, holes) {
  const out = [];
  for (let [a, b] of from) {
    for (const [c, d] of holes) {
      if (d <= a || c >= b) continue;
      if (c > a) out.push([a, c]);
      a = d;
    }
    if (a < b) out.push([a, b]);
  }
  return out;
}

/** Where the horizontal line at `y` lies inside the polygon. */
function cross(points, y) {
  const xs = [];
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j], [bx, by] = points[i];
    if (ay > y !== by > y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
  }
  xs.sort((p, q) => p - q);
  const out = [];
  for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
  return out;
}

/** The x ranges where the outline itself passes through the band y0..y1. */
function edges(points, y0, y1) {
  const out = [];
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j], [bx, by] = points[i];
    if (Math.max(ay, by) < y0 || Math.min(ay, by) > y1) continue;
    let p = ax, q = bx;
    if (ay !== by) {
      const at = (y) => ax + ((Math.min(Math.max(y, Math.min(ay, by)), Math.max(ay, by)) - ay) / (by - ay)) * (bx - ax);
      p = at(y0);
      q = at(y1);
    }
    out.push([Math.min(p, q), Math.max(p, q)]);
  }
  return out;
}

/** x ranges of a band that lie wholly inside the polygon. */
export const inside = (points, y0, y1) => subtract(cross(points, y0), union(edges(points, y0, y1)));

/** x ranges of a band that the polygon touches anywhere. */
export const touched = (points, y0, y1) => union([...cross(points, y0), ...edges(points, y0, y1)]);
