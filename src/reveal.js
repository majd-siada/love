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
  // The lines below are a working placeholder. The solid letter steps back
  // first (170 to 270px) as its words arrive (230 to 320px), by which size
  // they are big enough to read and the two never compete for the eye.
  const ramp = (from, to) => Math.min(1, Math.max(0, (px - from) / (to - from)));
  const fade = ramp(170, 270);
  // The faint ghost of a huge letter dies away, so deep space stays black.
  const gone = Math.min(1, Math.max(0, (px - 700) / 900));
  return { solid: (1 - 0.95 * fade) * (1 - gone), inner: ramp(230, 320) };
}
