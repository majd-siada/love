import { apply, compose, frameOf } from './camera.js';
import { THEMES } from './verses.js';
import { fontFor } from './fonts.js';
import { reveal } from './reveal.js';

// Cached letters at several sizes, always scaled down, never up, so they stay
// sharp at any pixel density. Above the largest, letters are drawn as vectors.
const TIERS = [32, 64, 128];
const sprites = new Map();

function sprite(ch, color, script, em) {
  const key = ch + color + em + (script ? '~' : '');
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = em * 2;
    const g = c.getContext('2d');
    g.font = fontFor(em, script);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(ch, em, em);
    sprites.set(key, c);
  }
  return c;
}

function trace(ctx, points, close) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  if (close) ctx.closePath();
}

/** One petal body: soft shading behind the words and a lit lip beside them. */
function petal(ctx, group, alpha) {
  const [deep, mid, lit] = group.palette;
  const [ox, oy] = group.origin;
  const { reach } = group;

  trace(ctx, group.outline, true);
  const body = ctx.createRadialGradient(ox, oy, reach * 0.35, ox, oy, reach * 1.08);
  body.addColorStop(0, '#000000');
  body.addColorStop(0.62, deep);
  body.addColorStop(1, mid);
  ctx.globalAlpha = 0.82 * alpha;
  ctx.fillStyle = body;
  ctx.fill();

  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = lit;
  ctx.lineCap = 'round';
  trace(ctx, group.rim, false);
  for (const [width, strength] of [[2.4, 0.07], [0.7, 0.32]]) {
    ctx.lineWidth = width;
    ctx.globalAlpha = strength * alpha;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
}

const colorOf = (glyph) => glyph.color ?? THEMES[glyph.theme].colors[glyph.seed % 3];

/**
 * Draws one frame. Returns the drawn letter nearest to `view.aim`, which the
 * input layer uses to keep a diving visitor from falling into empty space.
 */
export function draw(ctx, scene, cam, view, childrenOf) {
  const { width, height, dpr, aim } = view;
  const hw = width / 2, hh = height / 2;
  let nearest = null, best = Infinity, motes = null;

  const setFrame = (m) =>
    ctx.setTransform(m.a * dpr, m.b * dpr, -m.b * dpr, m.a * dpr, (m.e + hw) * dpr, (m.f + hh) * dpr);

  function glyph(g, parent, alpha) {
    const [x, y] = apply(parent, g.x, g.y);
    const scale = Math.hypot(parent.a, parent.b);
    const px = scale * g.s;
    const r = px * 0.75;
    if (x + r < -hw || x - r > hw || y + r < -hh || y - r > hh) return;
    const color = colorOf(g);

    if (px * dpr < 4) {
      if (px * dpr < 1) return;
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
      const tier = TIERS.find((em) => em >= px * dpr);
      if (tier) {
        ctx.drawImage(sprite(g.ch, color, g.script, tier), -100, -100, 200, 200);
      } else {
        ctx.font = fontFor(100, g.script);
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
    const body = Math.min(1, (view.fit * 5) / scale);

    // Shafts of light from above, fading as you go in.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = overview * overview;
    ctx.drawImage(scene.shafts, 0, 0, ctx.canvas.width, ctx.canvas.height);

    // Nebula glow behind each rose.
    ctx.globalCompositeOperation = 'lighter';
    setFrame(frame);
    ctx.globalAlpha = overview;
    const { box } = scene;
    ctx.drawImage(scene.nebula, box.x, box.y, box.size, box.size);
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

    const visible = scene.groups.filter((group) => {
      const [cx, cy] = apply(frame, group.cx, group.cy);
      const radius = group.radius * scale;
      return cx + radius >= -hw && cx - radius <= hw && cy + radius >= -hh && cy - radius <= hh;
    });
    if (body > 0.02) {
      for (const group of visible) {
        if (!group.outline) continue;
        setFrame(frame);
        petal(ctx, group, body);
      }
    }
    for (const group of visible) {
      for (const g of group.glyphs) glyph(g, frame, 1);
    }
    const toScreen = (x, y) => {
      const [sx, sy] = apply(frame, x, y);
      return [sx + hw, sy + hh];
    };
    motes = { toScreen, scale, alpha: overview };
  }
  ctx.globalAlpha = 1;
  return { nearest, motes };
}
