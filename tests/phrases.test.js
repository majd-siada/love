import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPhraseBook } from '../src/phrasebook.js';
import { tooAlike } from '../src/similar.js';

const root = new URL('../data/phrases/', import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, root)));
const manifest = read('index.json');
const all = Object.values(manifest).flat().flatMap((file) => read(file).phrases);
const widthOf = (text) => text.length * 0.45;

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};
const open = async (store = memory(), over = manifest) => {
  const book = createPhraseBook({ manifest: over, load: async (file) => read(file).phrases, store });
  await book.ready();
  return book;
};
const settle = () => new Promise((done) => setImmediate(done));

test('the library: seven themes, 900+ lines of three to seven words', () => {
  assert.equal(Object.keys(manifest).length, 7);
  assert.ok(all.length >= 900, `${all.length}`);
  for (const text of all) {
    const words = text.split(' ').length;
    assert.ok(words >= 3 && words <= 7, text);
  }
});

test('no line repeats or nearly repeats another, across all themes', () => {
  assert.equal(new Set(all.map((t) => t.toLowerCase())).size, all.length);
  const close = [];
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => tooAlike(a, b) && close.push(`${a} ~ ${b}`)));
  assert.deepEqual(close, []);
  assert.ok(tooAlike('Your eyes are magic.', 'Your eyes are pure magic.'));
});

test('a theme gives every one of its lines before any repeats, loading as it goes', async () => {
  const book = await open();
  const mine = manifest.passion.flatMap((file) => read(file).phrases);
  const got = [];
  for (let i = 0; i < mine.length; i++) {
    got.push(book.take('passion', 99, widthOf));
    await settle();
  }
  assert.equal(new Set(got).size, mine.length);
});

test('a later visit is given lines not seen before', async () => {
  const store = memory();
  const first = await open(store);
  const seen = Array.from({ length: 30 }, () => first.take('eternal', 99, widthOf));
  seen.forEach(first.shown);
  first.save();
  const second = await open(store);
  for (let i = 0; i < 30; i++) assert.ok(!seen.includes(second.take('eternal', 99, widthOf)));
});

test('lines pinned to the roses are never handed out again', async () => {
  const book = await open(memory(), { desire: manifest.desire.slice(0, 1) });
  const pinned = book.take('desire', 99, widthOf, { pin: true });
  for (let i = 0; i < 300; i++) assert.notEqual(book.take('desire', 99, widthOf), pinned);
});

test('nothing is returned when no line is short enough, and damaged history is ignored', async () => {
  const book = await open({ getItem: () => '{broken', setItem() {} });
  assert.equal(book.take('romance', 1, widthOf), null);
  assert.ok(book.take('romance', 99, widthOf));
});

test('once a first collection has all been seen, a new visit opens the next one', async () => {
  const store = memory();
  const [one, two] = manifest.adoration.map((file) => read(file).phrases);
  store.setItem('ilu.seen', JSON.stringify(one));
  const book = await open(store);
  for (let i = 0; i < 30; i++) assert.ok(two.includes(book.take('adoration', 99, widthOf)));
});

test('asked for new lines only, the book never offers one already seen', async () => {
  const store = memory();
  const mine = manifest.romance.flatMap((file) => read(file).phrases);
  store.setItem('ilu.seen', JSON.stringify(mine));
  const book = await open(store);
  assert.equal(book.take('romance', 99, widthOf, { fresh: true }), null);
  assert.ok(book.take('romance', 99, widthOf));
});
