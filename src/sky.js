/** Stars and drifting dust. They shift a little with depth, to sell the fall. */
export function createSky(count = 420) {
  const stars = Array.from({ length: count }, (_, i) => ({
    x: Math.random() * 2 - 1,
    y: Math.random() * 2 - 1,
    z: 0.15 + Math.random() * 0.85,
    phase: Math.random() * Math.PI * 2,
    color: ['#ffffff', '#ffd3e2', '#cbb6ff'][i % 3],
    dust: i % 14 === 0,
  }));
  return function draw(ctx, { width, height, dpr }, depth, time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const reach = Math.hypot(width, height) / 2;
    for (const s of stars) {
      // Each star flows outward as you go deeper and returns from the centre.
      const cycle = (((depth * 0.09 * s.z + s.phase / 6.283) % 1) + 1) % 1;
      const spread = (0.35 + cycle * 1.15) * reach;
      const x = width / 2 + s.x * spread + (s.dust ? Math.sin(time * 0.11 + s.phase) * 14 : 0);
      const y = height / 2 + s.y * spread + (s.dust ? Math.cos(time * 0.09 + s.phase) * 14 : 0);
      const fade = Math.min(1, cycle * 5, (1 - cycle) * 5);
      const twinkle = 0.65 + 0.35 * Math.sin(time * (0.5 + s.z) + s.phase);
      const r = s.dust ? 2.6 * s.z : 0.9 * s.z;
      ctx.globalAlpha = fade * twinkle * (s.dust ? 0.22 : 0.7 * s.z);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
}
