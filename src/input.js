/**
 * Wheel, trackpad, touch, mouse and keyboard, reduced to two intentions.
 * Positions are reported in pixels from the centre of the canvas.
 */
export function attachInput(canvas, { zoom, pan, reset }) {
  const pointers = new Map();
  const centred = (e) => {
    const box = canvas.getBoundingClientRect();
    return { x: e.clientX - box.left - box.width / 2, y: e.clientY - box.top - box.height / 2 };
  };

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const delta = Math.max(-120, Math.min(120, e.deltaY * unit));
    // ctrlKey marks a trackpad pinch, whose deltas are much smaller.
    const p = centred(e);
    zoom(p.x, p.y, -delta * (e.ctrlKey ? 0.012 : 0.0022));
  }, { passive: false });

  // Safari reports trackpad pinch as gesture events.
  let gestureScale = 1;
  addEventListener('gesturestart', (e) => { e.preventDefault(); gestureScale = e.scale; });
  addEventListener('gesturechange', (e) => {
    e.preventDefault();
    if (pointers.size) return; // touch screens already pinch through pointers
    const p = centred(e);
    zoom(p.x, p.y, Math.log(e.scale / gestureScale));
    gestureScale = e.scale;
  });

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, centred(e));
    canvas.classList.add('dragging');
  });

  const spread = () => {
    const [a, b] = [...pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  canvas.addEventListener('pointermove', (e) => {
    const previous = pointers.get(e.pointerId);
    if (!previous) return;
    const now = centred(e);
    if (pointers.size === 1) {
      pointers.set(e.pointerId, now);
      pan(now.x - previous.x, now.y - previous.y);
    } else if (pointers.size === 2) {
      const before = spread();
      pointers.set(e.pointerId, now);
      const after = spread();
      pan(after.x - before.x, after.y - before.y);
      if (before.d > 0 && after.d > 0) zoom(after.x, after.y, Math.log(after.d / before.d), true);
    }
  });

  const release = (e) => {
    pointers.delete(e.pointerId);
    if (!pointers.size) canvas.classList.remove('dragging');
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('dblclick', (e) => { const p = centred(e); zoom(p.x, p.y, Math.log(3)); });

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const moves = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };
    if (e.key === '+' || e.key === '=') zoom(0, 0, 0.5);
    else if (e.key === '-') zoom(0, 0, -0.5);
    else if (e.key === '0' || e.key === 'Escape') reset();
    else if (moves[e.key]) pan(...moves[e.key]);
    else return;
    e.preventDefault();
  });
}
