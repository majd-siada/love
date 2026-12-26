import test from 'node:test';
import assert from 'node:assert/strict';
import { createCamera, zoomAt, pan, rotateAt, enter, exit, rebase, frameOf, compose, apply } from '../src/camera.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const node = { x: 20, y: -10, s: 8, r: 0.6 };
const screenOf = (cam, depth, p) => apply(frameOf(cam, depth), p[0], p[1]);

test('zoom keeps the point under the pointer still', () => {
  const cam = createCamera(5, 7, 2);
  const before = [(100 / cam.k) + cam.x, (-40 / cam.k) + cam.y];
  zoomAt(cam, 100, -40, 3);
  const [sx, sy] = screenOf(cam, 0, before);
  close(sx, 100);
  close(sy, -40);
});

test('pan moves the world with the finger', () => {
  const cam = createCamera(0, 0, 4);
  pan(cam, 8, -4);
  const [sx, sy] = screenOf(cam, 0, [0, 0]);
  close(sx, 8);
  close(sy, -4);
});

test('enter then exit round-trips', () => {
  const cam = createCamera(21, -9, 300);
  enter(cam, node);
  exit(cam);
  close(cam.x, 21);
  close(cam.y, -9);
  close(cam.k, 300);
  close(cam.a, 0);
});

test('rebase descends without moving anything on screen', () => {
  const cam = createCamera(20, -10, 5000);
  const before = screenOf(cam, 0, [21, -9]);
  rebase(cam, (n) => (n ? [] : [node]), 400, 300);
  assert.equal(cam.path.length, 1);
  const after = screenOf(cam, 0, [21, -9]);
  close(after[0], before[0], 1e-4);
  close(after[1], before[1], 1e-4);
});

test('rebase climbs out when the viewport leaves the node', () => {
  const cam = createCamera(20, -10, 5000);
  rebase(cam, (n) => (n ? [] : [node]), 400, 300);
  zoomAt(cam, 0, 0, 0.001);
  rebase(cam, (n) => (n ? [] : [node]), 400, 300);
  assert.equal(cam.path.length, 0);
});

test('compose places a child frame inside its parent', () => {
  const m = compose({ a: 2, b: 0, e: 10, f: 0 }, { x: 5, y: 0, s: 50, r: 0 });
  assert.deepEqual(apply(m, 0, 0), [20, 0]);
  assert.deepEqual(apply(m, 100, 0), [120, 0]);
});

test('rotating keeps the pivot still', () => {
  const cam = createCamera(5, 7, 2);
  const p = [60 / cam.k + cam.x, 30 / cam.k + cam.y];
  rotateAt(cam, 60, 30, 1.1);
  const [sx, sy] = screenOf(cam, 0, p);
  close(sx, 60);
  close(sy, 30);
});
