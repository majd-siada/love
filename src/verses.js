// Every word in the universe comes from here.

export const THEMES = {
  passion: {
    name: 'Passion',
    colors: ['#ff2d4f', '#e3123f', '#ff5a6e'],
    lines: [
      'you arrive and every quiet thing in me catches light',
      'my pulse learned its hurry from the sound of your name',
      'you are the red hour when the sky forgets to be careful',
      'I would burn slowly, gladly, at the edge of your laughter',
      'your courage is a flame that warms without asking permission',
      'the air between us is a sentence neither of us can finish calmly',
      'you make ordinary evenings behave like the first night of the world',
      'something fearless wakes in me whenever you look up',
      'you are not a spark, you are the reason the dark gave up',
      'I carry the heat of one glance through an entire winter',
      'your joy strikes like a match in a locked cathedral',
      'even my patience leans toward you with its sleeves on fire',
    ],
  },
  desire: {
    name: 'Desire',
    colors: ['#c2185b', '#9e1b52', '#e0457b'],
    lines: [
      'I want the unhurried version of you, the one the clocks never meet',
      'your voice low in the dark rearranges my gravity',
      'there is a tide in me that answers only to your nearness',
      'I memorise the space where your shoulder meets the lamplight',
      'stay until the candle forgets what it was measuring',
      'your name tastes like something I have been waiting to say',
      'the distance of one breath is the longest road I know',
      'I reach for you the way roots reach for hidden rivers',
      'you are the pause before the music that I never want to end',
      'every almost touch between us is a small and bright eternity',
      'I would trade a hundred certain mornings for your maybe tonight',
      'your silence has a warmth I keep walking toward',
    ],
  },
  admiration: {
    name: 'Admiration',
    colors: ['#ff9ebb', '#ffc2d4', '#f06f98'],
    lines: [
      'you make kindness look like an art that took centuries to master',
      'the way you listen could teach the sea to be still',
      'your mind is a garden where even the doubts bloom politely',
      'you hold your ground so gently that the ground feels honoured',
      'there is nothing borrowed in your brilliance',
      'you notice the small things that were afraid of being missed',
      'your honesty is clear water over very old stone',
      'rooms become braver a moment after you enter them',
      'you turn what hurt you into shelter for someone else',
      'I have watched you begin again and it was magnificent',
      'your curiosity makes the universe feel newly unopened',
      'grace is simply the word people use when they mean the way you move through trouble',
    ],
  },
  devotion: {
    name: 'Devotion',
    colors: ['#8e1f3a', '#b22a4c', '#d14868'],
    lines: [
      'I will keep the porch light of my heart burning for you',
      'on your heaviest days let me be the floor that does not move',
      'I choose you in the loud years and in the plain ones',
      'my loyalty is not a vow I made, it is the shape I grew into',
      'when you cannot believe in yourself, borrow my certainty',
      'I will learn every weather of you and carry the right coat',
      'what you love, I will guard as though it were small and breathing',
      'I am here for the unphotographed hours',
      'you never have to shine for me to stay',
      'let the world be late, I am not leaving the doorway',
      'I want to be the hand that is still there when yours wakes',
      'patiently, like water making a home in limestone, I have made mine in you',
    ],
  },
  eternal: {
    name: 'Eternal Love',
    colors: ['#b98cff', '#d9b8ff', '#ff8fc7'],
    lines: [
      'before there were stars there was already a direction I was facing',
      'if time folds back on itself I will find you at the crease',
      'the light that left us tonight will still be saying your name in a million years',
      'I have loved you in a language older than my mouth',
      'every ending I imagine has you in the next room',
      'we are two comets that agreed on the same impossible orbit',
      'when the last sun cools, something of this warmth will remain',
      'you are the constant my whole equation was solving for',
      'forever is not long, it is deep, and we are still falling in',
      'somewhere a galaxy is turning slowly into the shape of us',
      'I would recognise your soul with every light put out',
      'what began as wonder refuses to learn how to stop',
    ],
  },
};

export const THEME_KEYS = Object.keys(THEMES);

/** Deterministic child seed, so a revisited place shows the same words. */
export function mix(seed, i) {
  let h = Math.imul(seed ^ (i + 0x9e3779b9), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** An endless word source that reads as consecutive lines of one theme. */
export function stream(theme, seed) {
  const { lines } = THEMES[theme];
  let line = seed % lines.length;
  let words = lines[line].split(' ');
  let i = 0;
  const refill = () => {
    line = (line + 1 + (seed % 5)) % lines.length;
    words = lines[line].split(' ');
    i = 0;
  };
  return {
    /** As many whole words as fit in `capacity` characters, at least one. */
    take(capacity) {
      if (i >= words.length) refill();
      let out = words[i++];
      while (i < words.length && out.length + 1 + words[i].length <= capacity) out += ' ' + words[i++];
      return out;
    },
  };
}
