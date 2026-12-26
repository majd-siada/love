// Run after adding a collection: lists every line that breaks the house rules.
import { readFileSync } from 'node:fs';
import { tooAlike } from '../src/similar.js';

const root = new URL('../data/phrases/', import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, root)));
const all = Object.values(read('index.json')).flat().flatMap((file) => read(file).phrases.map((text) => ({ text, file })));
const pairs = [];
for (let i = 0; i < all.length; i++) {
  for (let j = i + 1; j < all.length; j++) if (tooAlike(all[i].text, all[j].text)) pairs.push([all[i], all[j]]);
}
console.log(`${all.length} phrases, ${pairs.length} near-duplicate pairs`);
for (const [a, b] of pairs) console.log(`  ${b.file}: "${b.text}"  ~  "${a.text}"`);
