import { createCamera, zoomAt, pan, settle } from './camera.js';
import { SERIF, SCRIPT } from './fonts.js';
import { backingRatio } from './quality.js';
import { buildBouquet } from './bouquet.js';
import { createRenderer } from './render.js';
import { attachInput } from './input.js';

const canvas = document.getElementById('universe');
const ctx = canvas.getContext('2d', { alpha: false });
const hint = document.getElementById('hint');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Fonts must be ready before any phrase is measured.
await Promise.all([SERIF, SCRIPT].map((family) => document.fonts.load(`700 40px ${family}`)));

const scene = buildBouquet();
const render = createRenderer(ctx, scene);
// ?dpr=2 forces a density, e.g. to render a 4K or 8K frame on any display.
const forced = Number(new URLSearchParams(location.search).get('dpr')) || 0;

const view = { width: 0, height: 0, dpr: 1, fit: 1 };
const cam = createCamera(scene.home.x, scene.home.y);
// Input is gathered here and applied once per frame, however fast it arrives.
const wanted = { zoom: 0, x: 0, y: 0, dx: 0, dy: 0 };
let queued = false;
let last = null;

function schedule() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(frame);
  }
}

const hold = () => settle(cam, scene.home, view.fit, view.width / 2, view.height / 2);

// Nothing moves on its own: a frame is drawn only when the view has changed.
function frame() {
  queued = false;
  if (wanted.dx || wanted.dy) {
    pan(cam, wanted.dx, wanted.dy);
    wanted.dx = wanted.dy = 0;
  }
  if (wanted.zoom) {
    let step = still ? wanted.zoom : wanted.zoom * 0.25;
    if (Math.abs(wanted.zoom) < 0.004) step = wanted.zoom;
    wanted.zoom -= step;
    zoomAt(cam, wanted.x, wanted.y, Math.exp(step));
  }
  hold();
  last = render(cam, view);
  if (wanted.zoom) schedule();
}

function reset() {
  Object.assign(cam, { x: scene.home.x, y: scene.home.y, k: view.fit });
  wanted.zoom = wanted.dx = wanted.dy = 0;
  schedule();
}

function resize() {
  const first = !view.width;
  const oldFit = view.fit;
  view.width = canvas.clientWidth;
  view.height = canvas.clientHeight;
  view.dpr = backingRatio(view.width, view.height, forced || devicePixelRatio || 1);
  canvas.width = Math.round(view.width * view.dpr);
  canvas.height = Math.round(view.height * view.dpr);
  view.fit = Math.min(view.width / scene.size.width, view.height / scene.size.height) || 1;
  if (first) cam.k = view.fit;
  else cam.k *= view.fit / oldFit;
  hold();
  last = render(cam, view);
}

attachInput(canvas, {
  zoom(x, y, amount) {
    hint.classList.add('gone');
    wanted.x = x;
    wanted.y = y;
    wanted.zoom = Math.max(-2.5, Math.min(2.5, wanted.zoom + amount));
    schedule();
  },
  pan(dx, dy) {
    wanted.dx += dx;
    wanted.dy += dy;
    schedule();
  },
  reset,
});

addEventListener('resize', resize);
resize();

// For inspecting the universe from the console.
window.universe = { camera: cam, view, scene, get last() { return last; } };
