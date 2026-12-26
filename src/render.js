import { apply, compose, frameOf } from './camera.js';
import { THEMES } from './verses.js';
import { FONT } from './ink.js';
import { reveal } from './reveal.js';

const SPRITE_EM = 48;
const sprites = new Map();

/** Small letters are stamped from a cache: far cheaper than fillText. */
function sprite(ch, color) {
  const key = ch + color;
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = SPRITE_EM * 1.5;
    const g = c.getContext('2d');
    g.font = `700 ${SPRITE_EM}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(ch, c.width / 2, c.height / 2);
    sprites.set(key, c);
  }
  return c;
}

const colorOf = (glyph) => glyph.color ?? THEMES[glyph.theme].colors[glyph.seed % 3];

/**
 * Draws one frame. Returns the drawn letter nearest to `view.aim`, which the
 * input layer uses to keep a diving visitor from falling into empty space.
 */
export function draw(ctx, scene, cam, view, childrenOf) {
  const { width, height, dpr, aim } = view;
  const hw = width / 2, hh = height / 2;
  let nearest = null, best = Infinity;

  const setFrame = (m) =>
    ctx.setTransform(m.a * dpr, m.b * dpr, -m.b * dpr, m.a * dpr, (m.e + hw) * dpr, (m.f + hh) * dpr);

  function glyph(g, parent, alpha) {
    const [x, y] = apply(parent, g.x, g.y);
    const scale = Math.hypot(parent.a, parent.b);
    const px = scale * g.s;
    const r = px * 0.75;
    if (x + r < -hw || x - r > hw || y + r < -hh || y - r > hh) return;
    const color = colorOf(g);

    if (px < 2.2) {
      if (px < 0.5) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = alpha * 0.75;
      ctx.fillStyle = color;
      ctx.fillRect(x + hw - px * 0.22, y + hh - px * 0.22, px * 0.5, px * 0.5);
      return;
    }

    const { solid, inner } = reveal(px);
    const m = compose(parent, g);
    if (solid * alpha > 0.01) {
      setFrame(m);
      ctx.globalAlpha = solid * alpha;
      if (px <= SPRITE_EM * 1.4) {
        const box = (100 / SPRITE_EM) * sprite(g.ch, color).width;
        ctx.drawImage(sprite(g.ch, color), -box / 2, -box / 2, box, box);
      } else {
        ctx.font = `700 100px ${FONT}`;
        ctx.fillStyle = color;
        ctx.fillText(g.ch, 0, 0);
      }
      const d = Math.hypot(x - aim.x, y - aim.y);
      if (inner < 0.5 && d < best) {
        best = d;
        nearest = { x, y, px, angle: Math.atan2(m.b, m.a) };
      }
    }
    if (inner * alpha > 0.01) {
      for (const kid of childrenOf(g)) glyph(kid, m, inner * alpha);
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Deep inside, start two letters up: everything farther out is off screen.
  const base = Math.max(0, cam.path.length - 2);
  const frame = frameOf(cam, base);

  if (base > 0) {
    const root = cam.path[base - 1];
    for (const kid of childrenOf(root)) glyph(kid, frame, 1);
  } else {
    const scale = Math.hypot(frame.a, frame.b);
    const overview = Math.min(1, (view.fit * 2.5) / scale);

    // Nebula glow behind each rose.
    ctx.globalCompositeOperation = 'lighter';
    for (const halo of scene.halos) {
      setFrame(frame);
      const g = ctx.createRadialGradient(halo.x, halo.y, 0, halo.x, halo.y, halo.R * 1.5);
      g.addColorStop(0, halo.color + '38');
      g.addColorStop(0.55, halo.color + '12');
      g.addColorStop(1, halo.color + '00');
      ctx.globalAlpha = overview;
      ctx.fillStyle = g;
      ctx.fillRect(halo.x - halo.R * 1.5, halo.y - halo.R * 1.5, halo.R * 3, halo.R * 3);
    }
    ctx.globalCompositeOperation = 'source-over';

    for (const group of scene.groups) {
      const [cx, cy] = apply(frame, group.cx, group.cy);
      const radius = group.radius * scale;
      if (cx + radius < -hw || cx - radius > hw || cy + radius < -hh || cy - radius > hh) continue;

      if (group.outline && overview > 0.02) {
        setFrame(frame);
        ctx.beginPath();
        for (const [px, py] of group.outline) ctx.lineTo(px, py);
        ctx.closePath();
        const [ox, oy] = group.origin;
        const shade = ctx.createRadialGradient(ox, oy, group.reach * 0.2, ox, oy, group.reach * 1.1);
        shade.addColorStop(0, '#000000');
        shade.addColorStop(1, group.color);
        // Darken what lies behind, then tint.
        ctx.globalAlpha = 0.62 * overview;
        ctx.fillStyle = '#000';
        ctx.fill();
        ctx.globalAlpha = group.glow * overview;
        ctx.fillStyle = shade;
        ctx.fill();
      }
      for (const g of group.glyphs) glyph(g, frame, 1);
    }
  }
  ctx.globalAlpha = 1;
  return nearest;
}
