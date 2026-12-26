// The bouquet as outlines, listed back to front. Nothing here is ever drawn:
// words are set inside these shapes, and the words are the picture.
import { boxOf } from './shapes.js';

export const ART = { width: 1672, height: 941, roses: 1180 };

// Colours run from the lit lip of a petal to the shadow at its base.
const TONES = {
  romance: ['#ffb9c4', '#f02c55', '#900c2a'],
  desire: ['#ff8fa3', '#cc143c', '#74061f'],
  adoration: ['#ffc6de', '#f0609a', '#962a62'],
  eternal: ['#fff2f8', '#f7a8d8', '#9c4f98'],
  passion: ['#ff9ca8', '#e81e40', '#82081f'],
  sensuality: ['#ffd3dc', '#ff7894', '#a82c52'],
  devotion: ['#ffa8bc', '#e62a5a', '#880a30'],
  leaf: ['#d9f2c4', '#86bd7e', '#4f7f55'],
  paper: ['#c9a2e8', '#8f62b4', '#634285'],
  gold: ['#fff6d6', '#ffd27a', '#d09a48'],
  satin: ['#ffc2cf', '#f02a58', '#a40f36'],
  breath: ['#ffffff', '#fff0f6', '#eccbdc'],
};

export const ROSES = [
  { theme: 'passion', at: [603, 78, 56, 48], turn: 25 },
  { theme: 'devotion', at: [1392, 192, 60, 54], turn: -30 },
  { theme: 'desire', at: [820, 134, 158, 108], turn: 8 },
  { theme: 'adoration', at: [497, 226, 150, 122], turn: -16 },
  { theme: 'eternal', at: [1160, 222, 160, 130], turn: 18 },
  { theme: 'passion', at: [368, 440, 134, 120], turn: -26 },
  { theme: 'passion', at: [1312, 420, 142, 122], turn: 22 },
  { theme: 'romance', at: [842, 350, 205, 180], turn: 0 },
  { theme: 'sensuality', at: [594, 560, 156, 132], turn: -10 },
  { theme: 'devotion', at: [1086, 562, 170, 138], turn: 12 },
];

// Petals from back to front: [from°, to°, outer edge, depth, shift x, shift y].
// 90° points down. The shifts lean the heart off centre, as a real rose does.
const PETALS = [
  [190, 350, 1.08, 0.62, 0, 0.03], [116, 246, 1.03, 0.6, -0.03, 0], [294, 424, 1.03, 0.6, 0.03, 0],
  [170, 300, 0.84, 0.46, -0.06, -0.02], [252, 392, 0.8, 0.46, 0.08, 0],
  [86, 296, 0.62, 0.3, -0.03, -0.09], [210, 420, 0.52, 0.25, 0.07, -0.14],
  // the heart: each petal turned further than the last, winding inward
  [-18, 188, 0.43, 0.21, 0.01, -0.09], [118, 322, 0.34, 0.17, -0.05, -0.15],
  [252, 462, 0.27, 0.14, 0.02, -0.19], [30, 236, 0.19, 0.1, 0.03, -0.14],
  // the cups in front
  [-36, 118, 0.68, 0.34, 0.07, -0.07], [62, 220, 0.74, 0.36, -0.06, -0.04],
  [104, 236, 0.98, 0.42, -0.01, -0.02], [-56, 76, 0.98, 0.42, 0.01, -0.02], [14, 166, 1.09, 0.56, 0, 0.01],
];
const BACK = 5; // petals behind the heart, which catch less light

const RAD = Math.PI / 180;

function shape(theme, tone, size, points) {
  return { theme, tones: TONES[tone], size, points, box: boxOf(points) };
}

const LIFT = 0.32; // how far the heart stands above the rim, in face radii
const SQUASH = 0.93;

/**
 * A rose seen from a little above: points near its axis stand toward the viewer
 * and so ride higher, which deepens the front cup and narrows the back petals.
 * `u`, `v` are in face radii; `roll` leans the whole head outward.
 */
export function project(u, v, roll) {
  const r = Math.min(1, Math.hypot(u, v));
  const y = v * SQUASH - LIFT * (1 - r * r);
  return [u * Math.cos(roll) - y * Math.sin(roll), u * Math.sin(roll) + y * Math.cos(roll)];
}

/** A cupped crescent: a ruffled lip drawn to a soft point, thicker on one side. */
function petal([x, y, rx, ry], [from, to, outer, depth, sx, sy], turn, roll) {
  const edge = (t, r) => {
    const a = (from + turn + (to - from) * t) * RAD;
    const [u, v] = project(sx + Math.cos(a) * r, sy + Math.sin(a) * r, roll);
    return [x + u * rx, y + v * ry];
  };
  const out = [];
  for (let i = 0; i <= 36; i++) {
    const t = i / 36, mid = Math.sin(t * Math.PI);
    const ruffle = 0.045 * Math.sin(t * 15 + from) * mid;
    const point = 0.09 * Math.max(0, 1 - Math.abs(t - 0.5) * 5) ** 2;
    out.push(edge(t, outer * (1 + ruffle + point - 0.09 * (2 * t - 1) ** 4)));
  }
  for (let i = 35; i > 0; i--) out.push(edge(i / 36, outer - depth * Math.sin((i / 36) ** 0.8 * Math.PI) ** 0.55));
  return out;
}

// The swelling underside of the head, seen below the front cups.
const BELLY = [22, 158, 1.19, 0.5, 0, 0];

/** Light falls from the upper left, and less of it reaches the back. */
function rose({ theme, at, turn }) {
  const scale = Math.min(1, at[2] / 150);
  const roll = Math.max(-0.4, Math.min(0.4, (at[0] - 840) / 1300));
  const form = { x: at[0], y: at[1], rx: at[2], ry: at[3] };
  const parts = [BELLY, ...PETALS].map((p, n) => {
    const i = n - 1; // the belly comes before the first petal
    const points = petal(at, p, i < 0 ? 0 : turn, roll);
    const [x0, y0, x1, y1] = boxOf(points);
    const side = ((x0 + x1) / 2 - at[0]) / at[2] + ((y0 + y1) / 2 - at[1]) / at[3];
    const light = i < 0 ? 0.62 : (i < BACK ? 0.86 : 1.04) - 0.1 * side;
    const size = Math.max(1.6, Math.min(4.4, (p[3] * at[3]) / 13) * Math.max(0.6, scale));
    return { ...shape(theme, theme, size, points), light, form };
  });
  // The bud at the very heart sits above the petals behind it, under the cups.
  const bud = Array.from({ length: 20 }, (_, i) => {
    const [u, v] = project(0.02 + Math.cos(i * 0.314) * 0.09, -0.14 + Math.sin(i * 0.314) * 0.09, roll);
    return [at[0] + u * at[2], at[1] + v * at[3]];
  });
  parts.splice(12, 0, { ...shape(theme, theme, Math.max(1.4, 2.2 * scale), bud), form });
  return parts;
}

/** An almond from base to tip, split along its midrib. */
function leaf([ax, ay], [bx, by], theme) {
  const dx = bx - ax, dy = by - ay;
  const half = (side) => {
    const at = (t, w) => [ax + dx * t - dy * w, ay + dy * t + dx * w];
    const out = [];
    for (let i = 0; i <= 16; i++) out.push(at(i / 16, side * 0.25 * Math.sin((i / 16) * Math.PI) ** 0.8));
    for (let i = 16; i >= 0; i--) out.push(at(i / 16, side * 0.012));
    return shape(theme, 'leaf', 3.4, out);
  };
  return [half(1), half(-1)];
}

/** A band of even thickness along a path. */
function band(path, thick, theme, tone, size) {
  const side = (s) => path.map(([x, y], i) => {
    const [ax, ay] = path[Math.max(0, i - 1)], [bx, by] = path[Math.min(path.length - 1, i + 1)];
    const long = Math.hypot(bx - ax, by - ay) || 1;
    return [x - ((by - ay) / long) * s, y + ((bx - ax) / long) * s];
  });
  return shape(theme, tone, size, [...side(thick / 2), ...side(-thick / 2).reverse()]);
}

const smooth = ([a, b, c, d], steps = 20) => Array.from({ length: steps + 1 }, (_, i) => {
  const t = i / steps, u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
});

/** Baby's breath: a loose cloud of tiny blossoms. */
function breath([x, y], seed) {
  let n = seed * 7919 + 1;
  const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 9 }, () => {
    const cx = x + (random() - 0.5) * 92, cy = y + (random() - 0.5) * 70, r = 6 + random() * 5;
    return shape('adoration', 'breath', 1.5,
      Array.from({ length: 10 }, (_, i) => [cx + Math.cos(i * 0.628) * r, cy + Math.sin(i * 0.628) * r]));
  });
}

export function buildBouquet() {
  const out = [];
  const sheet = (points, theme = 'eternal', size = 4.4) => out.push(shape(theme, 'paper', size, points));
  const edge = (path) => out.push(band(path, 9, 'eternal', 'gold', 3));

  sheet([[150, 318], [330, 396], [470, 300], [840, 420], [1210, 300], [1360, 440], [1548, 368],
    [1420, 560], [1180, 690], [900, 752], [780, 752], [510, 680], [290, 540]]);

  [[[330, 250], [196, 168]], [[1350, 130], [1438, 42]], [[700, 90], [612, 22]], [[1000, 66], [1070, 8]],
    [[320, 330], [170, 280]], [[1400, 310], [1532, 250]], [[330, 560], [178, 590]], [[1360, 540], [1512, 566]],
    [[470, 640], [320, 706]], [[1220, 650], [1372, 706]],
  ].forEach(([base, tip], i) => out.push(...leaf(base, tip, i % 2 ? 'adoration' : 'devotion')));

  for (const { at: [x, y] } of ROSES) {
    out.push(band(smooth([[x, y + 30], [x * 0.75 + 210, 520], [840 + (x - 840) * 0.1, 640], [840, 735]]), 9, 'devotion', 'leaf', 2.6));
  }
  [[668, 104], [1010, 92], [310, 300], [1372, 306], [690, 222], [1010, 214], [470, 376], [1205, 380],
    [850, 590], [800, 660], [920, 640]].forEach((at, i) => out.push(...breath(at, i + 3)));

  for (const r of ROSES) out.push(...rose(r));

  // The front folds of paper, gathering the flowers, edged in gold.
  sheet([[196, 392], [330, 520], [480, 620], [650, 660], [800, 724], [770, 760], [610, 740], [420, 660], [290, 540]], 'desire');
  sheet([[1500, 430], [1370, 546], [1210, 640], [1030, 670], [882, 724], [914, 762], [1070, 752], [1270, 660], [1400, 560]], 'eternal');
  edge(smooth([[150, 318], [250, 520], [480, 730], [786, 768]], 30));
  edge(smooth([[1548, 368], [1440, 560], [1200, 750], [896, 770]], 30));

  for (const x of [-66, -26, 14, 54]) {
    out.push(band(smooth([[840 + x * 0.4, 780], [840 + x, 830], [840 + x * 1.6, 880], [840 + x * 2.1, 934]]), 11, 'devotion', 'leaf', 2.8));
  }

  const ribbon = (points, light = 1, size = 3.6) => out.push({ ...shape('passion', 'satin', size, points), light });
  for (const s of [-1, 1]) {
    const at = (x, y) => [840 + s * x, y];
    const top = [at(0, 728), at(100, 640), at(262, 650), at(272, 732)];
    const under = [at(272, 732), at(282, 826), at(118, 826), at(0, 772)];
    ribbon([...smooth(top), ...smooth(under)], 0.72);
    // the near face of the loop, lit, leaving the hollow dark behind it
    ribbon([...smooth(top), ...smooth([at(272, 732), at(196, 684), at(96, 712), at(0, 744)])], 1.12);
    ribbon([...smooth([at(0, 756), at(96, 772), at(190, 760), at(268, 742)]), ...smooth(under)], 0.95);
  }
  for (const s of [-1, 1]) {
    ribbon([...smooth([[840 + s * 8, 770], [840 + s * 80, 800], [840 + s * 130, 860], [840 + s * 214, 912]]),
      [840 + s * 166, 908], [840 + s * 152, 938], ...smooth([[840 + s * 110, 896], [840 + s * 70, 850], [840 + s * 36, 812], [840 - s * 4, 778]])]);
  }
  ribbon([[806, 716], [874, 716], [868, 786], [812, 786]], 0.62, 3);

  // The infinity clasp, two golden rings that meet.
  for (const s of [-1, 1]) {
    const ring = Array.from({ length: 33 }, (_, i) => {
      const a = (i / 32) * 6.2832;
      return [840 + s * 38 - s * Math.cos(a) * 38, 750 + Math.sin(a) * 24];
    });
    out.push(band(ring, 13, 'eternal', 'gold', 2.4));
  }
  return out;
}
