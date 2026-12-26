// Prepares the picture once, in the browser: lifts out the painted words and
// softens the edges so it melts into the black around it.

/** Cream lettering is far less red-heavy than any petal behind it. */
const lettering = (r, g, b) => r > 150 && g > 122 && b > 92 && g > r * 0.68;

/** Fill lettering inside `boxes` from its surroundings. `data` is RGBA. */
export function erase(data, width, boxes, grow = 4) {
  for (const [x0, y0, x1, y1] of boxes) {
    const w = x1 - x0, h = y1 - y0;
    const at = (x, y) => ((y0 + y) * width + x0 + x) * 4;
    let hole = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = at(x, y);
        if (!lettering(data[i], data[i + 1], data[i + 2])) continue;
        // Take the soft halo around each stroke as well.
        for (let v = Math.max(0, y - grow); v <= Math.min(h - 1, y + grow); v++) {
          for (let u = Math.max(0, x - grow); u <= Math.min(w - 1, x + grow); u++) hole[v * w + u] = 1;
        }
      }
    }
    const filled = [];
    const average = (x, y, open) => {
      let n = 0, r = 0, g = 0, b = 0;
      for (const [u, v] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1], [x - 1, y - 1], [x + 1, y + 1], [x + 1, y - 1], [x - 1, y + 1]]) {
        if (open && u >= 0 && v >= 0 && u < w && v < h && open[v * w + u]) continue;
        const i = at(u, v);
        r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
      }
      return n ? [r / n, g / n, b / n] : null;
    };
    // Close the holes from their rims inward, then smooth what was filled.
    for (let left = true; left;) {
      left = false;
      const next = hole.slice();
      let progressed = false;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!hole[y * w + x]) continue;
          const c = average(x, y, hole);
          if (!c) { left = true; continue; }
          data.set(c, at(x, y));
          next[y * w + x] = 0;
          progressed = true;
          filled.push([x, y]);
        }
      }
      hole = next;
      if (!progressed) break;
    }
    for (let pass = 0; pass < 12; pass++) for (const [x, y] of filled) data.set(average(x, y), at(x, y));
  }
}

function feather(g, width, height, depth) {
  g.globalCompositeOperation = 'destination-out';
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
    [0, 0, depth, 0, 0, 0, depth, height], [width, 0, width - depth, 0, width - depth, 0, depth, height],
    [0, 0, 0, depth, 0, 0, width, depth], [0, height, 0, height - depth, 0, height - depth, width, depth],
  ]) {
    const fade = g.createLinearGradient(x0, y0, x1, y1);
    fade.addColorStop(0, '#000f');
    fade.addColorStop(1, '#0000');
    g.fillStyle = fade;
    g.fillRect(rx, ry, rw, rh);
  }
}

export async function loadArtwork({ src, width, height }, painted) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, width, height);
  const pixels = g.getImageData(0, 0, width, height);
  erase(pixels.data, width, painted);
  g.putImageData(pixels, 0, 0);
  feather(g, width, height, 46);
  // A copy kept on the GPU, since the working canvas was read back.
  return createImageBitmap(canvas);
}
