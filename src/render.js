// Draws the sky and then the words. While the view is moving, the last sharp
// frame is scaled into place; when it rests, every letter is set again.
import { fontFor } from './fonts.js';
import { ART, buildBouquet } from './bouquet.js';
import { typeset, finer } from './typeset.js';

const UNIT = 32; // the font is set once at this size and scaled per line
const THIN = 14; // pixels; below this, letters are drawn heavier
const LEGIBLE = 8; // pixels; only lines this large count as having been seen
const FINEST = 4.5; // pixels; finer lines appear once they reach this

/** Stars and two faint nebulae, painted once per screen size. */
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
  for (const [x, y, hue] of [[0.1, 0.78, '#2a1450'], [0.9, 0.16, '#3a0f36']]) {
    const cloud = g.createRadialGradient(x * width, y * height, 0, x * width, y * height, 260 * unit);
    cloud.addColorStop(0, `${hue}66`);
    cloud.addColorStop(1, `${hue}00`);
    g.fillStyle = cloud;
    g.fillRect(0, 0, width, height);
  }
  for (let i = 0; i < 520; i++) {
    g.globalAlpha = 0.1 + random() ** 2 * 0.65;
    g.fillStyle = ['#ffffff', '#ffc4d6', '#d9b6ff'][i % 3];
    g.beginPath();
    g.arc(random() * width, random() * height, (0.3 + random() ** 5 * 1.6) * unit, 0, 6.283);
    g.fill();
  }
  return c;
}

const layer = (width, height) => {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
};

export function createRenderer(ctx, book) {
  const ruler = document.createElement('canvas').getContext('2d');
  ruler.font = fontFor(UNIT);
  const widths = new Map();
  const widthOf = (text) => {
    let w = widths.get(text);
    if (w === undefined) widths.set(text, (w = ruler.measureText(text).width / UNIT));
    return w;
  };
  const take = (theme, maxEm) => book.take(theme, maxEm, widthOf);
  const lines = typeset(buildBouquet(), take, widthOf);

  let sky = null;
  let snap = null; // the last sharp frame, words only
  let taken = null; // the camera it was taken from
  let whole = null; // the entire bouquet, for when the view outruns the snapshot
  let density = 0;
  let glow = null; // the words' own light, softly spread

  /** Set `list` and whatever lies beneath it, for a camera given in device pixels. */
  function write(g, list, k, ox, oy, width, height, record) {
    let count = 0;
    for (const line of list) {
      const px = line.size * k;
      const x = ox + line.x * k, y = oy + line.y * k;
      const half = (line.em * px) / 2;
      if (x + half < 0 || x - half > width || y + px < 0 || y - px > height) continue;
      const s = px / UNIT;
      g.setTransform(s, 0, 0, s, x, y);
      let paint = line.color;
      if (Array.isArray(paint)) {
        paint = g.createLinearGradient((-line.em * UNIT) / 2, 0, (line.em * UNIT) / 2, 0);
        paint.addColorStop(0, line.color[0]);
        paint.addColorStop(1, line.color[1]);
      }
      g.fillStyle = paint;
      g.fillText(line.text, 0, 0);
      // Small letters are set twice, a fraction apart, so petals keep their
      // colour from afar. (Outlining them costs many times more.)
      if (px < THIN) {
        g.setTransform(s, 0, 0, s, x + 0.45, y + 0.2);
        g.fillText(line.text, 0, 0);
      }
      count++;
      if (!record) continue;
      if (px >= LEGIBLE) book.shown(line.text);
      if (px * 0.14 >= FINEST) count += write(g, finer(line, take, widthOf), k, ox, oy, width, height, record);
    }
    return count;
  }

  function prepare(g) {
    g.font = fontFor(UNIT);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
        return g;
  }

  function resize(W, H, view) {
    sky = paintSky(W, H);
    snap = layer(W, H);
    taken = null;
    // Large enough to stay crisp a little way in, small enough for a phone.
    const wanted = Math.min(3, view.fit * view.dpr * 1.6);
    if (wanted > density) {
      density = wanted;
      whole = layer(Math.ceil(ART.width * density), Math.ceil(ART.height * density));
      write(prepare(whole.getContext('2d')), lines, density, 0, 0, whole.width, whole.height, false);
      // Shrunk in halves, then stretched back: a blur of the words themselves.
      let small = whole;
      for (let i = 0; i < 3; i++) {
        const next = layer(Math.ceil(small.width / 2), Math.ceil(small.height / 2));
        next.getContext('2d').drawImage(small, 0, 0, next.width, next.height);
        small = next;
      }
      glow = small;
    }
  }

  /** Brighten the whole with its own light; it fades as you come closer. */
  function bloom(k, ox, oy, view) {
    const strength = Math.min(1, ((view.fit * view.dpr) / k) ** 1.5);
    if (strength < 0.05) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.85 * strength;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(glow, ox, oy, ART.width * k, ART.height * k);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  return function render(cam, view, moving) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    if (!sky || sky.width !== W || sky.height !== H) resize(W, H, view);
    const k = cam.k * view.dpr;
    const ox = W / 2 - cam.x * k, oy = H / 2 - cam.y * k;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sky, 0, 0);

    if (moving && taken) {
      // Where the snapshot's picture falls under this camera.
      const r = k / taken.k;
      // Far from where it was taken it blurs; redraw then, but only when close
      // enough in that there are few lines to set.
      if ((r < 2.2 && r > 0.45) || k < density * 2.5) {
        const x = ox - taken.ox * r, y = oy - taken.oy * r;
        ctx.drawImage(whole, ox, oy, (whole.width / density) * k, (whole.height / density) * k);
        // Cover that with the sharper frame where there is one, never both.
        if (r > 0.45) {
          ctx.drawImage(sky, x, y, W * r, H * r, x, y, W * r, H * r);
          ctx.drawImage(snap, x, y, W * r, H * r);
        }
        bloom(k, ox, oy, view);
        return { drawn: 0, total: lines.length, sharp: false };
      }
    }

    const g = snap.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    const drawn = write(prepare(g), lines, k, ox, oy, W, H, true);
    taken = { k, ox, oy };
    ctx.drawImage(snap, 0, 0);
    bloom(k, ox, oy, view);
    return { drawn, total: lines.length, sharp: true };
  };
}
