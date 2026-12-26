import { createCamera, zoomAt, pan, settle } from './camera.js';
import { fontFor } from './fonts.js';
import { backingRatio } from './quality.js';
import { ART, PAINTED } from './scene.js';
import { loadArtwork, loadLayer } from './artwork.js';
import { createDetail } from './detail.js';
import { createPhraseBook } from './phrasebook.js';
import { createRenderer } from './render.js';
import { attachInput } from './input.js';

const canvas = document.getElementById('universe');
const ctx = canvas.getContext('2d', { alpha: false });
const hint = document.getElementById('hint');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const json = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};

// The picture, the fonts and a first helping of lines, before anything shows.
const picture = await json('data/art.json');
const [art, manifest] = await Promise.all([
  loadArtwork(picture.base, ART, PAINTED),
  json('data/phrases/index.json'),
  document.fonts.load(fontFor(40)),
]);
const book = createPhraseBook({
  manifest,
  load: async (file) => (await json(`data/phrases/${file}`)).phrases,
  store: localStorage,
});
await book.ready();
const detail = createDetail({
  layers: picture.layers,
  // Each piece can be 16 MB once decoded, so phones keep fewer.
  limit: matchMedia('(pointer: coarse)').matches ? 4 : 10,
  load: (layer) => loadLayer(layer, ART),
  onReady: () => schedule(),
});
const render = createRenderer(ctx, art, book, detail);
const home = { x: ART.width / 2, y: ART.height / 2 };
addEventListener('pagehide', book.save);
let saving = 0;
// ?dpr=2 forces a density, e.g. to render a 4K or 8K frame on any display.
const forced = Number(new URLSearchParams(location.search).get('dpr')) || 0;

const view = { width: 0, height: 0, dpr: 1, fit: 1 };
const cam = createCamera(home.x, home.y);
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

const hold = () => settle(cam, home, view.fit, view.width / 2, view.height / 2);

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
  draw();
  if (wanted.zoom) schedule();
}

function draw() {
  last = render(cam, view);
  clearTimeout(saving);
  saving = setTimeout(book.save, 600);
}

function reset() {
  Object.assign(cam, { x: home.x, y: home.y, k: view.fit });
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
  // On a tall screen the outer edges of the wrapping may leave the frame, so the
  // roses, and their words, are larger.
  const across = view.width < view.height ? ART.roses : ART.width;
  view.fit = Math.min(view.width / across, view.height / ART.height) || 1;
  if (first) cam.k = view.fit;
  else cam.k *= view.fit / oldFit;
  hold();
  draw();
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
window.universe = { camera: cam, view, book, get last() { return last; } };
