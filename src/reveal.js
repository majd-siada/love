/**
 * How one layer of poetry hands over to the next, finer one.
 *
 * @param {number} t  progress from this layer (0) to the next (1) as you zoom
 * @returns {{coarse: number, fine: number}} opacity (0..1) of each layer.
 *   Both layers share the same petals, so at most one may be visible at a time.
 */
export function reveal(t) {
  // TODO(human): shape the handover between layers, i.e. when the large phrases
  // leave and how quickly the small ones arrive, without ever showing both.
  // The lines below are a working placeholder: a quick fade out, then in.
  const turn = 0.95;
  return {
    coarse: Math.min(1, Math.max(0, (turn - t) / 0.07)),
    fine: Math.min(1, Math.max(0, (t - turn) / 0.05)),
  };
}
