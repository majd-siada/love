// Sharper pieces of the picture, fetched only when the view is close enough to
// need them. `rect` is in world units; `from` is the screen density, in device
// pixels per world unit, past which the layer below starts to look soft.

const AHEAD = 0.75; // start fetching this far before a layer is needed

/** Layers worth holding for this view, nearest to its centre first. */
export function pick(layers, [left, top, right, bottom], density) {
  const cx = (left + right) / 2, cy = (top + bottom) / 2;
  const far = ({ rect: [x, y, w, h] }) => Math.hypot(x + w / 2 - cx, y + h / 2 - cy);
  return layers
    .filter(({ rect: [x, y, w, h], from }) =>
      density > from * AHEAD && x < right && x + w > left && y < bottom && y + h > top)
    .sort((a, b) => (density > b.from) - (density > a.from) || far(a) - far(b));
}

export function createDetail({ layers, limit, load, onReady }) {
  const held = new Map(); // layer -> image, least recently wanted first
  const pending = new Set();
  const failed = new Set();
  let wanted = new Set();

  const trim = (room) => {
    for (const [layer, image] of held) {
      if (held.size + pending.size <= room) return;
      if (wanted.has(layer)) continue;
      image.close?.();
      held.delete(layer);
    }
  };

  async function fetchLayer(layer) {
    pending.add(layer);
    try {
      const image = await load(layer);
      pending.delete(layer);
      held.set(layer, image);
      trim(limit);
      onReady();
    } catch (error) {
      // The layer below simply stays on screen.
      pending.delete(layer);
      failed.add(layer);
      console.warn(`detail layer ${layer.src}: ${error.message}`);
    }
  }

  return {
    /** Draw what is ready, in world coordinates, and ask for what is missing. */
    draw(ctx, seen, density) {
      const near = pick(layers, seen, density).filter((l) => !failed.has(l)).slice(0, limit);
      wanted = new Set(near);
      for (const layer of near) {
        const image = held.get(layer);
        if (image) {
          held.delete(layer);
          held.set(layer, image);
        } else if (!pending.has(layer)) {
          trim(limit - 1);
          if (held.size + pending.size < limit) fetchLayer(layer);
        }
      }
      // Manifest order is coarse to fine, so finer pieces land on top.
      for (const layer of layers) {
        if (held.has(layer) && density > layer.from) ctx.drawImage(held.get(layer), ...layer.rect);
      }
    },
  };
}
