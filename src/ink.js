import { fontFor } from './fonts.js';

/** Horizontal strips of ink, sampled along the middle of each band. */
export function runsFromMask(mask, size, bands) {
  let top = size, bottom = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (mask[y * size + x]) {
        top = Math.min(top, y);
        bottom = y + 1;
        break;
      }
    }
  }
  const runs = [];
  if (bottom <= top) return runs;
  const h = (bottom - top) / bands;
  for (let band = 0; band < bands; band++) {
    const y = top + h * (band + 0.5);
    const row = Math.floor(y) * size;
    let start = -1;
    for (let x = 0; x <= size; x++) {
      const inked = x < size && mask[row + x];
      if (inked && start < 0) start = x;
      if (!inked && start >= 0) {
        if (x - start >= 3) runs.push({ x0: start, x1: x, y, h });
        start = -1;
      }
    }
  }
  return runs;
}

/** Browser only: the strips of one character, in the glyph's -50..50 box. */
export function createRasterizer() {
  const size = 160, em = 128, unit = 100 / em;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const cache = new Map();
  return (ch, script = false) => {
    const key = script ? '~' + ch : ch;
    let runs = cache.get(key);
    if (runs) return runs;
    ctx.clearRect(0, 0, size, size);
    ctx.font = fontFor(em, script);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(ch, size / 2, size / 2);
    const { data } = ctx.getImageData(0, 0, size, size);
    const mask = new Uint8Array(size * size);
    for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] > 127 ? 1 : 0;
    const bands = /[a-z]/.test(ch) ? 11 : 13;
    runs = runsFromMask(mask, size, bands).map((r) => ({
      x0: (r.x0 - size / 2) * unit,
      x1: (r.x1 - size / 2) * unit,
      y: (r.y - size / 2) * unit,
      h: r.h * unit,
    }));
    cache.set(key, runs);
    return runs;
  };
}
