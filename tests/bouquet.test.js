import test from 'node:test';
import assert from 'node:assert/strict';
import { write, buildBouquet } from '../src/bouquet.js';
import { picker, THEMES, THEME_KEYS } from '../src/verses.js';

const measure = () => 0.5;
const read = (glyphs) => glyphs.map((g) => g.ch).join('');
const squash = (s) => s.replaceAll(' ', '');
const line = (from, to) => [from, to];

const style = (next) => ({ theme: 'passion', seed: 1, color: '#fff', next });

test('only complete phrases are set on a curve', () => {
  const glyphs = [];
  write(glyphs, line([0, 0], [400, 0]), 10, style(picker('passion', 3)), measure);
  const phrases = [...THEMES.passion.lines, ...THEMES.passion.short].map(squash);
  for (const part of read(glyphs).split('·')) assert.ok(phrases.includes(part), part);
  assert.ok(glyphs.every((g) => g.x >= 0 && g.x <= 400));
});

test('a curve too short for any phrase shrinks the type instead of cutting words', () => {
  const glyphs = [];
  write(glyphs, line([0, 0], [20, 0]), 10, style(picker('passion', 3)), measure);
  assert.ok(THEMES.passion.short.map(squash).includes(read(glyphs)));
  assert.ok(glyphs[0].s < 10);
});

test('text reads left to right even on a right-to-left curve', () => {
  const glyphs = [];
  write(glyphs, line([400, 0], [0, 0]), 10, style(picker('passion', 3)), measure);
  assert.ok(glyphs[0].x < glyphs.at(-1).x);
  assert.ok(Math.abs(glyphs[0].r) < 1e-9);
});

test('phrases do not repeat until the theme is used up', () => {
  const next = picker('desire', 9);
  const total = THEMES.desire.lines.length + THEMES.desire.short.length;
  const seen = new Set(Array.from({ length: total }, () => next(Infinity, (p) => p.length)));
  assert.equal(seen.size, total);
});

test('the bouquet holds five roses with particles', () => {
  const scene = buildBouquet(measure);
  assert.equal(scene.halos.length, 5);
  assert.equal(THEME_KEYS.length, 5);
  assert.ok(scene.dust.length >= 4000);
  assert.ok(scene.groups.every((g) => Number.isFinite(g.radius)));
});

test('no letter anywhere in the bouquet collides with another', () => {
  const all = buildBouquet(measure).groups.flatMap((g) => g.glyphs);
  const hits = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      // Letters of one line sit side by side; separate lines need a clear gap.
      const need = ((a.s + b.s) / 2) * (a.line === b.line ? 0.4 : 0.95);
      if (Math.abs(a.x - b.x) < need && Math.hypot(a.x - b.x, a.y - b.y) < need) {
        hits.push(`${a.theme} ${a.ch}@${a.x | 0},${a.y | 0} / ${b.theme} ${b.ch}`);
      }
    }
  }
  assert.deepEqual(hits.slice(0, 12), [], `${hits.length} collisions`);
});

test('no petal phrase is repeated more than twice in the whole bouquet', () => {
  const petals = buildBouquet(measure).groups.filter((g) => g.ring !== undefined && g.reach < 160);
  const times = {};
  for (const g of petals) {
    for (const phrase of read(g.glyphs).split('·')) if (phrase) times[phrase] = (times[phrase] ?? 0) + 1;
  }
  assert.deepEqual(Object.entries(times).filter(([, n]) => n > 2), []);
});
