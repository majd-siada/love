/** Canvas backing resolution: native for the display, up to a true 8K frame. */
export const MAX_PIXELS = 7680 * 4320;

export const backingRatio = (width, height, dpr, cap = MAX_PIXELS) =>
  Math.min(dpr, Math.sqrt(cap / Math.max(1, width * height)));

/**
 * Keeps motion fluid on very large screens: if frames are slow while the view
 * is moving, resolution drops a step, and returns to native once it rests.
 */
export function createGovernor({ slow = 26, floor = 0.66, rest = 250 } = {}) {
  let average = 16, stillFor = 0, reduced = false;
  return function factor(frameMs, moving) {
    if (moving) {
      stillFor = 0;
      average += (Math.min(frameMs, 100) - average) * 0.12;
      if (average > slow) reduced = true;
    } else if ((stillFor += frameMs) > rest) {
      reduced = false;
      average = 16;
    }
    return reduced ? floor : 1;
  };
}
