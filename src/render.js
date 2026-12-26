// Draws one frame. Everything that can be built once is built once: outlines,
// gradients, glows and the starfield. A frame only places them.
import { MAX_ZOOM } from './camera.js';
import { fontFor } from './fonts.js';
import { THEMES } from './compliments.js';
import { createLayout, placePetals } from './text.js';
import { reveal } from './reveal.js';

const CHAMPAGNE = '#f6e1bd';
// Zoom at which the petals' own compliments have given way to the next layer.
const HANDOVER = 6;
const READABLE = 9; // nothing is drawn smaller than this, in pixels

const path = (points, close) => {
  const p = new Path2D();
  points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (close) p.closePath();
  return p;
};

function glowSprite(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const fill = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  fill.addColorStop(0, color + '66');
  fill.addColorStop(0.55, color + '1c');
  fill.addColorStop(1, color + '00');
  g.fillStyle = fill;
  g.fillRect(0, 0, 256, 256);
  return c;
}

/** Stars and faint nebula, painted once per screen size. They never move. */
function paintSky(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, width, height);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const reach = Math.max(width, height);
  for (const [color, x, y] of [['#3a1660', 0.18, 0.24], ['#5a0b2c', 0.82, 0.62], ['#2a1150', 0.7, 0.12]]) {
    const fill = g.createRadialGradient(x * width, y * height, 0, x * width, y * height, reach * 0.42);
    fill.addColorStop(0, color + '30');
    fill.addColorStop(1, color + '00');
    g.fillStyle = fill;
    g.fillRect(0, 0, width, height);
  }
  const unit = reach / 1600;
  for (let i = 0; i < 700; i++) {
    g.globalAlpha = 0.15 + random() ** 2 * 0.75;
    g.fillStyle = ['#ffffff', '#ffd3e2', '#cbb6ff'][i % 3];
    g.beginPath();
    g.arc(random() * width, random() * height, (0.3 + random() ** 5 * 1.6) * unit, 0, 6.283);
    g.fill();
  }
  return c;
}

export function createRenderer(ctx, scene) {
  // Two rulers: one canvas switching fonts would measure serif phrases in script.
  const rulerFor = (script) => {
    const g = document.createElement('canvas').getContext('2d');
    g.font = fontFor(100, script);
    return g;
  };
  const ruler = rulerFor(false), scriptRuler = rulerFor(true);
  const widths = new Map();
  const widthOf = (text) => {
    let w = widths.get(text);
    // A little generous: small type renders slightly wider than it measures.
    if (w === undefined) widths.set(text, (w = (ruler.measureText(text).width / 100) * 1.03));
    return w;
  };

  const labels = scene.labels.map((label) => {
    const w = (scriptRuler.measureText(label.text).width / 100) * label.size;
    const h = label.size * 0.75;
    return { ...label, box: [label.x - w / 2 - 6, label.y - h, label.x + w / 2 + 6, label.y + h] };
  });
  const layout = createLayout(scene.shapes, labels, widthOf);

  const art = scene.shapes.map((s) => {
    const gradient = ctx.createLinearGradient(...s.from, ...s.to);
    s.stops.forEach((color, i) => gradient.addColorStop(i / (s.stops.length - 1), color));
    const veins = new Path2D();
    for (const line of s.veins ?? []) line.forEach(([x, y], i) => (i ? veins.lineTo(x, y) : veins.moveTo(x, y)));
    // Petals get depth: shadow pooled at the base, light caught near the lip.
    let shade = null, sheen = null;
    if (s.kind === 'petal') {
      const span = Math.max(s.box[2] - s.box[0], s.box[3] - s.box[1]);
      const pool = (at, radius, inner, outer) => {
        const g = ctx.createRadialGradient(...at, 0, ...at, radius);
        g.addColorStop(0, inner);
        g.addColorStop(1, outer);
        return g;
      };
      shade = pool(s.from, span * 0.62, '#000000a0', '#00000000');
      sheen = pool(s.to, span * 0.55, s.rimColor + '3a', s.rimColor + '00');
    }
    const silk = s.kind === 'ribbon';
    return {
      box: s.box, body: path(s.points, true), rim: path(s.rim), gradient, rimColor: s.rimColor, R: s.R,
      veins, shade, sheen,
      veinColor: silk ? '#ff9db4' : s.rimColor,
      veinWidth: silk ? 3.2 : 0.9,
      veinAlpha: silk ? 0.3 : s.kind === 'leaf' ? 0.32 : 0.17,
    };
  });
  const sprigStems = new Path2D(), blossoms = new Path2D(), hearts = new Path2D();
  for (const sprig of scene.sprigs) {
    for (const [a, b, c] of sprig.stems) {
      sprigStems.moveTo(...a);
      sprigStems.quadraticCurveTo(...b, ...c);
    }
    for (const { x, y, r } of sprig.blooms) {
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * 6.283 + x;
        const px = x + Math.cos(angle) * r * 0.75, py = y + Math.sin(angle) * r * 0.75;
        blossoms.moveTo(px + r * 0.6, py);
        blossoms.arc(px, py, r * 0.6, 0, 6.283);
      }
      hearts.moveTo(x + r * 0.35, y);
      hearts.arc(x, y, r * 0.35, 0, 6.283);
    }
  }

  // A golden infinity holds the bow.
  const clasp = new Path2D();
  const { x: cx, y: cy, w: cw } = scene.clasp;
  for (let i = 0; i <= 80; i++) {
    const t = (i / 80) * 6.283, d = 1 + Math.sin(t) ** 2;
    const x = cx + (cw / 2) * (Math.cos(t) / d), y = cy + cw * 0.62 * ((Math.sin(t) * Math.cos(t)) / d);
    if (i) clasp.lineTo(x, y);
    else clasp.moveTo(x, y);
  }
  const gold = ctx.createLinearGradient(cx - cw / 2, cy - 14, cx + cw / 2, cy + 14);
  ['#8a5a22', '#ffe3a8', '#b5812f', '#fff2cc', '#8a5a22'].forEach((c, i) => gold.addColorStop(i / 4, c));
  const glows = scene.halos.map((h) => ({ ...h, sprite: glowSprite(h.color) }));
  const sparks = ['#ffffff', CHAMPAGNE, '#ffb3cd'].map((color, tone) => {
    const p = new Path2D();
    for (const s of scene.sparks) {
      if (s.tone !== tone) continue;
      p.moveTo(s.x + s.r, s.y);
      p.arc(s.x, s.y, s.r, 0, 6.283);
    }
    return { color, p };
  });
  let sky = null;
  let petals = [], placedFor = 0;

  return function render(cam, view) {
    const { width, height, dpr, fit } = view;
    const W = ctx.canvas.width, H = ctx.canvas.height;
    if (!sky || sky.width !== W || sky.height !== H) sky = paintSky(W, H);

    const hw = width / 2, hh = height / 2;
    const seen = [cam.x - hw / cam.k, cam.y - hh / cam.k, cam.x + hw / cam.k, cam.y + hh / cam.k];
    const visible = (box) => box[0] < seen[2] && box[2] > seen[0] && box[1] < seen[3] && box[3] > seen[1];
    const zoom = cam.k / fit;
    const far = Math.max(0, Math.min(1, (3 - zoom) / 2)); // distant-view effects

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(sky, 0, 0);

    const k = cam.k * dpr;
    ctx.setTransform(k, 0, 0, k, W / 2 - cam.x * k, H / 2 - cam.y * k);

    if (far > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = far;
      for (const { x, y, R, sprite } of glows) ctx.drawImage(sprite, x - R * 1.7, y - R * 1.7, R * 3.4, R * 3.4);
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.lineJoin = ctx.lineCap = 'round';
    const babysBreath = () => {
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = '#4f7a5e';
      ctx.lineWidth = Math.min(1.6, 2 / cam.k);
      ctx.stroke(sprigStems);
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = '#f4c3d6';
      ctx.fill(blossoms);
      ctx.fillStyle = '#fff1d6';
      ctx.fill(hearts);
    };

    for (let i = 0; i < art.length; i++) {
      if (i === scene.sprigsUnder) babysBreath();
      const a = art[i];
      if (!visible(a.box)) continue;
      // a soft shadow cast on whatever lies beneath
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.min(a.R * 0.07, 14 / cam.k);
      ctx.stroke(a.body);
      ctx.globalAlpha = 1;
      ctx.fillStyle = a.gradient;
      ctx.fill(a.body);
      if (a.shade) {
        ctx.fillStyle = a.shade;
        ctx.fill(a.body);
        ctx.fillStyle = a.sheen;
        ctx.fill(a.body);
      }
      ctx.strokeStyle = a.veinColor;
      ctx.globalAlpha = a.veinAlpha;
      ctx.lineWidth = Math.min(a.veinWidth, (a.veinWidth * 1.4) / cam.k);
      ctx.stroke(a.veins);
      ctx.strokeStyle = a.rimColor;
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = Math.min(a.R * 0.04, 8 / cam.k);
      ctx.stroke(a.rim);
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = Math.min(a.R * 0.008, 1.8 / cam.k);
      ctx.stroke(a.rim);
    }

    for (const [color, width, alpha] of [['#000000', 11, 0.6], [gold, 6.5, 1], ['#fff6da', 1.6, 0.8]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha;
      ctx.stroke(clasp);
    }

    if (far > 0) {
      for (const { color, p } of sparks) {
        ctx.globalAlpha = 0.55 * far;
        ctx.fillStyle = color;
        ctx.fill(p);
      }
    }

    // Words are placed in screen pixels, so they are vector-sharp at any depth.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Placing takes a moment, so small window changes keep the arrangement.
    if (!placedFor || Math.abs(Math.log(fit / placedFor)) > 0.12) petals = placePetals(scene.shapes, labels, widthOf, (placedFor = fit));
    // Layer 0 is one compliment per petal; deeper layers follow, each half the size.
    const base = 24 / (fit * HANDOVER);
    const depth = Math.log2(Math.min(zoom, MAX_ZOOM) / (HANDOVER / 2));
    const level = Math.max(0, Math.floor(depth + 1e-9));
    const { coarse, fine } = reveal(Math.max(0, depth - level));
    let count = 0, color = null, strength = -1;

    const write = (p, alpha) => {
      const { theme, color: own, kind } = scene.shapes[p.shape];
      const next = kind === 'petal' ? THEMES[theme].colors[p.tone ?? p.shape % 3] : own;
      if (next !== color) ctx.fillStyle = color = next;
      if (alpha !== strength) ctx.globalAlpha = strength = alpha;
      ctx.fillText(p.text, hw + (p.x - cam.x) * cam.k, hh + (p.y - cam.y) * cam.k);
      count++;
    };

    for (const [at, alpha] of [[level, coarse], [level + 1, fine]]) {
      if (alpha <= 0.01) continue;
      if (at === 0) {
        for (const p of petals) {
          const px = p.size * cam.k;
          // Small petals speak once you are close enough to hear them.
          const near = px >= READABLE ? 1 : 0; // solid or absent, never faint
          const [x0, y0, x1, y1] = [p.x - p.w / 2, p.y - p.size, p.x + p.w / 2, p.y + p.size];
          if (near <= 0 || !visible([x0, y0, x1, y1])) continue;
          ctx.font = fontFor(px);
          write(p, alpha * near);
        }
      } else {
        const size = base / 2 ** at;
        ctx.font = fontFor(size * cam.k);
        layout(at, base, seen, (p) => write(p, alpha * (scene.shapes[p.shape].kind === 'petal' ? 1 : 0.55)));
      }
    }

    const named = Math.max(0, Math.min(1, 3.4 - zoom));
    if (named > 0) {
      ctx.globalAlpha = named;
      ctx.fillStyle = CHAMPAGNE;
      for (const l of labels) {
        if (!visible(l.box)) continue;
        ctx.font = fontFor(l.size * cam.k, true);
        ctx.fillText(l.text, hw + (l.x - cam.x) * cam.k, hh + (l.y - cam.y) * cam.k);
      }
    }
    ctx.globalAlpha = 1;
    return { phrases: count, level, layout, base, widthOf, petals };
  };
}
