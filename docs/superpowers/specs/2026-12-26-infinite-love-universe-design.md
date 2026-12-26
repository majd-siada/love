# Infinite Love Universe — Design (approved 2026-12-26)

## Intent
An immersive, romantic art website: a bouquet of five cosmic roses in a pure-black
universe, constructed entirely from original English poetry. The deeper you zoom,
the more poetry you discover.

## Goals
- Five distinct roses in one bouquet: Passion, Desire, Admiration, Devotion, Eternal Love.
  Each has its own colour, petal shape, bloom openness and poetic voice.
- Text forms the flowers, stems and leaves. No flower images.
- Continuous zoom with new poetic layers at every depth, without a bottom.
- Wheel, trackpad pinch, touch pinch, drag to pan, zoom toward the pointer.
- Palette: deep crimson, burgundy, soft pink, subtle violet; stars and dust.

## Non-goals
Ecommerce, accounts, gift creation, menus or navigation.

## Anti-goals
An enlarged static image; cliché, childish or repetitive lines.

## Approaches
- **Canvas 2D with procedural level of detail (chosen):** crisp text, draws only
  what is visible; CPU-bound, so it needs culling.
- WebGL with distance-field text: faster, but small crisp text is much harder.
- DOM/SVG element per word: simple, but chokes at thousands of words.

## Decisions
- Plain JavaScript ES modules, no build step, no dependencies.
- Content at each depth is generated on demand from a seed, so revisiting shows the same words.
- The camera re-anchors on whatever you are inside, to survive deep zoom precision.

## Left to the builder
Layout geometry, the poetry itself, typography, particle behaviour.

## Revision: visual quality and readability
- Canvas backing follows the display's pixel density, up to 7680×4320.
- Readability outranks floral density: no two lines of text may touch. Roses, stems,
  leaves and names are laid out in separate space, enforced by a collision test.
- Petal phrases are always complete.
