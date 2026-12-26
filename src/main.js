import { createCamera, zoomAt, pan, rotateAt, rebase, frameOf } from './camera.js';
import { createRasterizer, FONT } from './ink.js';
import { createGlyphSource } from './glyphs.js';
import { buildBouquet } from './bouquet.js';
import { draw } from './render.js';
import { createSky } from './sky.js';
import { attachInput } from './input.js';

const canvas = document.getElementById('universe');
const ctx = canvas.getContext('2d', { alpha: false });
const hint = document.getElementById('hint');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ruler = document.createElement('canvas').getContext('2d');
ruler.font = `700 100px ${FONT}`;
const widths = new Map();
const measure = (ch) => {
  let w = widths.get(ch);
  if (w === undefined) widths.set(ch, (w = ruler.measureText(ch).width / 100));
  return w;
};

const scene = buildBouquet(measure);
const kidsOf = createGlyphSource(createRasterizer(), measure);
const topLevel = scene.groups.flatMap((g) => g.glyphs);
// Level 0 is the bouquet itself; below it, every letter holds more letters.
const childrenOf = (node) => (node ? kidsOf(node) : topLevel);
const sky = createSky();

const view = { width: 0, height: 0, dpr: 1, fit: 1, aim: { x: 0, y: 0 } };
let cam = createCamera();
let pending = 0; // zoom still to be eased in, as a natural logarithm
let depth = 0; // total zoom, for the stars
let nearest = null;

function fitScale() {
  return Math.min(view.width / scene.bounds.width, view.height / scene.bounds.height);
}

function reset() {
  cam = createCamera(scene.bounds.x, scene.bounds.y, view.fit);
  pending = 0;
  depth = 0;
}

function resize() {
  const first = !view.width;
  const oldFit = view.fit;
  view.width = canvas.clientWidth;
  view.height = canvas.clientHeight;
  view.dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(view.width * view.dpr);
  canvas.height = Math.round(view.height * view.dpr);
  view.fit = fitScale() || 1;
  if (first) reset();
  else cam.k *= view.fit / oldFit;
}

function applyZoom(amount) {
  const rootScale = () => { const m = frameOf(cam, 0); return Math.hypot(m.a, m.b); };
  if (amount < 0 && cam.path.length === 0) {
    // Heading back out, the bouquet returns to the middle of the sky.
    if (rootScale() < view.fit * 2) {
      const t = Math.min(1, -amount * 1.2);
      cam.x += (scene.bounds.x - cam.x) * t;
      cam.y += (scene.bounds.y - cam.y) * t;
    }
    amount = Math.max(amount, Math.log((view.fit * 0.6) / rootScale()));
    if (amount >= 0) return;
  }
  const factor = Math.exp(amount);
  zoomAt(cam, view.aim.x, view.aim.y, factor);
  // Aiming at black space would dive into nothing: drift toward the words.
  if (amount > 0 && nearest) {
    const dx = view.aim.x - nearest.x, dy = view.aim.y - nearest.y;
    if (Math.hypot(dx, dy) > nearest.px * 0.6) {
      const pull = Math.min(0.5, amount * 1.4);
      pan(cam, dx * pull, dy * pull);
    }
  }
  // Turn gently so the words you are falling into arrive the right way up.
  if (amount > 0 && nearest && nearest.px > 24) {
    rotateAt(cam, view.aim.x, view.aim.y, -nearest.angle * Math.min(0.3, amount * 0.5));
  }
  // And settle level again on the way out to the bouquet.
  const scale = rootScale();
  if (amount < 0 && scale < view.fit * 4) {
    const tilt = frameOf(cam, 0);
    rotateAt(cam, view.aim.x, view.aim.y, -Math.atan2(tilt.b, tilt.a) * Math.min(1, -amount * 1.5));
  }
  depth += amount;
  rebase(cam, childrenOf, view.width / 2, view.height / 2);
}

attachInput(canvas, {
  zoom(x, y, amount, immediate) {
    view.aim = { x, y };
    hint.classList.add('gone');
    if (immediate) applyZoom(amount);
    else pending = Math.max(-2.5, Math.min(2.5, pending + amount));
  },
  pan(dx, dy) {
    pan(cam, dx, dy);
    rebase(cam, childrenOf, view.width / 2, view.height / 2);
  },
  reset,
});

function frame(now) {
  if (Math.abs(pending) > 0.001) {
    const step = still ? pending : pending * 0.18;
    pending -= step;
    applyZoom(step);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  sky(ctx, view, still ? 0 : depth, still ? 0 : now / 1000);
  nearest = draw(ctx, scene, cam, view, childrenOf);
  requestAnimationFrame(frame);
}

addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);

// For inspecting the universe from the console.
window.universe = { get camera() { return cam; }, view };
