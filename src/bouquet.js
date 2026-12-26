// The bouquet itself: petals, leaves, stems, wrapping and ribbon, as outlines
// listed back to front. Words are set inside them by text.js.
import { bezierPath, boxOf } from './shapes.js';
import { THEMES, mix } from './compliments.js';

const RAD = Math.PI / 180;

// Back row first. Seven named roses, one for each feeling, and four buds.
const ROSES = [
  { theme: 'passion', x: -235, y: -485, R: 82, tilt: -0.3, seed: 61 },
  { theme: 'devotion', x: 235, y: -485, R: 82, tilt: 0.3, seed: 67 },
  { theme: 'desire', x: -548, y: -62, R: 78, tilt: -0.45, seed: 71 },
  { theme: 'romance', x: 548, y: -62, R: 78, tilt: 0.45, seed: 73 },
  { theme: 'adoration', x: 0, y: -446, R: 196, tilt: 0.02, seed: 11, name: 0.76 },
  { theme: 'romance', x: -346, y: -238, R: 198, tilt: -0.16, seed: 23, name: 0.76 },
  { theme: 'devotion', x: 346, y: -238, R: 198, tilt: 0.16, seed: 37, name: 0.76 },
  { theme: 'eternal', x: 0, y: -52, R: 228, tilt: -0.02, seed: 79, name: 0.66 },
  { theme: 'passion', x: -372, y: 130, R: 198, tilt: -0.1, seed: 41, name: true },
  { theme: 'desire', x: 372, y: 130, R: 198, tilt: 0.1, seed: 53, name: true },
  { theme: 'sensuality', x: 0, y: 322, R: 196, tilt: 0.03, seed: 83, name: true },
];

// Petal body: shadowed at the base, glowing toward the lip.
const HUES = {
  passion: ['#120003', '#4a0512', '#8c1028', '#ff6f86'],
  desire: ['#120010', '#420728', '#84154c', '#ff7cb8'],
  adoration: ['#17040c', '#4c1428', '#8e3350', '#ffc9d6'],
  romance: ['#190508', '#571520', '#9a3448', '#ffd3c4'],
  sensuality: ['#140306', '#470a17', '#7d1a2c', '#ffab9c'],
  devotion: ['#0e0004', '#380713', '#6e1023', '#f2808f'],
  eternal: ['#0b041a', '#27104a', '#4b2482', '#cdaaff'],
};

function shape(kind, theme, seed, points, extra) {
  return { kind, theme, seed, points, box: boxOf(points), color: THEMES[theme].colors[seed % 3], ...extra };
}

/** Fine lines running from the base of a petal out toward its lip. */
function veinsOf(base, lip, seed, count = 7) {
  return Array.from({ length: count }, (_, i) => {
    const [tx, ty] = lip[Math.floor(((i + 0.5) / count) * lip.length)];
    const reach = 0.62 + (mix(seed, i) / 4294967296) * 0.26;
    const dx = (tx - base[0]) * reach, dy = (ty - base[1]) * reach;
    const bend = (i - (count - 1) / 2) * 0.035;
    return [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const bow = Math.sin(Math.PI * t) * bend;
      return [base[0] + dx * t - dy * bow, base[1] + dy * t + dx * bow];
    });
  });
}

function rose({ theme, x, y, R, tilt, seed }) {
  const [deep, mid, lit, rim] = HUES[theme];
  const out = [];
  let n = 0;
  const wobble = (i, spread) => (mix(seed, i) / 4294967296 - 0.5) * spread;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const place = ([u, v]) => [x + (u * ct - v * st) * R, y + (u * st + v * ct) * R];
  const add = (local, lip, from, to, stops) => {
    const points = local.map(place);
    const id = mix(seed, 100 + n++);
    out.push(shape('petal', theme, id, points, {
      stops, from: place(from), to: place(to), rim: points.slice(lip[0], lip[1]), rimColor: rim, R,
      veins: veinsOf(place(from), points.slice(lip[0], lip[1]), id),
    }));
  };

  /** A cupped petal opening away from the heart at `angle`. */
  const petal = (angle, length, width, stops) => {
    const a = (angle + wobble(n + 1, 14)) * RAD;
    const l = length * (1 + wobble(n + 9, 0.12)), w = width * (1 + wobble(n + 17, 0.14));
    const c = Math.cos(a), s = Math.sin(a);
    const at = ([u, v]) => [(c * u * l - s * v * w), (s * u * l + c * v * w) * 0.86];
    const local = bezierPath([
      [0.02, 0.1], [0.3, 0.52], [0.72, 0.68], [0.92, 0.42],
      [1.06, 0.22], [1.04, 0.1], [0.97, 0.01],
      [1.07, -0.1], [1.05, -0.3], [0.9, -0.45],
      [0.68, -0.66], [0.3, -0.5], [0.02, -0.1],
    ].map(at), 9);
    add(local, [7, 31], [0, 0], at([1, 0]), stops);
  };

  /** A petal given directly, for the bowl and the furled heart. */
  const curl = (path, from, to, stops) => add(bezierPath(path, 12), [0, 25], from, to, stops);

  for (const angle of [-136, -44]) petal(angle, 1.04, 1.18, [deep, mid, lit]);
  for (const angle of [172, 8]) petal(angle, 1.02, 1.0, [deep, mid, lit]);
  for (const angle of [122, 58]) petal(angle, 0.96, 0.98, [deep, mid, lit]);
  petal(-90, 0.68, 1.0, [deep, mid, lit]);

  // the furled heart
  curl([[-0.44, 0.02], [-0.5, -0.42], [0.44, -0.46], [0.46, 0], [0.28, -0.2], [-0.24, -0.22], [-0.44, 0.02]],
    [0, 0.1], [0, -0.4], [deep, mid, lit]);
  curl([[-0.22, -0.02], [-0.18, -0.24], [0.18, -0.24], [0.22, 0], [0.12, 0.14], [-0.12, 0.14], [-0.22, -0.02]],
    [0, 0.1], [0, -0.2], [deep, mid, lit]);

  // the bowl wrapping the front
  curl([[-0.72, -0.14], [-0.4, 0.12], [-0.06, -0.02], [0.3, 0.08], [0.46, 0.34], [0.26, 0.62], [-0.06, 0.72],
    [-0.46, 0.68], [-0.76, 0.34], [-0.72, -0.14]], [0, 0.75], [0, 0.0], [deep, mid, lit]);
  curl([[0.74, -0.18], [0.52, 0.18], [0.16, 0.08], [-0.12, 0.26], [-0.26, 0.42], [-0.16, 0.7], [0.08, 0.76],
    [0.48, 0.74], [0.8, 0.34], [0.74, -0.18]], [0, 0.78], [0.1, 0.1], [deep, mid, lit]);
  // one broad petal in front, roomy enough for a whole compliment
  curl([[-0.82, 0.1], [-0.4, 0.22], [0.4, 0.22], [0.82, 0.08], [0.84, 0.62], [0.5, 1], [0, 1],
    [-0.5, 1], [-0.84, 0.64], [-0.82, 0.1]], [0, 1], [0, 0.2], [deep, mid, lit]);
  return out;
}

function leaf(base, tip, seed, theme) {
  const dx = tip[0] - base[0], dy = tip[1] - base[1];
  const at = (t, w) => [base[0] + dx * t - dy * w, base[1] + dy * t + dx * w];
  const points = bezierPath([
    at(0, 0), at(0.18, 0.34), at(0.66, 0.3), at(1, 0),
    at(0.66, -0.3), at(0.18, -0.34), at(0, 0),
  ], 16);
  return shape('leaf', theme, seed, points, {
    stops: ['#020a07', '#0c2419', '#1c4531'], from: base, to: tip,
    rim: [at(0, 0), at(0.3, 0.015), at(0.62, -0.01), at(0.92, 0)], rimColor: '#6fae8c', R: 110,
    color: ['#a9d9bd', '#c4e3c9', '#b9c9ec'][seed % 3],
    // Side veins branching from the midrib.
    veins: [0.14, 0.28, 0.42, 0.56, 0.7].flatMap((t) =>
      [1, -1].map((side) => [at(t, 0), at(t + 0.09, side * 0.09), at(t + 0.17, side * 0.17)])),
  });
}

function stem(from, bend, to, width, seed) {
  const side = (w) => bezierPath([from, bend, bend, to].map(([x, y], i) => [x + w * (i === 3 ? 0.8 : 1), y]), 14);
  const points = [...side(-width), ...side(width).reverse()];
  return shape('stem', 'devotion', seed, points, {
    stops: ['#06140d', '#123524', '#06140d'], from: [from[0] - width, from[1]], to: [from[0] + width, from[1]],
    rim: side(-width * 0.5), rimColor: '#4d8a68', R: 60, color: '#a9d9bd',
  });
}

/** Wrapping paper and ribbon, drawn from closed cubic outlines. */
function sheet(kind, theme, seed, path, from, to, stops, rimColor, lip = [0, 26]) {
  const points = bezierPath(path, 14);
  return shape(kind, theme, seed, points, { stops, from, to, rim: points.slice(...lip), rimColor, R: 140 });
}

const straight = (...corners) => {
  const out = [corners[0]];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    out.push(at(1 / 3), at(2 / 3), b);
  });
  return out;
};

const DROP = 250;
const lower = (s, drop = DROP, wide = 1.15) => {
  const down = ([x, y]) => [x * wide, y + drop];
  const points = s.points.map(down);
  const veins = s.veins?.map((line) => line.map(down));
  return { ...s, points, veins, box: boxOf(points), rim: s.rim.map(down), from: down(s.from), to: down(s.to) };
};

// Where baby's breath peeks out: [from, toward] behind the roses.
const SPRIGS = [
  [[-120, -520], [-190, -640]], [[120, -520], [196, -632]], [[-390, -370], [-510, -470]], [[392, -368], [512, -474]],
  [[-480, -130], [-624, -160]], [[482, -134], [626, -168]], [[-480, 100], [-610, 170]], [[482, 104], [612, 176]],
  [[-170, -190], [-182, -300]], [[172, -192], [184, -296]], [[-140, 420], [-228, 372]], [[142, 420], [230, 370]],
  [[-40, 520], [-116, 468]], [[40, 520], [118, 470]],
];

/** A branching spray of tiny five-petalled blossoms. */
function sprig([from, to], seed) {
  const random = (i) => mix(seed, i) / 4294967296;
  const stems = [], blooms = [];
  const dx = to[0] - from[0], dy = to[1] - from[1];
  for (let b = 0; b < 6; b++) {
    const spread = (b - 2.5) * 0.24 + (random(b) - 0.5) * 0.2;
    const length = 0.65 + random(b + 20) * 0.45;
    const end = [from[0] + (dx - dy * spread) * length, from[1] + (dy + dx * spread) * length];
    stems.push([from, [from[0] + dx * 0.55, from[1] + dy * 0.55], end]);
    for (let n = 0; n < 3; n++) {
      blooms.push({
        x: end[0] + (random(b * 3 + n + 40) - 0.5) * 34,
        y: end[1] + (random(b * 3 + n + 70) - 0.5) * 34,
        r: 3 + random(b * 3 + n + 100) * 3,
      });
    }
  }
  return { stems, blooms };
}

export function buildBouquet() {
  const shapes = [];
  const paper = ['#07020e', '#1b0b2c', '#33164a'];

  // Paper behind everything, opening like a cone.
  shapes.push(lower(sheet('paper', 'eternal', 201, [
    [-478, -88], [-330, 40], [-150, -40], [0, -10], [150, -44], [330, 36], [482, -100],
    [420, 120], [240, 330], [92, 446], [30, 470], [-30, 470], [-92, 446], [-240, 330], [-420, 130], [-478, -88],
  ], [0, 470], [0, -60], paper, '#8a62c4', [0, 29]), 140, 1.2));

  [
    [[-300, -330], [-590, -400]], [[300, -330], [590, -400]], [[-120, -500], [-268, -668]],
    [[126, -500], [276, -656]], [[-420, -90], [-668, -190]], [[424, -96], [668, -200]],
    [[-400, 130], [-640, 262]], [[406, 132], [644, 256]], [[-20, -520], [16, -686]],
  ].forEach(([base, tip], i) => shapes.push(leaf(base, tip, 300 + i, i % 2 ? 'adoration' : 'devotion')));

  for (const r of ROSES) shapes.push(stem([r.x * 0.82, r.y + r.R * 0.5], [r.x * 0.3, 490], [r.x * 0.04, 665], 7, mix(r.seed, 900)));
  const sprigsUnder = shapes.length;
  for (const r of ROSES) shapes.push(...rose(r));

  const gathered = shapes.length;
  // The two front folds of paper that gather the flowers.
  shapes.push(sheet('paper', 'desire', 211, [
    [-424, 66], [-300, 190], [-170, 170], [-40, 228], [46, 268], [88, 330], [66, 446],
    [20, 462], [-40, 462], [-80, 446], [-200, 340], [-350, 220], [-424, 66],
  ], [-20, 440], [-300, 100], ['#10030c', '#2c0a22', '#551541'], '#e9b98a', [0, 43]));
  shapes.push(sheet('paper', 'eternal', 223, [
    [428, 58], [310, 186], [170, 164], [40, 232], [-40, 282], [-84, 350], [-60, 448],
    [-20, 464], [40, 464], [82, 448], [200, 344], [356, 216], [428, 58],
  ], [20, 444], [300, 100], paper, '#e9b98a', [0, 43]));

  for (const [dx, seed] of [[-60, 401], [-22, 402], [18, 403], [56, 404]]) {
    shapes.push(stem([dx * 0.45, 462], [dx, 520], [dx * 2.1, 604], 8, seed));
  }

  for (let i = gathered; i < shapes.length; i++) shapes[i] = lower(shapes[i]);

  // A satin bow, with light falling along its folds.
  const satin = ['#1d0209', '#8c1437', '#3b0616', '#c02c57', '#4a0a1d', '#8a1a3c', '#22030c'];
  const gold = '#f0c48c';
  // It is drawn about its knot, then widened so it sits like real ribbon.
  const tie = ([x, y]) => [x * 1.4, 458 + (y - 458) * (y > 500 ? 1 : 1.3)];
  const ribbon = (seed, path, from, to, folds, extra) => {
    const loop = sheet('ribbon', 'passion', seed, path.map(tie), tie(from), tie(to), satin, gold);
    loop.veins = folds.map((fold) => bezierPath(fold.map(tie), 12));
    shapes.push(lower(Object.assign(loop, extra)));
  };
  ribbon(501, [[-6, 466], [-80, 500], [-106, 560], [-128, 618], [-108, 604], [-96, 612], [-80, 626], [-64, 566], [-30, 510], [8, 474], [-6, 466]],
    [-130, 520], [-10, 590], [[[-6, 470], [-50, 500], [-80, 550], [-100, 606]], [[2, 476], [-30, 512], [-56, 552], [-78, 610]]]);
  ribbon(502, [[6, 466], [80, 496], [100, 556], [130, 606], [106, 598], [96, 610], [86, 624], [62, 566], [28, 512], [-8, 474], [6, 466]],
    [130, 520], [10, 590], [[[6, 470], [50, 500], [80, 548], [102, 596]], [[-2, 476], [28, 512], [56, 556], [82, 608]]]);
  ribbon(503, [[0, 452], [-60, 404], [-160, 408], [-164, 452], [-166, 500], [-70, 494], [0, 466], [0, 462], [0, 456], [0, 452]],
    [-150, 400], [-20, 505], [[[-14, 452], [-60, 428], [-110, 420], [-146, 440]], [[-14, 462], [-60, 478], [-110, 484], [-148, 466]], [[-20, 457], [-60, 452], [-90, 448], [-116, 452]]]);
  ribbon(504, [[0, 452], [60, 404], [160, 408], [164, 452], [166, 500], [70, 494], [0, 466], [0, 462], [0, 456], [0, 452]],
    [150, 400], [20, 505], [[[14, 452], [60, 428], [110, 420], [146, 440]], [[14, 462], [60, 478], [110, 484], [148, 466]], [[20, 457], [60, 452], [90, 448], [116, 452]]]);
  ribbon(505, straight([-30, 438], [30, 438], [26, 482], [-26, 482]), [-30, 440], [30, 482],
    [[[-22, 444], [-8, 452], [8, 452], [22, 444]], [[-20, 476], [-8, 468], [8, 468], [20, 476]]], { knot: true });

  // Handwritten names, and the motto under the ribbon.
  const labels = [
    ...ROSES.filter((r) => r.name).map((r) => ({ text: THEMES[r.theme].name, x: r.x, y: r.y + r.R * (r.name === true ? 0.82 : r.name), size: 30 })),
    { text: 'forever is not long, it is deep', x: 0, y: 892, size: 32 },
  ];

  // Where each named rose sits, for whoever wants to check on it.
  const roses = ROSES.filter((r) => r.name).map((r) => ({ theme: r.theme, box: [r.x - r.R, r.y - r.R, r.x + r.R, r.y + r.R] }));
  const halos = ROSES.map(({ x, y, R, theme }) => ({ x, y, R, color: HUES[theme][2] }));
  const sparks = [];
  for (let i = 0; i < 1400; i++) {
    const s = shapes[mix(5, i) % shapes.length];
    const [x, y] = s.rim[mix(9, i) % s.rim.length];
    sparks.push({ x, y, r: 0.4 + (mix(13, i) / 4294967296) ** 3 * 1.8, tone: i % 3 });
  }
  const sprigs = SPRIGS.map((ends, i) => sprig(ends, mix(600, i)));
  const clasp = { x: 0, y: 460 + DROP, w: 72 };
  return { shapes, sprigs, sprigsUnder, clasp, labels, roses, halos, sparks, home: { x: 0, y: 96 }, size: { width: 1340, height: 1800 } };
}
