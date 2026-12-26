import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBouquet } from '../src/bouquet.js';
import { createLayout } from '../src/text.js';
import { inside, subtract, touched } from '../src/shapes.js';
import { PHRASES, THEME_KEYS } from '../src/verses.js';
import { reveal } from '../src/reveal.js';

const widthOf = (text) => text.length * 0.5;
const scene = buildBouquet();
const layout = createLayout(scene.shapes, [], widthOf);
const everywhere = [-600, -700, 600, 700];
const collect = (level, view = everywhere, base = 16) => {
  const out = [];
  layout(level, base, view, (p) => out.push(p));
  return out;
};

test('intervals: room inside a square, and what another shape takes away', () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  assert.deepEqual(inside(square, 2, 4), [[0, 10]]);
  assert.deepEqual(subtract([[0, 10]], touched([[4, 0], [6, 0], [6, 10], [4, 10]], 2, 4)), [[0, 4], [6, 10]]);
});

test('every phrase is a whole phrase of its theme', () => {
  for (const p of collect(1)) assert.ok(PHRASES[scene.shapes[p.shape].theme].includes(p.text), p.text);
});

test('no two phrases overlap, at any level', () => {
  for (const level of [0, 1, 2, 3]) {
    const all = collect(level).sort((a, b) => a.y - b.y || a.x - b.x);
    assert.ok(all.length > 50, `level ${level}: ${all.length}`);
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length && all[j].y - all[i].y < all[i].size; j++) {
        const gap = Math.abs(all[i].x - all[j].x) - (all[i].w + all[j].w) / 2;
        assert.ok(gap > 0, `level ${level}: "${all[i].text}" meets "${all[j].text}"`);
      }
    }
  }
});

test('no phrase crosses into a shape lying on top of its own', () => {
  for (const p of collect(1)) {
    for (const over of scene.shapes.slice(p.shape + 1)) {
      for (const [a, b] of touched(over.points, p.y - p.size * 0.6, p.y + p.size * 0.6)) {
        assert.ok(b <= p.x - p.w / 2 || a >= p.x + p.w / 2, `"${p.text}" is covered`);
      }
    }
  }
});

test('zooming in reveals more, smaller phrases, without limit', () => {
  const counts = [0, 1, 2].map((level) => collect(level).length);
  assert.ok(counts[1] > counts[0] * 2 && counts[2] > counts[1] * 2, counts.join());
  const [x, y] = [-136, 120]; // inside a front petal
  const size = 16 / 2 ** 14;
  assert.ok(collect(14, [x - size * 40, y - size * 20, x + size * 40, y + size * 20]).length > 5);
});

test('a place looks the same when you return to it', () => {
  const view = [-200, -200, 0, 0];
  const first = collect(2, view).map((p) => p.text + p.x + p.y);
  collect(5, view);
  assert.deepEqual(collect(2, view).map((p) => p.text + p.x + p.y), first);
});

test('the bouquet has all five themes and sits around its centre', () => {
  assert.deepEqual([...new Set(scene.shapes.map((s) => s.theme))].sort(), [...THEME_KEYS].sort());
  const boxes = scene.shapes.map((s) => s.box);
  const mid = (i) => (Math.min(...boxes.map((b) => b[i])) + Math.max(...boxes.map((b) => b[i + 2]))) / 2;
  assert.ok(Math.abs(mid(0) - scene.home.x) < 15, `${mid(0)}`);
  assert.ok(Math.abs(mid(1) - scene.home.y) < 45, `${mid(1)}`);
});

test('two layers of poetry are never visible at once', () => {
  for (let t = 0; t <= 1; t += 0.001) {
    const { coarse, fine } = reveal(t);
    assert.ok(coarse === 0 || fine === 0, `t=${t}`);
  }
});

test('deep zoom only sets the stretches on screen', () => {
  const fresh = createLayout(scene.shapes, [], widthOf);
  const before = process.memoryUsage().heapUsed;
  const size = 16 / 2 ** 18;
  let found = 0;
  fresh(18, 16, [-136 - size * 40, 120 - size * 20, -136 + size * 40, 120 + size * 20], () => found++);
  const grown = (process.memoryUsage().heapUsed - before) / 1e6;
  assert.ok(found > 5);
  assert.ok(grown < 8, `${grown.toFixed(0)} MB`);
});

test('neighbouring phrases on a long row keep a clear space between them', () => {
  for (const level of [1, 3, 8]) {
    const size = 16 / 2 ** level;
    const all = collect(level, [-136 - size * 200, 120 - size * 20, -136 + size * 200, 120 + size * 20])
      .sort((a, b) => a.shape - b.shape || a.y - b.y || a.x - b.x);
    all.slice(1).forEach((b, i) => {
      const a = all[i];
      if (a.shape !== b.shape || a.y !== b.y) return;
      const gap = b.x - a.x - (a.w + b.w) / 2;
      assert.ok(gap >= size * 1.2, `level ${level}: "${a.text}" / "${b.text}" ${(gap / size).toFixed(2)}em`);
    });
  }
});
