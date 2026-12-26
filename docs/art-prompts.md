# Making the new pictures

The site can't be sharper than the files it is given. Follow these in order.

## 1. The master

Attach the original reference picture to your image tool and ask:

> Recreate this bouquet with the same composition, framing and 16:9 aspect:
> eight roses in the same positions, sizes and colours, golden-edged translucent
> wrapping, burgundy satin bow with a gold infinity clasp, baby's breath and
> leaves, on a black starry cosmic background with faint nebula.
> Photorealistic, fine petal veins, dew and fabric texture, sharp everywhere, no
> depth-of-field blur. No text, letters, hearts or watermarks. Edges fade to
> pure black.

Aim for about 6700 × 3760 (under 8192 wide), at least 3344 × 1882. Many tools
make smaller pictures first, so use their upscale step. Save it as
`assets/bouquet-hires.png` (or `.webp`).

Then the compliments are re-aligned to the new roses (`ROSES` in
`src/scene.js`, and `PAINTED` emptied), and:

    node scripts/slice-art.mjs assets/bouquet-hires.png

## 2. The eight close-ups

The command above cuts `assets/reference/rose-1.webp` to `rose-8.webp`.
Give your tool one at a time:

> Add fine detail to this exact image. Keep every petal edge, position and
> colour unchanged; do not reframe. Add petal veins, velvet texture and dew.
> No text. At least 2048 pixels wide.

Save each under the same name in `assets/closeups/`, keeping the same shape,
and run the command again. A close-up that moved the petals will show a jump
when zooming, and is worth remaking.
