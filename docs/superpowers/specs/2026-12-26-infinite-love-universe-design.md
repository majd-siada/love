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

## Revision: realistic bouquet, straight phrases, smooth zoom

This replaces the letters-filled-with-words model and the curved layout above.

- **Stationary:** no drift, rotation, twinkle or idle animation. A frame is drawn
  only when the view changes. At the overview the bouquet is exactly centred and
  cannot be dragged; zoom holds the point under the pointer.
- **Bouquet:** layered rose petals, leaves, stems, paper wrap and ribbon, listed
  back to front as outlines (`src/bouquet.js`).
- **Typography:** only straight, horizontal, whole phrases, set in the visible
  part of each shape (`src/text.js`).
- **Depth:** each doubling of zoom swaps in a new layer at half the size, built
  only for what is on screen. Zoom is capped at 2^20.
- **Performance:** the cause of the lag was a full repaint with one draw per
  letter and new gradients every frame. Now one draw per phrase, with outlines,
  gradients, glows and starfield built once.

## Revision: short compliments

- Poems are gone. Every phrase is a compliment of 2–7 words (`src/compliments.js`).
- Seven rose themes: Romance, Sensuality, Adoration, Passion, Devotion, Desire,
  Eternal Love.
- One phrase per petal, on one line, sized to its petal. Each named rose has a
  broad front petal whose compliment reads at full view.
- Past about 6× zoom, airy layers of single-line compliments take over.

## Revision: the reference picture and a curated phrase library

Supersedes the drawn bouquet and the earlier phrase rules above.

- **Artwork:** `assets/bouquet.webp` is the supplied reference. Its painted words
  are erased in the browser at load (`src/artwork.js`); crisp vector lines are
  set over it (`src/scene.js`, `src/render.js`). Zoom is capped at 32x.
- **Library:** pre-written lines in `data/phrases/`, no generation at runtime.
  To add a collection, add a file, list it in `index.json`, and run
  `node scripts/check-library.mjs`.
- **Repeats:** none within a visit until a theme is used up; lines unseen on
  earlier visits come first (localStorage). Near-duplicates are checked by
  words and common synonyms, not by meaning.

## Revision: multi-resolution artwork

`data/art.json` names an overview picture and sharper layers over it: tiles of
the master, then per-rose close-ups. `src/detail.js` fetches only those on
screen once the view is dense enough, and keeps a bounded number.
`scripts/slice-art.mjs` produces them; see `docs/art-prompts.md`. World
coordinates stay 1672×941.

## Revision: the words are the flowers

Supersedes every earlier rendering section. No picture is displayed;
`docs/reference/composition.webp` only guided the layout.

- `src/bouquet.js`: petals, leaves, stems, paper and bow as outlines, never drawn.
- `src/typeset.js`: whole horizontal phrases fitted to each outline's rows,
  coloured by depth below the petal's lip; finer rows sit beneath each line.
- `src/render.js`: scales the last sharp frame while moving, resets all text at rest.
- Phrases repeat: the picture needs about 3,700 lines and the library has 913.
