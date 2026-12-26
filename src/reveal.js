/**
 * How a letter turns into the poetry inside it.
 *
 * @param {number} px  the letter's current height on screen, in pixels
 * @returns {{solid: number, inner: number}} opacity (0..1) of the solid letter
 *   and of the smaller words that fill it
 */
export function reveal(px) {
  // TODO(human): shape the transition between scales, i.e. how `t` (0 = solid
  // letter, 1 = full of words) and the solid letter's fade depend on `px`.
  // The lines below are a working placeholder: a linear cross-fade, 60 to 220px.
  const t = Math.min(1, Math.max(0, (px - 60) / 160));
  // The faint ghost of a huge letter dies away, so deep space stays black.
  const gone = Math.min(1, Math.max(0, (px - 500) / 900));
  return { solid: (1 - 0.93 * t) * (1 - gone), inner: t };
}
