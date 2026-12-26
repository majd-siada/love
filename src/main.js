import { createCamera, zoomAt, pan, rotateAt, rebase, frameOf } from './camera.js';
import { createRasterizer } from './ink.js';
import { fontFor, SERIF, SCRIPT } from './fonts.js';
import { backingRatio, createGovernor } from './quality.js';
import { createNebula, createShafts, createBloom, drawDust } from './effects.js';
import { createGlyphSource } from './glyphs.js';
import { buildBouquet } from './bouquet.js';
import { draw } from './render.js';
import { createSky } from './sky.js';
import { attachInput } from './input.js';

const canvas = document.getElementById('universe');
const ctx = canvas.getContext('2d', { alpha: false });
const hint = document.getElementById('hint');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Fonts must be ready before any letter is measured or cached.
await Promise.all([SERIF, SCRIPT].map((family) => document.fonts.load(`700 40px ${family}`)));

const ruler = document.createElement('canvas').getContext('2d');
const widths = new Map();
const measure = (ch, script = false) => {
  const key = script ? '~' + ch : ch;
  let w = widths.get(key);
  if (w === undefined) {
    ruler.font = fontFor(100, script);
    widths.set(key, (w = ruler.measureText(ch).width / 100));
  }
  return w;
};

const scene = buildBouquet(measure);
scene.box = { x: -600, y: -650, size: 1200 };
scene.nebula = createNebula(scene.halos, scene.box);
scene.shafts = createShafts();
const bloom = createBloom();
const governor = createGovernor();
// ?dpr=2 forces a density, e.g. to render a 4K or 8K frame on any display.
const forced = Number(new URLSearchParams(location.search).get('dpr')) || 0;
const kidsOf = createGlyphSource(createRasterizer(), measure);
const topLevel = scene.groups.flatMap((g) => g.glyphs);
// Level 0 is the bouquet itself; below it, every letter holds more letters.
const childrenOf = (node) => (node ? kidsOf(node) : topLevel);
const sky = createSky();
// The bouquet is painted into its own layer and only repainted when the view
// changes, so twinkling costs little even on an 8K screen.
const layer = document.createElement('canvas');
const layerCtx = layer.getContext('2d');
let painted = '';
let motes = null;

const view = { width: 0, height: 0, dpr: 1, fit: 1, time: 0, aim: { x: 0, y: 0 } };
let scaleFactor = 1; // below 1 only while moving on a struggling machine
let lastMove = 0;
let lastFrame = performance.now();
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

function sharpen() {
  view.dpr = backingRatio(view.width, view.height, forced || devicePixelRatio || 1) * scaleFactor;
  canvas.width = Math.round(view.width * view.dpr);
  canvas.height = Math.round(view.height * view.dpr);
}

function resize() {
  const first = !view.width;
  const oldFit = view.fit;
  view.width = canvas.clientWidth;
  view.height = canvas.clientHeight;
  sharpen();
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
    rotateAt(cam, view.aim.x, view.aim.y, -nearest.angle * Math.min(0.4, amount * 0.9));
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
    lastMove = performance.now();
    if (immediate) applyZoom(amount);
    else pending = Math.max(-2.5, Math.min(2.5, pending + amount));
  },
  pan(dx, dy) {
    lastMove = performance.now();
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
  const moving = Math.abs(pending) > 0.001 || now - lastMove < 150;
  const factor = governor(now - lastFrame, moving);
  lastFrame = now;
  if (factor !== scaleFactor) {
    scaleFactor = factor;
    sharpen();
  }
  view.time = still ? 0 : now / 1000;

  const view_ = [cam.x, cam.y, cam.k, cam.a, cam.path.length, canvas.width, canvas.height].join();
  if (view_ !== painted) {
    painted = view_;
    if (layer.width !== canvas.width || layer.height !== canvas.height) {
      layer.width = canvas.width;
      layer.height = canvas.height;
    }
    layerCtx.setTransform(1, 0, 0, 1, 0, 0);
    layerCtx.clearRect(0, 0, layer.width, layer.height);
    ({ nearest, motes } = draw(layerCtx, scene, cam, view, childrenOf));
    // Bloom belongs to the distant view; deep among the letters it would haze.
    const m = frameOf(cam, 0);
    bloom(layerCtx, layer, Math.max(0.12, Math.min(1, (view.fit * 3) / Math.hypot(m.a, m.b))));
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  sky(ctx, view, still ? 0 : depth, view.time);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);
  if (motes) drawDust(ctx, scene.dust, motes.toScreen, motes.scale, view, motes.alpha, view.time);
  requestAnimationFrame(frame);
}

addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);

// For inspecting the universe from the console.
window.universe = { get camera() { return cam; }, view, scene };
