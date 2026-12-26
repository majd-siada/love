import test from 'node:test';
import assert from 'node:assert/strict';
import { row, typeset, finer, tint } from '../src/typeset.js';
import { buildBouquet, project, ART } from '../src/bouquet.js';

const widthOf = (text) => text.length * 0.45;
const phrases = ['You are lovely.', 'My heart is your home.', 'I adore you.', 'Stay with me tonight, love.'];
let n = 0;
const take = (theme, maxEm) => {
  const fitting = phrases.filter((p) => widthOf(p) <= maxEm);
  return fitting.length ? fitting[n++ % fitting.length] : null;
};

const bouquet = typeset(buildBouquet(), take, widthOf);
const box = (l) => [l.x - (l.em * l.size) / 2, l.y - l.size * 0.45, l.x + (l.em * l.size) / 2, l.y + l.size * 0.45];

function overlaps(lines) {
  const sorted = lines.map(box).sort((a, b) => a[0] - b[0]);
  const found = [];
  sorted.forEach((a, i) => {
    for (let j = i + 1; j < sorted.length && sorted[j][0] < a[2] - 0.01; j++) {
      const b = sorted[j];
      if (a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01) found.push([a, b]);
    }
  });
  return found;
}

test('the bouquet is thousands of whole phrases, inside the frame', () => {
  assert.ok(bouquet.length > 1500, `${bouquet.length} lines`);
  for (const line of bouquet) {
    assert.ok(phrases.includes(line.text));
    const [x0, y0, x1, y1] = box(line);
    assert.ok(x0 >= 0 && y0 >= 0 && x1 <= ART.width && y1 <= ART.height, line.text);
  }
});

test('no two phrases overlap, including the finer ones beneath', () => {
  assert.deepEqual(overlaps(bouquet).slice(0, 3), []);
  const some = bouquet.slice(0, 200);
  const under = some.flatMap((l) => finer(l, take, widthOf));
  assert.ok(under.length > 0);
  assert.deepEqual(overlaps([...bouquet, ...under]).slice(0, 3), []);
});

test('a row never grows wider than its place', () => {
  for (const width of [8, 20, 55, 130, 400]) {
    const lines = row(width, 4, (max) => take('x', max), widthOf);
    for (const l of lines) {
      assert.ok(l.x - (l.em * l.size) / 2 >= -0.01 && l.x + (l.em * l.size) / 2 <= width + 0.01);
    }
  }
});

test('finer phrases are set once and then kept', () => {
  assert.equal(finer(bouquet[0], take, widthOf), finer(bouquet[0], take, widthOf));
});

test('petals are lit at the lip and darken toward the base', () => {
  const tones = ['#ffcccc', '#cc2244', '#440011'];
  const sum = (css) => css.match(/\d+/g).reduce((a, b) => a + Number(b), 0);
  const steps = [0, 0.3, 0.6, 1].map((depth) => sum(tint(tones, depth)));
  assert.deepEqual(steps, [...steps].sort((a, b) => b - a));
});

test('a rose is a raised heart inside a deeper front cup', () => {
  const [, heart] = project(0, 0, 0);
  const [, front] = project(0, 1, 0);
  const [, back] = project(0, -1, 0);
  assert.ok(heart < -0.2, 'the heart stands up');
  assert.ok(front - heart > heart - back, 'the front wall is taller than the back');
});
