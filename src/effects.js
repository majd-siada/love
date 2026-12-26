// Light: nebula clouds, shafts from above, stardust and bloom.
import { mix } from './verses.js';

const canvasOf = (width, height) => {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
};

const dots = new Map();

/** A soft mote with a hot centre; `star` adds four fine rays. */
function mote(color, star) {
  const key = color + star;
  let c = dots.get(key);
  if (!c) {
    c = canvasOf(64, 64);
    const g = c.getContext('2d');
    const glow = g.createRadialGradient(32, 32, 0, 32, 32, star ? 14 : 30);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.18, color);
    glow.addColorStop(0.45, color + '44');
    glow.addColorStop(1, color + '00');
    g.fillStyle = glow;
    g.fillRect(0, 0, 64, 64);
    if (star) {
      for (const [w, h] of [[64, 1.4], [1.4, 64]]) {
        const ray = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        ray.addColorStop(0, '#ffffffdd');
        ray.addColorStop(1, color + '00');
        g.fillStyle = ray;
        g.fillRect(32 - w / 2, 32 - h / 2, w, h);
      }
    }
    dots.set(key, c);
  }
  return c;
}

/** Particles in screen space; `toScreen` maps a world point to CSS pixels. */
export function drawDust(ctx, dust, toScreen, scale, { width, height, dpr }, alpha, time) {
  if (alpha < 0.02) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  for (const p of dust) {
    const [x, y] = toScreen(p.x + Math.sin(time * 0.25 + p.phase), p.y + Math.cos(time * 0.2 + p.phase));
    if (x < -40 || y < -40 || x > width + 40 || y > height + 40) continue;
    const twinkle = 0.62 + 0.38 * Math.sin(time * (0.7 + (p.phase % 1)) + p.phase * 3);
    // Capped on screen so a mote never swells into a blob when you dive.
    const size = p.star ? Math.min(34, 17 * scale) : Math.min(9, p.size * 3.4 * scale);
    ctx.globalAlpha = alpha * twinkle * (p.star ? 0.85 : 0.6);
    ctx.drawImage(mote(p.color, p.star), x - size / 2, y - size / 2, size, size);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

/** Nebula texture, painted once. It is pure soft cloud, so it scales cleanly. */
export function createNebula(halos, box, size = 1024) {
  const c = canvasOf(size, size);
  const g = c.getContext('2d');
  const unit = size / box.size;
  g.globalCompositeOperation = 'lighter';
  halos.forEach((halo, h) => {
    const random = (i, salt) => mix(h * 97 + salt, i) / 4294967296;
    for (let i = 0; i < 46; i++) {
      const angle = random(i, 1) * Math.PI * 2, far = random(i, 2) * halo.R * 1.5;
      const x = (halo.x + Math.cos(angle) * far - box.x) * unit;
      const y = (halo.y + Math.sin(angle) * far - box.y) * unit;
      const r = (14 + random(i, 3) ** 2 * halo.R * 0.6) * unit;
      const color = i % 6 === 0 ? '#5b3a9e' : i % 11 === 0 ? '#8a6a48' : halo.color;
      const cloud = g.createRadialGradient(x, y, 0, x, y, r);
      cloud.addColorStop(0, color + '12');
      cloud.addColorStop(1, color + '00');
      g.fillStyle = cloud;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  return c;
}

/** Faint volumetric shafts falling from above. */
export function createShafts(width = 960, height = 540) {
  const c = canvasOf(width, height);
  const g = c.getContext('2d');
  const sx = width * 0.5, sy = -height * 0.35;
  g.globalCompositeOperation = 'lighter';
  for (const [angle, spread, color] of [[-0.34, 0.07, '#b98cff'], [-0.12, 0.045, '#f3dcb4'], [0.08, 0.09, '#ff8fb4'], [0.31, 0.05, '#d9b8ff']]) {
    // Stacked wedges give each shaft a soft edge without a blur filter.
    for (let i = 1; i <= 8; i++) {
      const half = (spread * i) / 8;
      const fade = g.createRadialGradient(sx, sy, 0, sx, sy, height * 1.35);
      fade.addColorStop(0, color + '06');
      fade.addColorStop(1, color + '00');
      g.fillStyle = fade;
      g.beginPath();
      g.moveTo(sx, sy);
      for (const side of [-half, half]) {
        g.lineTo(sx + Math.sin(angle + side) * height * 2, sy + Math.cos(angle + side) * height * 2);
      }
      g.fill();
    }
  }
  return c;
}

/**
 * Bloom: shrink the finished frame in steps and add the soft copies back.
 * The sharp frame underneath is never filtered, so type stays crisp.
 */
export function createBloom() {
  const levels = [4, 8, 16].map((divide) => ({ divide, canvas: canvasOf(1, 1) }));
  return function bloom(ctx, source, strength) {
    if (strength < 0.01) return;
    let previous = source;
    for (const { divide, canvas } of levels) {
      const w = Math.max(1, Math.round(source.width / divide));
      const h = Math.max(1, Math.round(source.height / divide));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const g = canvas.getContext('2d');
      g.globalCompositeOperation = 'copy';
      g.drawImage(previous, 0, 0, w, h);
      previous = canvas;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingQuality = 'high';
    for (const [level, weight] of [[levels[1], 0.09], [levels[2], 0.13]]) {
      ctx.globalAlpha = weight * strength;
      ctx.drawImage(level.canvas, 0, 0, source.width, source.height);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };
}
