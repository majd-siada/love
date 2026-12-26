// Measurements of the reference picture, in its own pixels, which double as
// world coordinates: where its painted words are, and where new ones may go.
import { boxOf } from './shapes.js';

export const ART = { src: 'assets/bouquet.webp', width: 1672, height: 941, roses: 1180 };

/** Boxes around the words painted into the picture, to be erased. */
export const PAINTED = [
  [722, 30, 902, 156], [420, 138, 578, 288], [1104, 134, 1284, 266], [758, 256, 958, 388],
  [304, 384, 440, 476], [1228, 334, 1410, 460], [504, 484, 690, 612], [988, 490, 1196, 622],
];

// face: the rose's ellipse. words: centre and widest line of its main compliment.
export const ROSES = [
  { theme: 'romance', face: [850, 345, 190, 160], words: [858, 322, 330] },
  { theme: 'desire', face: [815, 108, 160, 100], words: [815, 92, 270] },
  { theme: 'adoration', face: [490, 222, 155, 112], words: [497, 212, 255] },
  { theme: 'eternal', face: [1158, 215, 162, 122], words: [1192, 200, 265] },
  { theme: 'passion', face: [368, 448, 132, 122], words: [374, 430, 236] },
  { theme: 'passion', face: [1310, 425, 145, 122], words: [1320, 398, 250] },
  { theme: 'sensuality', face: [595, 558, 160, 128], words: [596, 548, 245] },
  { theme: 'devotion', face: [1088, 562, 165, 132], words: [1092, 555, 270] },
];

// Further places on each rose's petals, in units of its face radii.
const AROUND = [[-0.36, -0.66], [0.36, -0.66], [-0.52, -0.36], [0.52, -0.36], [-0.52, 0.36], [0.52, 0.36], [0, 0.66]];

export const HERO_SIZE = 30; // largest main compliment
export const CENTRE_SIZE = 40; // the central rose speaks loudest
export const PETAL_SIZE = 10; // largest petal compliment

const clash = (a, b) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.y - b.y) < (a.size + b.size) * 0.75;

/** Every fixed place for a line: the eight main ones first, then the petals. */
export function slots() {
  const out = ROSES.map(({ theme, words: [x, y, width] }, i) => ({
    theme, x, y, width, size: i ? HERO_SIZE : CENTRE_SIZE, hero: true,
  }));
  for (const { theme, face: [cx, cy, rx, ry] } of ROSES) {
    for (const [u, v] of AROUND) {
      const slot = { theme, x: cx + u * rx, y: cy + v * ry, width: rx * 0.66, size: PETAL_SIZE, hero: false };
      if (!out.some((other) => clash(slot, other))) out.push(slot);
    }
  }
  return out;
}

/** The rose faces as outlines, where the deeper layers of lines are set. */
export const faces = () => ROSES.map(({ theme, face: [cx, cy, rx, ry] }) => {
  const points = Array.from({ length: 36 }, (_, i) =>
    [cx + rx * Math.cos((i / 36) * 6.2832), cy + ry * Math.sin((i / 36) * 6.2832)]);
  return { theme, points, box: boxOf(points) };
});
