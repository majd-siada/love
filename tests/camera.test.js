import test from 'node:test';
import assert from 'node:assert/strict';
import { createCamera, zoomAt, pan, settle, MAX_ZOOM } from '../src/camera.js';

const home = { x: 0, y: 36 };
const under = (cam, sx, sy) => [cam.x + sx / cam.k, cam.y + sy / cam.k];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('the point under the pointer stays put while zooming', () => {
  const cam = createCamera(0, 36, 0.5);
  const before = under(cam, 120, -80);
  for (let i = 0; i < 30; i++) {
    zoomAt(cam, 120, -80, 1.1);
    settle(cam, home, 0.5, 400, 300);
  }
  under(cam, 120, -80).forEach((v, i) => near(v, before[i]));
});

test('at the overview the bouquet is centred and cannot be dragged', () => {
  const cam = createCamera(0, 36, 0.5);
  pan(cam, 300, -200);
  settle(cam, home, 0.5, 400, 300);
  assert.deepEqual([cam.x, cam.y], [0, 36]);
});

test('zooming all the way out returns to the exact centre', () => {
  const cam = createCamera(0, 36, 0.5);
  zoomAt(cam, 300, 200, 20);
  zoomAt(cam, -350, -250, 1 / 1000);
  settle(cam, home, 0.5, 400, 300);
  assert.deepEqual([cam.x, cam.y, cam.k], [0, 36, 0.5]);
});

test('zoom depth is bounded', () => {
  const cam = createCamera(0, 36, 1e12);
  settle(cam, home, 1, 400, 300);
  assert.equal(cam.k, MAX_ZOOM);
});
