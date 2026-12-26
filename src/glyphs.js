import { mix, stream } from './verses.js';

/**
 * The one rule that makes the universe bottomless: a letter is filled with
 * smaller words, and each of their letters is a glyph that obeys the same rule.
 *
 * `inkOf(ch)` gives the letter's inked strips; `measure(ch)` its advance in ems.
 */
export function createGlyphSource(inkOf, measure) {
  let held = new Set();
  let count = 0;
  return function childrenOf(glyph) {
    if (glyph.kids) return glyph.kids;
    const words = stream(glyph.theme, glyph.seed);
    const kids = [];
    for (const run of inkOf(glyph.ch, glyph.script)) {
      // A margin on every side keeps neighbouring words apart.
      const inset = Math.min(run.h * 0.18, (run.x1 - run.x0) * 0.08);
      const width = run.x1 - run.x0 - inset * 2;
      const tall = run.h * 0.8;
      const text = words.take(Math.max(1, Math.round(width / (tall * 0.46))));
      let advance = 0;
      for (const ch of text) advance += measure(ch) + 0.04;
      const s = Math.min(tall, width / advance);
      let x = run.x0 + inset + (width - advance * s) / 2;
      for (const ch of text) {
        const w = (measure(ch) + 0.04) * s;
        if (ch !== ' ') {
          kids.push({ ch, x: x + w / 2, y: run.y, s, r: 0, theme: glyph.theme, seed: mix(glyph.seed, kids.length) });
        }
        x += w;
      }
    }
    // Forget old places now and then; the seeds rebuild them identically.
    if (count > 150000) {
      for (const g of held) delete g.kids;
      held = new Set();
      count = 0;
    }
    Object.defineProperty(glyph, 'kids', { value: kids, configurable: true, enumerable: false });
    held.add(glyph);
    count += kids.length;
    return kids;
  };
}
