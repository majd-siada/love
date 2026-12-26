/** Canvas backing resolution: native for the display, up to a true 8K frame. */
export const MAX_PIXELS = 7680 * 4320;

export const backingRatio = (width, height, dpr, cap = MAX_PIXELS) =>
  Math.min(dpr, Math.sqrt(cap / Math.max(1, width * height)));
