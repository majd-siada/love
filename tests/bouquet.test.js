import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBouquet } from '../src/bouquet.js';
import { createLayout, placePetals } from '../src/text.js';
import { inside, subtract, touched } from '../src/shapes.js';
import { PHRASES, THEME_KEYS } from '../src/compliments.js';
import { reveal } from '../src/reveal.js';

const widthOf = (text) => text.length * 0.5;
const scene = buildBouquet();
const layout = createLayout(scene.shapes, [], widthOf);
const everywhere = [-600, -700, 600, 700];
// The widest compliment marks a roomy place to dive into.
const spot = placePetals(scene.shapes, [], widthOf, 0.6).sort((a, b) => b.w - a.w)[0];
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
  for (const level of [1, 2, 3]) {
    const all = collect(level).sort((a, b) => a.y - b.y || a.x - b.x);
    assert.ok(all.length > 30, `level ${level}: ${all.length}`);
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
  const counts = [1, 2, 3].map((level) => collect(level).length);
  assert.ok(counts[1] > counts[0] * 2 && counts[2] > counts[1] * 2, counts.join());
  const { x, y } = spot; // inside a front petal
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
  fresh(18, 16, [spot.x - size * 40, spot.y - size * 20, spot.x + size * 40, spot.y + size * 20], () => found++);
  const grown = (process.memoryUsage().heapUsed - before) / 1e6;
  assert.ok(found > 5);
  assert.ok(grown < 8, `${grown.toFixed(0)} MB`);
});

test('neighbouring phrases on a long row keep a clear space between them', () => {
  for (const level of [1, 3, 8]) {
    const size = 16 / 2 ** level;
    const all = collect(level, [spot.x - size * 200, spot.y - size * 20, spot.x + size * 200, spot.y + size * 20])
      .sort((a, b) => a.shape - b.shape || a.y - b.y || a.x - b.x);
    all.slice(1).forEach((b, i) => {
      const a = all[i];
      if (a.shape !== b.shape || a.y !== b.y) return;
      const gap = b.x - a.x - (a.w + b.w) / 2;
      assert.ok(gap >= size * 1.2, `level ${level}: "${a.text}" / "${b.text}" ${(gap / size).toFixed(2)}em`);
    });
  }
});

const petals = placePetals(scene.shapes, [], widthOf, 0.6);

test('compliments are short: seven themes, seven words at most', () => {
  assert.equal(THEME_KEYS.length, 7);
  for (const list of Object.values(PHRASES)) {
    assert.ok(list.length >= 18);
    for (const text of list) {
      const words = text.split(' ').length;
      assert.ok(words >= 2 && words <= 7 && text.length <= 34, text);
    }
  }
});

test('each petal carries one phrase at most, and nothing else does', () => {
  assert.equal(new Set(petals.map((p) => p.shape)).size, petals.length);
  assert.ok(petals.every((p) => scene.shapes[p.shape].kind === 'petal'));
  const total = scene.shapes.filter((s) => s.kind === 'petal').length;
  assert.ok(petals.length > total * 0.6, `${petals.length} of ${total}`);
});

test('petal phrases never overlap or slip under another shape', () => {
  for (const [i, a] of petals.entries()) {
    for (const b of petals.slice(i + 1)) {
      const apart = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= ((a.size + b.size) / 2) * 1.1;
      assert.ok(apart, `"${a.text}" meets "${b.text}"`);
    }
    for (const over of scene.shapes.slice(a.shape + 1)) {
      for (const [from, to] of touched(over.points, a.y - a.size * 0.55, a.y + a.size * 0.55)) {
        assert.ok(to <= a.x - a.w / 2 || from >= a.x + a.w / 2, `"${a.text}" is covered`);
      }
    }
  }
});

test('a theme does not repeat itself on the petals until it has said everything', () => {
  for (const theme of THEME_KEYS) {
    const said = petals.filter((p) => scene.shapes[p.shape].theme === theme).map((p) => p.text);
    assert.ok(new Set(said).size >= Math.min(said.length, PHRASES[theme].length) - 2, `${theme}: ${said.length}`);
  }
});

test('in a small window every named rose still shows a compliment at full view', () => {
  const fit = 0.42;
  const names = scene.labels.slice(0, -1);
  const boxes = names.map((l) => {
    const w = l.text.length * 0.45 * l.size;
    return { box: [l.x - w / 2 - 6, l.y - l.size * 0.75, l.x + w / 2 + 6, l.y + l.size * 0.75] };
  });
  const shown = placePetals(scene.shapes, boxes, (t) => t.length * 0.45, fit).filter((p) => p.size * fit >= 9);
  for (const name of scene.roses) {
    const [x0, y0, x1, y1] = name.box;
    assert.ok(shown.some((p) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1), `${name.theme} is silent`);
  }
});

test('the bouquet is dressed: veins, baby\'s breath behind the roses, and a clasp on the bow', () => {
  assert.ok(scene.shapes.filter((s) => s.kind === 'petal' || s.kind === 'leaf').every((s) => s.veins.length >= 3));
  assert.ok(scene.sprigs.length >= 10 && scene.sprigs.every((s) => s.blooms.length >= 6));
  assert.ok(scene.sprigsUnder <= scene.shapes.findIndex((s) => s.kind === 'petal'));
  const knot = scene.shapes.find((s) => s.kind === 'ribbon' && s.knot);
  const [x0, y0, x1, y1] = knot.box;
  const { x, y } = scene.clasp;
  assert.ok(x > x0 && x < x1 && y > y0 && y < y1);
});
