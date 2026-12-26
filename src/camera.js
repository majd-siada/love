// The camera is stored relative to the glyph that currently surrounds the
// viewport (the last entry of `path`), so numbers stay small at any depth.
// Screen coordinates are pixels measured from the centre of the viewport.
//
// A node is {x, y, s, r}: centre, em size and rotation inside its parent.
// Inside a node, its em box spans -50..50 on both axes.

export const createCamera = (x = 0, y = 0, k = 1) => ({ x, y, k, a: 0, path: [] });

function toLocal(cam, sx, sy) {
  const c = Math.cos(cam.a), s = Math.sin(cam.a);
  return [cam.x + (c * sx + s * sy) / cam.k, cam.y + (-s * sx + c * sy) / cam.k];
}

export function zoomAt(cam, sx, sy, factor) {
  const [px, py] = toLocal(cam, sx, sy);
  cam.k *= factor;
  cam.x = px - (px - cam.x) / factor;
  cam.y = py - (py - cam.y) / factor;
}

/** Turn the view about a screen point, leaving that point where it is. */
export function rotateAt(cam, sx, sy, angle) {
  const [px, py] = toLocal(cam, sx, sy);
  cam.a += angle;
  const [qx, qy] = toLocal(cam, sx, sy);
  cam.x += px - qx;
  cam.y += py - qy;
}

export function pan(cam, dx, dy) {
  [cam.x, cam.y] = toLocal(cam, -dx, -dy);
}

function intoNode(node, x, y) {
  const c = Math.cos(node.r), s = Math.sin(node.r), f = 100 / node.s;
  const dx = x - node.x, dy = y - node.y;
  return [(c * dx + s * dy) * f, (-s * dx + c * dy) * f];
}

export function enter(cam, node) {
  [cam.x, cam.y] = intoNode(node, cam.x, cam.y);
  cam.k *= node.s / 100;
  cam.a += node.r;
  cam.path.push(node);
}

export function exit(cam) {
  const node = cam.path.pop();
  const c = Math.cos(node.r), s = Math.sin(node.r), f = node.s / 100;
  const { x, y } = cam;
  cam.x = node.x + (c * x - s * y) * f;
  cam.y = node.y + (s * x + c * y) * f;
  cam.k /= f;
  cam.a -= node.r;
}

// A frame maps node coordinates to screen: [a -b; b a] p + (e, f).
export const apply = (m, x, y) => [m.a * x - m.b * y + m.e, m.b * x + m.a * y + m.f];

export function compose(m, node) {
  const f = node.s / 100;
  const c = Math.cos(node.r) * f, s = Math.sin(node.r) * f;
  const [e, ff] = apply(m, node.x, node.y);
  return { a: m.a * c - m.b * s, b: m.b * c + m.a * s, e, f: ff };
}

/** Screen frame of the ancestor at `depth` (0 = the whole universe). */
export function frameOf(cam, depth) {
  const probe = { ...cam, path: cam.path.slice() };
  while (probe.path.length > depth) exit(probe);
  const a = Math.cos(probe.a) * probe.k, b = Math.sin(probe.a) * probe.k;
  return { a, b, e: -(a * probe.x - b * probe.y), f: -(b * probe.x + a * probe.y) };
}

const corners = (cam, hw, hh) =>
  [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([sx, sy]) => toLocal(cam, sx, sy));

/** Step into (or out of) glyphs so the camera is always anchored nearby. */
export function rebase(cam, childrenOf, halfW, halfH) {
  while (cam.path.length &&
    corners(cam, halfW, halfH).some(([x, y]) => Math.abs(x) > 50 || Math.abs(y) > 50)) {
    exit(cam);
  }
  const reach = Math.hypot(halfW, halfH);
  for (;;) {
    const focus = cam.path[cam.path.length - 1] ?? null;
    // Children are only worth generating once one could fill the screen.
    if (focus && cam.k * 14 < reach) return;
    const pts = corners(cam, halfW, halfH);
    const next = childrenOf(focus).find((n) =>
      pts.every(([x, y]) => {
        const [u, v] = intoNode(n, x, y);
        return Math.abs(u) <= 46 && Math.abs(v) <= 46;
      }));
    if (!next) return;
    enter(cam, next);
  }
}
