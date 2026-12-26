import test from 'node:test';
import assert from 'node:assert/strict';
import { runsFromMask } from '../src/ink.js';
import { createGlyphSource } from '../src/glyphs.js';
import { stream, mix } from '../src/verses.js';

test('finds the inked strips of a shape', () => {
  const size = 20;
  const mask = new Uint8Array(size * size);
  for (let y = 4; y < 16; y++) {
    for (let x = 2; x < 6; x++) mask[y * size + x] = 1;
    for (let x = 12; x < 18; x++) mask[y * size + x] = 1;
  }
  const runs = runsFromMask(mask, size, 4);
  assert.equal(runs.length, 8);
  assert.deepEqual(runs[0], { x0: 2, x1: 6, y: 5.5, h: 3 });
});

test('an empty shape has no strips', () => {
  assert.deepEqual(runsFromMask(new Uint8Array(100), 10, 4), []);
});

const square = () => [{ x0: -30, x1: 30, y: -10, h: 10 }, { x0: -30, x1: -10, y: 10, h: 10 }];
const measure = () => 0.5;

test('children are deterministic and stay inside the parent box', () => {
  const source = createGlyphSource(square, measure);
  const parent = () => ({ ch: 'A', x: 0, y: 0, s: 10, r: 0, theme: 'desire', seed: 42 });
  const a = source(parent());
  const b = source(parent());
  assert.ok(a.length > 0);
  assert.deepEqual(a, b);
  for (const g of a) {
    assert.ok(Math.abs(g.x) <= 50 && Math.abs(g.y) <= 50);
    assert.ok(g.s > 0 && g.s <= 10 * 1.08 + 1e-9);
    assert.notEqual(g.ch, ' ');
  }
});

test('word source always yields at least one word', () => {
  const words = stream('eternal', mix(1, 2));
  for (let i = 0; i < 100; i++) assert.ok(words.take(1).length > 0);
});
