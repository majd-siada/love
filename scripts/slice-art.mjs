// Turns a large master picture into what the site loads: an overview, tiles at
// full resolution, and any rose close-ups. Needs `cwebp` (brew install webp).
//
//   node scripts/slice-art.mjs assets/bouquet-hires.png
//
// It also cuts one reference picture per rose into assets/reference/. Put the
// detailed versions, under the same names, in assets/closeups/ and run it again.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ART, ROSES } from '../src/scene.js';

const TILE = 2048;
const BASE = 3344; // overview width: safe for a phone's canvas
const QUALITY = '90';

/** The largest centred part of the master with the picture's shape. */
export function aspectCrop(width, height) {
  const shape = ART.width / ART.height;
  const w = Math.min(width, Math.round(height * shape));
  const h = Math.min(height, Math.round(width / shape));
  // A pixel or two of rounding is not worth a crop.
  const cw = width - w > 2 ? w : width, ch = height - h > 2 ? h : height;
  return [Math.floor((width - cw) / 2), Math.floor((height - ch) / 2), cw, ch];
}

/** Pieces of at most TILE pixels, overlapping by two so that no seam shows. */
export function tiles(width, height) {
  const cols = Math.ceil(width / (TILE - 2)), rows = Math.ceil(height / (TILE - 2));
  const out = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = Math.floor((i * width) / cols), y = Math.floor((j * height) / rows);
      out.push([x, y,
        Math.min(width - x, Math.ceil(width / cols) + 2),
        Math.min(height - y, Math.ceil(height / rows) + 2)]);
    }
  }
  return out;
}

/** The frame cut around a rose for its close-up, in world units. */
export function closeupRect([cx, cy, rx, ry]) {
  const x = Math.max(0, Math.round(cx - rx * 1.15)), y = Math.max(0, Math.round(cy - ry * 1.15));
  return [x, y,
    Math.min(ART.width - x, Math.round(rx * 2.3)),
    Math.min(ART.height - y, Math.round(ry * 2.3))];
}

function sizeOf(file) {
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file], { encoding: 'utf8' });
  return ['pixelWidth', 'pixelHeight'].map((key) => Number(out.match(new RegExp(`${key}: (\\d+)`))[1]));
}

function cut(from, [x, y, w, h], to, width = 0) {
  const resize = width && width < w ? ['-resize', String(width), '0'] : [];
  execFileSync('cwebp', ['-quiet', '-q', QUALITY, '-crop', ...[x, y, w, h].map(String), ...resize, from, '-o', to]);
}

function main(master) {
  const [fullW, fullH] = sizeOf(master);
  const [ox, oy, width, height] = aspectCrop(fullW, fullH);
  if (width < BASE) console.warn(`The master is ${width} px wide after cropping; at least ${BASE} is wanted.`);
  const density = width / ART.width;
  const baseDensity = Math.min(width, BASE) / ART.width;
  const world = ([x, y, w, h]) => [x, y, w, h].map((v) => +(v / density).toFixed(3));

  rmSync('assets/art', { recursive: true, force: true });
  mkdirSync('assets/art', { recursive: true });
  cut(master, [ox, oy, width, height], 'assets/art/base.webp', BASE);

  const layers = [];
  if (density > baseDensity * 1.1) {
    tiles(width, height).forEach(([x, y, w, h], i) => {
      const src = `assets/art/tile-${i}.webp`;
      cut(master, [ox + x, oy + y, w, h], src);
      layers.push({ src, rect: world([x, y, w, h]), from: +baseDensity.toFixed(3) });
    });
  }

  // Frames are remembered when first cut, so later edits to ROSES cannot shift
  // a close-up away from the picture it was made from.
  const frames = 'assets/reference/frames.json';
  mkdirSync('assets/reference', { recursive: true });
  const made = existsSync('assets/closeups') ? readdirSync('assets/closeups') : [];
  const rects = made.length && existsSync(frames)
    ? JSON.parse(readFileSync(frames, 'utf8'))
    : ROSES.map(({ face }) => closeupRect(face));
  writeFileSync(frames, JSON.stringify(rects));
  rects.forEach((rect, i) => {
    const name = `rose-${i + 1}`;
    if (!made.length) {
      const [x, y, w, h] = rect.map((v) => Math.round(v * density));
      cut(master, [ox + x, oy + y, Math.min(w, width - x), Math.min(h, height - y)], `assets/reference/${name}.webp`);
    }
    const file = made.find((f) => f.startsWith(`${name}.`));
    if (!file) return;
    const source = `assets/closeups/${file}`;
    const [w, h] = sizeOf(source);
    if (Math.abs(w / h / (rect[2] / rect[3]) - 1) > 0.02) {
      console.warn(`${file} has a different shape from its reference; left out.`);
      return;
    }
    const src = `assets/art/${name}.webp`;
    cut(source, [0, 0, w, h], src, w >= h ? TILE : Math.floor((TILE * w) / h));
    layers.push({ src, rect, from: +density.toFixed(3), closeup: true });
  });

  writeFileSync('data/art.json', `${JSON.stringify({ base: 'assets/art/base.webp', layers }, null, 1)}\n`);
  console.log(`${width}×${height}: overview, ${layers.filter((l) => !l.closeup).length} tiles, ${layers.filter((l) => l.closeup).length} close-ups`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('usage: node scripts/slice-art.mjs <master picture>');
  main(process.argv[2]);
}
