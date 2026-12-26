import test from 'node:test';
import assert from 'node:assert/strict';
import { ART, ROSES, slots, faces } from '../src/scene.js';
import { createLayout } from '../src/text.js';
import { inside, subtract, touched } from '../src/shapes.js';
import { erase } from '../src/artwork.js';
import { reveal } from '../src/reveal.js';

const widthOf = (text) => text.length * 0.45;
let n = 0;
const layout = createLayout(faces(), widthOf, (_, maxEm) => {
  const text = `line number ${n++ % 9}`;
  return widthOf(text) <= maxEm ? text : null;
});
const collect = (level, view = [0, 0, ART.width, ART.height]) => {
  const out = [];
  layout(level, 6, view, (p) => out.push(p));
  return out;
};

test('intervals: room inside a square, and what another shape takes away', () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  assert.deepEqual(inside(square, 2, 4), [[0, 10]]);
  assert.deepEqual(subtract([[0, 10]], touched([[4, 0], [6, 0], [6, 10], [4, 10]], 2, 4)), [[0, 4], [6, 10]]);
});

test('every rose has a main place, petals have more, and no two places collide', () => {
  const all = slots();
  assert.equal(all.filter((s) => s.hero).length, ROSES.length);
  assert.ok(all.length >= 40, `${all.length}`);
  for (const [i, a] of all.entries()) {
    for (const b of all.slice(i + 1)) {
      assert.ok(Math.abs(a.x - b.x) >= (a.width + b.width) / 2 || Math.abs(a.y - b.y) >= (a.size + b.size) * 0.7,
        `${a.theme} ${a.x},${a.y} / ${b.theme} ${b.x},${b.y}`);
    }
  }
});

test('deeper layers never overlap and grow finer', () => {
  for (const level of [1, 2, 3]) {
    const all = collect(level).sort((a, b) => a.y - b.y || a.x - b.x);
    assert.ok(all.length > 10, `level ${level}: ${all.length}`);
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length && all[j].y - all[i].y < all[i].size; j++) {
        assert.ok(Math.abs(all[i].x - all[j].x) > (all[i].w + all[j].w) / 2);
      }
    }
  }
  assert.ok(collect(3).length > collect(1).length * 4);
});

test('a place keeps its words when you return to it', () => {
  const view = [700, 200, 1000, 500];
  const first = collect(2, view).map((p) => p.text + p.x);
  collect(4, view);
  assert.deepEqual(collect(2, view).map((p) => p.text + p.x), first);
});

test('erasing lifts cream lettering and leaves the petal colour', () => {
  const size = 20;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < data.length; i += 4) data.set([120, 10, 40, 255], i);
  for (let x = 6; x < 14; x++) data.set([255, 232, 205, 255], (10 * size + x) * 4);
  erase(data, size, [[2, 2, 18, 18]], 1);
  for (let x = 6; x < 14; x++) {
    const i = (10 * size + x) * 4;
    assert.deepEqual([...data.slice(i, i + 3)], [120, 10, 40]);
  }
});

test('two layers of lines are never visible at once', () => {
  for (let t = 0; t <= 1; t += 0.001) {
    const { coarse, fine } = reveal(t);
    assert.ok(coarse === 0 || fine === 0, `t=${t}`);
  }
});
