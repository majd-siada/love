// Draws one frame: the still sky, the prepared picture, then crisp vector words.
import { fontFor } from './fonts.js';
import { createLayout } from './text.js';
import { ART, slots, faces } from './scene.js';
import { reveal } from './reveal.js';

const CREAM = '#ffeede';
const PETALS_FROM = 1.5; // zoom at which the petal compliments appear
const HANDOVER = 5; // zoom at which the roses' first words give way to deeper ones
const HERO_PX = 9; // a main compliment is set no smaller than this, if it fits
const READABLE = 9; // nothing is drawn smaller than this, in pixels

/** Stars, painted once per screen size. They never move. */
function paintSky(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, width, height);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const unit = Math.max(width, height) / 1600;
  for (let i = 0; i < 420; i++) {
    g.globalAlpha = 0.1 + random() ** 2 * 0.65;
    g.fillStyle = ['#ffffff', '#ffc4d6', '#d9b6ff'][i % 3];
    g.beginPath();
    g.arc(random() * width, random() * height, (0.3 + random() ** 5 * 1.6) * unit, 0, 6.283);
    g.fill();
  }
  return c;
}

export function createRenderer(ctx, art, book, detail) {
  const ruler = document.createElement('canvas').getContext('2d');
  ruler.font = fontFor(100);
  const widths = new Map();
  const widthOf = (text) => {
    let w = widths.get(text);
    // A little generous: small type renders slightly wider than it measures.
    if (w === undefined) widths.set(text, (w = (ruler.measureText(text).width / 100) * 1.03));
    return w;
  };

  const places = slots();
  const shapes = faces();
  const layout = createLayout(shapes, widthOf, (shape, maxEm) => book.take(shape.theme, maxEm, widthOf));
  let sky = null;
  let placed = false;

  /** Give every fixed place its line, once. */
  function place(fit) {
    for (const slot of places) {
      // Shorter lines can be set larger, so look for one at full size first.
      const floor = slot.hero ? Math.min(slot.size, HERO_PX / fit) : slot.size * 0.72;
      const full = slot.size;
      // A smaller line never seen beats a larger one seen before.
      search: for (const fresh of [true, false]) {
        for (const step of [1, 0.86, 0.74, 0.6]) {
          const size = Math.max(floor, full * step);
          const text = book.take(slot.theme, slot.width / size, widthOf, { pin: true, fresh });
          if (!text) continue;
          slot.text = text;
          slot.size = size;
          break search;
        }
      }
    }
    placed = true;
  }

  return function render(cam, view) {
    const { width, height, dpr, fit } = view;
    const W = ctx.canvas.width, H = ctx.canvas.height;
    if (!sky || sky.width !== W || sky.height !== H) sky = paintSky(W, H);
    if (!placed) place(fit);

    const hw = width / 2, hh = height / 2;
    const seen = [cam.x - hw / cam.k, cam.y - hh / cam.k, cam.x + hw / cam.k, cam.y + hh / cam.k];
    const zoom = cam.k / fit;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(sky, 0, 0);
    const k = cam.k * dpr;
    ctx.setTransform(k, 0, 0, k, W / 2 - cam.x * k, H / 2 - cam.y * k);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(art, 0, 0, ART.width, ART.height);
    detail.draw(ctx, seen, k);

    // Words are placed in screen pixels, so they are vector-sharp at any depth.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2a0010';
    ctx.fillStyle = CREAM;
    let count = 0;

    const write = (line, alpha, px) => {
      const x = hw + (line.x - cam.x) * cam.k, y = hh + (line.y - cam.y) * cam.k;
      // A dark edge keeps cream letters clear even over a lit petal.
      ctx.globalAlpha = alpha * 0.6;
      ctx.lineWidth = Math.min(5, px * 0.2);
      ctx.strokeText(line.text, x, y);
      ctx.globalAlpha = alpha;
      ctx.fillText(line.text, x, y);
      book.shown(line.text);
      count++;
    };

    const base = 24 / (fit * HANDOVER);
    const depth = Math.log2(zoom / (HANDOVER / 2));
    const level = Math.max(0, Math.floor(depth + 1e-9));
    const { coarse, fine } = reveal(Math.max(0, depth - level));

    for (const [at, alpha] of [[level, coarse], [level + 1, fine]]) {
      if (alpha <= 0.01) continue;
      if (at === 0) {
        for (const slot of places) {
          if (!slot.text || (!slot.hero && zoom < PETALS_FROM)) continue;
          const px = slot.size * cam.k;
          if (!slot.hero && px < READABLE) continue;
          const reach = slot.width / 2;
          if (slot.x + reach < seen[0] || slot.x - reach > seen[2] || slot.y + slot.size < seen[1] || slot.y - slot.size > seen[3]) continue;
          ctx.font = fontFor(px);
          write(slot, alpha, px);
        }
      } else {
        const size = base / 2 ** at;
        ctx.font = fontFor(size * cam.k);
        layout(at, base, seen, (line) => write(line, alpha, size * cam.k));
      }
    }
    ctx.globalAlpha = 1;
    return { lines: count, level, places };
  };
}
