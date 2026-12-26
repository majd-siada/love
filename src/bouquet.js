// Lays the poetry out as roses, stems and leaves.
import { THEMES, mix, stream } from './verses.js';

const TAU = Math.PI * 2;

// Each rose has its own character: how open it is, how pointed its petals,
// how far they swirl.
const ROSES = [
  { theme: 'eternal', x: 8, y: -285, R: 158, rings: [6, 5, 4, 3], point: 0.35, swirl: 0.55, squash: 0.86, tilt: 0.02, seed: 11 },
  { theme: 'passion', x: -232, y: -105, R: 168, rings: [5, 5, 4, 3], point: 0.05, swirl: 0.95, squash: 0.9, tilt: -0.3, seed: 23 },
  { theme: 'devotion', x: 236, y: -112, R: 150, rings: [5, 4, 4, 3], point: 0, swirl: 0.3, squash: 0.76, tilt: 0.3, seed: 37 },
  { theme: 'desire', x: -112, y: 122, R: 140, rings: [4, 4, 3, 3], point: 0.15, swirl: 1.3, squash: 0.7, tilt: -0.14, seed: 41 },
  { theme: 'admiration', x: 138, y: 118, R: 146, rings: [6, 6, 4, 3], point: 0.6, swirl: 0.2, squash: 0.82, tilt: 0.18, seed: 53 },
];

const TIE = [4, 385];

/** Set words along a curve given as a list of points. */
function write(glyphs, points, size, theme, seed, color, measure) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const total = lengths[lengths.length - 1];
  const words = stream(theme, seed);
  let text = '';
  while (text.length * size * 0.46 < total) text += words.take(24) + ' · ';
  let d = 0, i = 1;
  for (const ch of text) {
    const w = measure(ch) * size;
    const mid = d + w / 2;
    d += w;
    if (d > total) break;
    while (lengths[i] < mid) i++;
    if (ch === ' ') continue;
    const t = (mid - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    const [ax, ay] = points[i - 1], [bx, by] = points[i];
    let r = Math.atan2(by - ay, bx - ax);
    glyphs.push({
      ch, x: ax + (bx - ax) * t, y: ay + (by - ay) * t, s: size, r,
      theme, seed: mix(seed, glyphs.length), color,
    });
  }
}

const curve = (fn, steps = 60) => Array.from({ length: steps + 1 }, (_, i) => fn(i / steps));

function group(glyphs, extra) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const g of glyphs) {
    x0 = Math.min(x0, g.x - g.s); x1 = Math.max(x1, g.x + g.s);
    y0 = Math.min(y0, g.y - g.s); y1 = Math.max(y1, g.y + g.s);
  }
  return { glyphs, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, radius: Math.hypot(x1 - x0, y1 - y0) / 2, ...extra };
}

function rose(spec, measure) {
  const { colors } = THEMES[spec.theme];
  const ct = Math.cos(spec.tilt), st = Math.sin(spec.tilt);
  const place = (radius, angle, lift) => {
    const u = Math.cos(angle) * radius, v = Math.sin(angle) * radius * spec.squash - lift;
    return [spec.x + u * ct - v * st, spec.y + u * st + v * ct];
  };
  const groups = [];
  spec.rings.forEach((count, ring) => {
    const reach = spec.R * [1, 0.76, 0.54, 0.35][ring];
    const span = (TAU / count) * 1.28;
    for (let p = 0; p < count; p++) {
      const seed = mix(spec.seed, ring * 16 + p);
      const centre = (p / count) * TAU + ring * spec.swirl + ((seed % 100) / 100 - 0.5) * 0.22;
      // A broad rounded lip, optionally drawn to a soft point.
      const edge = (t) => 0.74 + 0.26 * (1 - t * t) ** 0.5 + spec.point * 0.16 * (1 - Math.abs(t)) ** 3
        - 0.035 * (1 - Math.min(1, Math.abs(t) * 5)) * (1 - spec.point);
      const lift = ring * spec.R * 0.035;
      const petal = (depth, inset) => curve((i) => {
        const t = i * 2 - 1;
        return place(reach * depth * edge(t), centre + t * (span / 2) * inset, lift);
      });
      const glyphs = [];
      const size = spec.R * [0.064, 0.056, 0.048, 0.041][ring];
      const lines = [[1, 1, 1], [0.87, 0.86, 0.86], [0.75, 0.7, 0.74]];
      lines.forEach(([depth, inset, scale], n) => {
        write(glyphs, petal(depth, inset), size * scale, spec.theme, mix(seed, n), colors[(n + ring) % colors.length], measure);
      });
      // Outline used to shade the petal so the ones behind recede.
      const outline = [...petal(1.01, 1.02), place(reach * 0.2, centre, lift)];
      groups.push(group(glyphs, { outline, color: colors[1], glow: 0.2 + ring * 0.05, origin: place(0, 0, lift), reach }));
    }
  });
  const heart = [];
  write(heart, curve((t) => place(spec.R * (0.03 + 0.2 * t), t * TAU * 2.4 + spec.swirl * 4, spec.R * 0.14), 160),
    spec.R * 0.042, spec.theme, spec.seed, colors[2], measure);
  groups.push(group(heart));
  return groups;
}

const bezier = (a, b, c, d) => curve((t) => {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]);
});

function stemsAndLeaves(measure) {
  const groups = [];
  ROSES.forEach((spec, n) => {
    const head = [spec.x, spec.y + spec.R * 0.45];
    const foot = [TIE[0] - (spec.x * 0.42), 590 - n * 9];
    const stem = [
      ...bezier(head, [spec.x * 0.7, spec.y + 210], [TIE[0] + spec.x * 0.08, TIE[1] - 130], TIE),
      ...bezier(TIE, [TIE[0] - spec.x * 0.07, TIE[1] + 70], [foot[0] * 0.7, 500], foot).slice(1),
    ];
    const glyphs = [];
    write(glyphs, stem, 9.5, spec.theme, mix(spec.seed, 900), '#7d5a86', measure);
    groups.push(group(glyphs));
  });

  const leaves = [
    [[-40, 300], [-300, 225], 'devotion'], [[40, 315], [315, 215], 'eternal'],
    [[-20, 350], [-255, 385], 'admiration'], [[30, 360], [268, 372], 'passion'],
    [[-120, 20], [-430, 90], 'desire'], [[140, 0], [432, 70], 'devotion'],
  ];
  leaves.forEach(([base, tip, theme], n) => {
    const dx = tip[0] - base[0], dy = tip[1] - base[1], len = Math.hypot(dx, dy);
    const nx = -dy / len, ny = dx / len;
    const side = (bulge) => curve((t) => {
      const w = Math.sin(Math.PI * t) ** 0.8 * len * bulge;
      return [base[0] + dx * t + nx * w, base[1] + dy * t + ny * w];
    });
    const glyphs = [];
    [0.2, 0.1, 0, -0.1, -0.2].forEach((bulge, i) => {
      // Always read left to right.
      const pts = side(bulge);
      if (dx < 0) pts.reverse();
      write(glyphs, pts, bulge ? 6.6 : 8, theme, mix(700 + n, i), i % 2 ? '#8d4a72' : '#6e5590', measure);
    });
    groups.push(group(glyphs));
  });

  const ribbon = [];
  [-9, 3, 15].forEach((offset, i) => {
    write(ribbon, curve((t) => [TIE[0] - 62 + 124 * t, TIE[1] + offset + Math.sin(Math.PI * t) * 9]),
      10, 'eternal', 80 + i, '#ffb3cd', measure);
  });
  groups.push(group(ribbon));
  return groups;
}

export function buildBouquet(measure) {
  return {
    // Back to front: stems first, then the roses over them.
    groups: [...stemsAndLeaves(measure), ...ROSES.flatMap((spec) => rose(spec, measure))],
    halos: ROSES.map(({ x, y, R, theme }) => ({ x, y, R, color: THEMES[theme].colors[0] })),
    bounds: { x: 0, y: 90, width: 920, height: 1080 },
  };
}
