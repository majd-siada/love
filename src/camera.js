// The view is a point of the bouquet held at the centre of the screen, and a
// scale. It never turns or drifts; only the visitor's hand changes it.
// Screen coordinates are pixels measured from the centre of the viewport.

// The picture has only so much detail; past this it is colour, not roses.
export const MAX_ZOOM = 2 ** 5;

export const createCamera = (x = 0, y = 0, k = 1) => ({ x, y, k });

/** Zoom about a screen point, leaving what is under it exactly where it is. */
export function zoomAt(cam, sx, sy, factor) {
  cam.x += (sx / cam.k) * (1 - 1 / factor);
  cam.y += (sy / cam.k) * (1 - 1 / factor);
  cam.k *= factor;
}

export function pan(cam, dx, dy) {
  cam.x -= dx / cam.k;
  cam.y -= dy / cam.k;
}

/**
 * Keep the view within the overview frame. At the overview itself there is no
 * slack at all, so the bouquet sits dead centre and cannot be moved.
 */
export function settle(cam, home, fit, halfW, halfH) {
  cam.k = Math.min(fit * MAX_ZOOM, Math.max(fit, cam.k));
  const slackX = halfW / fit - halfW / cam.k;
  const slackY = halfH / fit - halfH / cam.k;
  cam.x = Math.min(home.x + slackX, Math.max(home.x - slackX, cam.x));
  cam.y = Math.min(home.y + slackY, Math.max(home.y - slackY, cam.y));
}
