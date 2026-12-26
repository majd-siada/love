import test from 'node:test';
import assert from 'node:assert/strict';
import { pick, createDetail } from '../src/detail.js';
import { tiles, aspectCrop, closeupRect } from '../scripts/slice-art.mjs';

const layer = (src, x, from) => ({ src, rect: [x, 0, 100, 100], from });
const layers = [layer('a', 0, 2), layer('b', 100, 2), layer('c', 0, 4)];
const view = [0, 0, 90, 90];
const names = (list) => list.map((l) => l.src);
const later = () => new Promise((done) => setTimeout(done, 0));

test('only layers on screen and near their threshold are picked', () => {
  assert.deepEqual(names(pick(layers, view, 1)), []);
  assert.deepEqual(names(pick(layers, view, 1.6)), ['a'], 'preloaded a little early');
  assert.deepEqual(names(pick(layers, view, 9)), ['a', 'c']);
});

test('the cache never holds more than its limit', async () => {
  const many = Array.from({ length: 9 }, (_, i) => layer(`t${i}`, i * 100, 1));
  let open = 0, most = 0;
  const detail = createDetail({
    layers: many,
    limit: 3,
    load: async () => {
      most = Math.max(most, ++open);
      return { close: () => open-- };
    },
    onReady: () => {},
  });
  const ctx = { drawImage() {} };
  for (let i = 0; i < 9; i++) {
    detail.draw(ctx, [i * 100, 0, i * 100 + 250, 90], 5);
    await later();
  }
  assert.ok(most <= 3, `held ${most}`);
});

test('a layer is drawn once loaded, and only above its threshold', async () => {
  let ready = 0;
  const drawn = [];
  const detail = createDetail({ layers, limit: 4, load: async (l) => l.src, onReady: () => ready++ });
  const ctx = { drawImage: (image) => drawn.push(image) };
  detail.draw(ctx, view, 3);
  assert.deepEqual(drawn, []);
  await later();
  assert.ok(ready > 0);
  detail.draw(ctx, view, 3);
  assert.deepEqual(drawn, ['a']);
});

test('a layer that fails to load is not asked for again', async () => {
  let asked = 0;
  const detail = createDetail({
    layers: [layers[0]], limit: 4, onReady: () => {},
    load: async () => { asked++; throw new Error('missing'); },
  });
  for (let i = 0; i < 3; i++) {
    detail.draw({ drawImage() {} }, view, 9);
    await later();
  }
  assert.equal(asked, 1);
});

test('tiles cover the whole master, each within the size limit', () => {
  const [width, height] = [6688, 3764];
  const all = tiles(width, height);
  for (const [, , w, h] of all) assert.ok(w <= 2048 && h <= 2048);
  for (let x = 0; x < width; x += 97) {
    for (let y = 0; y < height; y += 89) {
      assert.ok(all.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h), `${x},${y}`);
    }
  }
});

test('a master of another shape is cropped evenly to the picture', () => {
  assert.deepEqual(aspectCrop(3344, 1882), [0, 0, 3344, 1882]);
  const [x, y, w, h] = aspectCrop(4000, 1882);
  assert.equal(y, 0);
  assert.equal(x, Math.floor((4000 - w) / 2));
  assert.ok(Math.abs(w / h - 1672 / 941) < 0.002);
});

test('a close-up frame stays inside the picture', () => {
  const [x, y, w, h] = closeupRect([815, 60, 160, 100]);
  assert.ok(x >= 0 && y >= 0 && x + w <= 1672 && y + h <= 941);
});
