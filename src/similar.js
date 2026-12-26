// Spots lines that say nearly the same thing. This compares words, not meaning:
// it folds common synonyms and endings together, then measures overlap.

const FILLER = new Set(('a an the is are am be to of in on at for my your you i we our me it its this that and or ' +
  'with so very just all like as when than then too own').split(' '));

const SAME = {
  soul: 'heart', spirit: 'heart', adore: 'love', cherish: 'love', treasure: 'love', loving: 'love',
  forever: 'always', eternal: 'always', endless: 'always', everlasting: 'always', infinite: 'always',
  lovely: 'beautiful', gorgeous: 'beautiful', stunning: 'beautiful', beauty: 'beautiful',
  fire: 'flame', blaze: 'flame', crave: 'want', yearn: 'want', long: 'want', ache: 'want',
  grin: 'smile', gaze: 'glance', stare: 'glance', nearness: 'closeness',
};

export function keywords(line) {
  const out = new Set();
  for (let word of line.toLowerCase().match(/[a-z']+/g) ?? []) {
    word = word.replace(/'s$/, '');
    if (FILLER.has(word)) continue;
    if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) word = word.slice(0, -1);
    out.add(SAME[word] ?? word);
  }
  return out;
}

export function tooAlike(a, b) {
  const x = keywords(a), y = keywords(b);
  let shared = 0;
  for (const word of x) if (y.has(word)) shared++;
  return shared / (x.size + y.size - shared || 1) >= 0.6;
}
