// Lays the poetry out as roses, stems and leaves.
import { THEMES, mix, picker } from './verses.js';

const TAU = Math.PI * 2;

// Each rose has its own character: how open it is, how pointed its petals,
// how far they swirl.
// Roses never touch: their circles (and names) keep clear air between them.
const ROSES = [
  { theme: 'eternal', label: -1.571, x: 0, y: -335, R: 150, petals: 6, point: 0.8, swirl: 0.55, squash: 0.95, tilt: 0.02, seed: 11 },
  { theme: 'passion', label: -2.2, x: -305, y: -135, R: 152, petals: 5, point: 0.1, swirl: 0.95, squash: 0.96, tilt: -0.3, seed: 23 },
  { theme: 'devotion', label: -0.94, x: 305, y: -135, R: 150, petals: 5, point: 0, swirl: 0.3, squash: 0.92, tilt: 0.3, seed: 37 },
  { theme: 'desire', label: 2.45, x: -162, y: 170, R: 140, petals: 4, point: 0.3, swirl: 1.3, squash: 0.91, tilt: -0.14, seed: 41 },
  { theme: 'admiration', label: 0.7, x: 162, y: 170, R: 142, petals: 6, point: 1, swirl: 0.2, squash: 0.93, tilt: 0.18, seed: 53 },
];

const SEPARATOR = ' · ';
const TRACKING = 0.05; // extra air between letters, in ems
let lines = 0;
const CHAMPAGNE = '#f3dcb4';

/**
 * Set whole phrases along a curve given as a list of points.
 * `style` is {theme, seed, color, script?, next(maxWidth, widthOf)}.
 */
export function write(glyphs, points, size, style, measure) {
  const { theme, seed, color, script = false, next } = style;
  // Run the curve left to right so nothing arrives upside down.
  if (points[points.length - 1][0] < points[0][0]) points = points.slice().reverse();
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const total = lengths[lengths.length - 1];
  const ems = (text) => [...text].reduce((w, ch) => w + measure(ch, script) + (script ? 0 : TRACKING), 0);

  let text = '';
  for (;;) {
    const lead = text ? text + SEPARATOR : '';
    const phrase = next(total / size - ems(lead), ems);
    if (!phrase) break;
    text = lead + phrase;
  }
  // Nothing fits: make the type smaller rather than cut a phrase.
  for (let room = (total / size) * 1.25; !text && total > 0; room *= 1.25) text = next(room, ems);
  if (!text) return;

  const s = Math.min(size * 1.12, total / ems(text));
  const chars = [...text];
  const tracking = Math.min(s * 0.12, (total - ems(text) * s) / Math.max(1, chars.length - 1));
  let d = (total - ems(text) * s - tracking * (chars.length - 1)) / 2;
  let i = 1;
  const line = ++lines;
  for (const ch of chars) {
    const w = (measure(ch, script) + (script ? 0 : TRACKING)) * s;
    const mid = d + w / 2;
    d += w + tracking;
    while (i < points.length - 1 && lengths[i] < mid) i++;
    if (ch === ' ') continue;
    const t = (mid - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    const [ax, ay] = points[i - 1], [bx, by] = points[i];
    glyphs.push({
      ch, x: ax + (bx - ax) * t, y: ay + (by - ay) * t, s, r: Math.atan2(by - ay, bx - ax),
      theme, seed: mix(seed, glyphs.length), color, script, line,
    });
  }
}

/** A phrase source that sets exactly the given words, once. */
const once = (words) => {
  let left = words;
  return () => {
    const out = left;
    left = null;
    return out;
  };
};

const curve = (fn, steps = 60) => Array.from({ length: steps + 1 }, (_, i) => fn(i / steps));

function group(glyphs, extra) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const g of glyphs) {
    x0 = Math.min(x0, g.x - g.s); x1 = Math.max(x1, g.x + g.s);
    y0 = Math.min(y0, g.y - g.s); y1 = Math.max(y1, g.y + g.s);
  }
  return { glyphs, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, radius: Math.hypot(x1 - x0, y1 - y0) / 2, ...extra };
}

function rose(spec, measure, voice) {
  const { colors, petal: palette, name } = THEMES[spec.theme];
  const next = voice(spec.theme);
  const say = (seed, color) => ({ theme: spec.theme, seed, color, next });
  const ct = Math.cos(spec.tilt), st = Math.sin(spec.tilt);
  const place = (radius, angle) => {
    const u = Math.cos(angle) * radius, v = Math.sin(angle) * radius * spec.squash;
    return [spec.x + u * ct - v * st, spec.y + u * st + v * ct];
  };
  const groups = [];

  // Concentric scalloped rings. Each ring keeps a full line of clear space from
  // the next, and petals in one ring are separated by a gap, so no two lines of
  // text can ever cross.
  let radius = spec.R * 0.93;
  for (let ring = 0; radius > spec.R * 0.36; ring++) {
    const size = spec.R * (0.046 + 0.026 * (radius / spec.R));
    // Fewer, longer petals toward the heart, so fuller phrases still fit.
    const count = Math.max(2, spec.petals - ring);
    const gap = (size * 2.2) / radius;
    const span = TAU / count - gap;
    for (let p = 0; p < count; p++) {
      const seed = mix(spec.seed, ring * 16 + p);
      const centre = (p / count) * TAU + ring * spec.swirl;
      const edge = (t) => radius - size * 0.55 * (1 - Math.sqrt(Math.max(0, 1 - t * t)))
        + size * 0.18 * spec.point * (1 - Math.abs(t)) ** 3;
      const arc = (out, widen = 0) => curve((i) => {
        const t = i * 2 - 1;
        return place(edge(t) + out, centre + t * (span / 2 + widen));
      });
      const glyphs = [];
      const color = ring === 0 && p % 2 === 0 ? CHAMPAGNE : colors[(p + ring) % colors.length];
      write(glyphs, arc(0), size, say(seed, color), measure);
      // The petal's body sits behind the words; its lit lip runs in the clear
      // channel just outside them.
      const rim = arc(size * 0.86, gap * 0.3);
      const outline = [...rim, ...arc(-size * 1.3, -span * 0.1).reverse()];
      groups.push(group(glyphs, { outline, rim, palette, ring, origin: [spec.x, spec.y], reach: radius + size }));
    }
    radius -= (size * 2.05) / spec.squash;
  }

  const heart = [];
  write(heart, curve((t) => place(spec.R * (0.07 + 0.19 * t), t * TAU * 2.1 + spec.swirl * 4), 160),
    spec.R * 0.042, say(spec.seed, colors[2]), measure);
  groups.push(group(heart));

  // Its name, handwritten in the open sky beside it.
  const signature = [];
  const sweep = curve((t) => place(spec.R * 1.17, spec.label + (t - 0.5) * 1.1 * (Math.sin(spec.label) > 0 ? -1 : 1)));
  write(signature, sweep, spec.R * 0.18,
    { theme: spec.theme, seed: spec.seed + 5, color: CHAMPAGNE, script: true, next: once(name) }, measure);
  groups.push(group(signature));
  return groups;
}

const bezier = (a, b, c, d) => curve((t) => {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]);
});

// Stems stop short of the ribbon and fan out again below it, so they never cross.
const STEMS = {
  passion: [[-305, 40], [-420, 262], [-250, 410], [-52, 446]],
  desire: [[-162, 328], [-150, 385], [-55, 392], [-26, 446]],
  eternal: [[0, -170], [0, 30], [0, 250], [0, 446]],
  admiration: [[162, 330], [150, 387], [55, 394], [26, 446]],
  devotion: [[305, 40], [420, 262], [250, 410], [52, 446]],
};

const LEAVES = [
  [[-392, 222], [-522, 62], 'devotion'], [[392, 222], [522, 62], 'eternal'],
  [[-345, 385], [-522, 290], 'admiration'], [[345, 385], [522, 290], 'passion'],
  [[-205, 468], [-430, 520], 'desire'], [[205, 468], [430, 520], 'devotion'],
];

function stemsAndLeaves(measure, voice) {
  const groups = [];
  ROSES.forEach((spec) => {
    const points = STEMS[spec.theme];
    const foot = points[3][0];
    const style = { theme: spec.theme, seed: mix(spec.seed, 900), color: '#b58ac4', next: voice(spec.theme) };
    const stem = [], tail = [];
    write(stem, bezier(...points), 9.5, style, measure);
    write(tail, curve((t) => [foot * (0.9 + t * t * 2), 524 + t * 116]), 9.5, style, measure);
    groups.push(group(stem), group(tail));
  });

  LEAVES.forEach(([base, tip, theme], n) => {
    const dx = tip[0] - base[0], dy = tip[1] - base[1], len = Math.hypot(dx, dy);
    const nx = -dy / len, ny = dx / len;
    const side = (bulge, from = 0, to = 1) => curve((i) => {
      const t = from + (to - from) * i;
      const w = Math.sin(Math.PI * t) ** 0.8 * len * bulge;
      return [base[0] + dx * t + nx * w, base[1] + dy * t + ny * w];
    });
    const glyphs = [];
    const next = voice(theme);
    // Lines stay clear of the tips, where they would otherwise converge.
    [0.16, 0, -0.16].forEach((bulge, i) => {
      write(glyphs, side(bulge, 0.17, 0.83), 8.4,
        { theme, seed: mix(700 + n, i), color: i % 2 ? '#d48ab4' : '#ab90d6', next }, measure);
    });
    const rim = [...side(0.25), ...side(-0.25).reverse()];
    groups.push(group(glyphs, { outline: rim, rim, palette: ['#0d0614', '#24112f', '#8f6fb8'], ring: 0, origin: base, reach: len }));
  });

  const ribbon = [];
  ['forever is not long, it is deep', 'and we are still falling in'].forEach((words, i) => {
    write(ribbon, curve((t) => [-95 + 190 * t, 470 + i * 25 + Math.sin(Math.PI * t) * 5]),
      15, { theme: 'eternal', seed: 80 + i, color: CHAMPAGNE, script: true, next: once(words) }, measure);
  });
  groups.push(group(ribbon));
  return groups;
}

/** Glowing motes clinging to the petal lips and drifting around each rose. */
function stardust(groups, spec, count = 900) {
  const lips = groups.filter((g) => g.rim);
  const tint = [THEMES[spec.theme].petal[2], CHAMPAGNE, '#ffffff'];
  const random = (i, salt) => mix(spec.seed * 1000 + salt, i) / 4294967296;
  const motes = [];
  for (let i = 0; motes.length < count; i++) {
    const onLip = random(i, 1) < 0.35;
    let x, y;
    if (onLip) {
      const { rim } = lips[Math.floor(random(i, 2) * lips.length)];
      [x, y] = rim[Math.floor(random(i, 3) * rim.length)];
    } else {
      // Loose motes stay out of every rose, so they never sit on words.
      const reach = spec.R * (1.08 + random(i, 4) * 0.8), angle = random(i, 5) * TAU;
      x = spec.x + Math.cos(angle) * reach;
      y = spec.y + Math.sin(angle) * reach;
      if (ROSES.some((r) => Math.hypot(x - r.x, y - r.y) < r.R)) continue;
    }
    motes.push({
      x, y,
      size: onLip ? 0.3 : 0.35 + random(i, 6) ** 4 * 2,
      phase: random(i, 7) * TAU,
      color: tint[random(i, 8) < 0.6 ? 0 : random(i, 9) < 0.7 ? 1 : 2],
      star: !onLip && i % 45 === 0,
    });
  }
  return motes;
}

export function buildBouquet(measure) {
  // One voice per theme for the whole bouquet, so a phrase is not heard again
  // until its theme has said everything else it can.
  const voices = {};
  const voice = (theme) => (voices[theme] ??= picker(theme, theme.length * 31));
  const roses = ROSES.map((spec) => rose(spec, measure, voice));
  return {
    // Back to front: stems first, then the roses over them.
    groups: [...stemsAndLeaves(measure, voice), ...roses.flat()],
    dust: ROSES.flatMap((spec, i) => stardust(roses[i], spec)),
    halos: ROSES.map(({ x, y, R, theme }) => ({ x, y, R, color: THEMES[theme].colors[0] })),
    bounds: { x: 0, y: 72, width: 1090, height: 1290 },
  };
}
