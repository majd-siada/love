// Every word in the universe comes from here: short compliments, one feeling
// each, always set whole on a single line.

export const THEMES = {
  romance: {
    name: 'Romance',
    colors: ['#ffd9cf', '#ffc2c9', '#ffe9dc'],
    phrases: [
      'You are my favorite view.', 'My heart chose you.', 'Every love song is you.',
      'You make moonlight jealous.', 'My favorite hello is yours.', 'You feel like first love.',
      'Your smile melts my heart.', 'You are my sweetest story.', 'I adore your every glance.',
      'You make my heart dance.', 'Loving you feels like spring.', 'You are my happiest thought.',
      'My heart smiles at you.', 'You turn moments into magic.', 'Your laugh is my music.',
      'With you, the world glows.', 'You are worth every wish.', 'My dream wears your face.',
    ],
  },
  sensuality: {
    name: 'Sensuality',
    colors: ['#ffb6a8', '#ff9ea6', '#ffd0c2'],
    phrases: [
      'Your touch is pure silk.', 'Your voice feels like velvet.', 'My sweetest temptation.',
      'You move like slow fire.', 'Your lips are warm poetry.', 'Your skin holds the moonlight.',
      'I crave your gentle hands.', 'You are honey and midnight.', 'Your whisper undoes me.',
      'Your gaze feels like a kiss.', 'You wear desire so softly.', 'Your scent lingers on me.',
      'Every curve of your smile.', 'You are velvet after dark.', 'Slow mornings suit your skin.',
      'Your warmth is intoxicating.', 'You taste like summer wine.', 'Softness with a spark.',
    ],
  },
  adoration: {
    name: 'Adoration',
    colors: ['#ffadc6', '#ffd2de', '#ff93b4'],
    phrases: [
      'Beautiful beyond imagination.', 'A beauty without comparison.', 'Elegance in every detail.',
      'Made of pure magic.', 'Your eyes are magic.', 'You are art that breathes.',
      'Grace follows you everywhere.', 'You shine without trying.', 'Your mind is breathtaking.',
      'Kindness looks stunning on you.', 'You are rare and radiant.', 'I marvel at you daily.',
      'Perfectly, wonderfully you.', 'Your soul is luminous.', 'Even roses admire you.',
      'You make wonder look easy.', 'Stunning, inside and out.', 'You are pure elegance.',
    ],
  },
  passion: {
    name: 'Passion',
    colors: ['#ff6276', '#ff8290', '#ffa3aa'],
    phrases: [
      'You take my breath away.', 'You set my soul alight.', 'My pulse knows your name.',
      'You are my favorite fire.', 'Irresistibly beautiful.', 'I burn for your smile.',
      'You make my blood sing.', 'One look and I melt.', 'You are wildly magnetic.',
      'My heart races to you.', 'Your fire feels like home.', 'You are breathtakingly bold.',
      'Every heartbeat says your name.', 'You ignite every evening.', 'I am helplessly yours.',
      'Your kiss could stop time.', 'You are my red-hot dream.', 'Nothing thrills me like you.',
    ],
  },
  devotion: {
    name: 'Devotion',
    colors: ['#f06c84', '#ff8fa0', '#eaa4ac'],
    phrases: [
      'I choose you, always.', 'My heart is your home.', 'I am yours completely.',
      'You are my safe place.', 'I will never let go.', 'Every day, I choose you.',
      'Your joy is my purpose.', 'I am here for you.', 'You are my quiet certainty.',
      'My loyalty wears your name.', 'Beside you is where I belong.', 'You can always lean on me.',
      'I treasure your whole heart.', 'My arms are your shelter.', 'You are my forever promise.',
      'I love every part of you.', 'With you, I am whole.', 'My love will keep you warm.',
    ],
  },
  desire: {
    name: 'Desire',
    colors: ['#f4699e', '#ff8cb6', '#ea80c4'],
    phrases: [
      'I want all your evenings.', 'Come closer, my darling.', 'You are impossible to resist.',
      'I ache to be near you.', 'Impossible to forget.', 'Stay with me tonight.',
      'You haunt my sweetest dreams.', 'I long for your voice.', 'My thoughts keep finding you.',
      'Your eyes pull me under.', 'You are my delicious secret.', 'One more kiss, please.',
      'I hunger for your laughter.', 'You are all I crave.', 'Your nearness is bliss.',
      'I want you, slowly.', 'You awaken every sense.', 'My midnight wish is you.',
    ],
  },
  eternal: {
    name: 'Eternal Love',
    colors: ['#c4a2ff', '#dec6ff', '#ffa2d2'],
    phrases: [
      'Your presence feels like heaven.', 'You are my forever.', 'Love you beyond the stars.',
      'In every life, you.', 'You outshine every galaxy.', 'My soul remembers yours.',
      'Forever starts with you.', 'You are my endless sky.', 'Time stands still for you.',
      'Our love outlasts the stars.', 'You are written in starlight.', 'I will always find you.',
      'My universe begins with you.', 'Always you, only you.', 'You are my one eternity.',
      'Infinity looks like us.', 'Heaven sounds like your name.', 'Loving you never ends.',
    ],
  },
};

export const THEME_KEYS = Object.keys(THEMES);

export const PHRASES = Object.fromEntries(THEME_KEYS.map((key) => [key, THEMES[key].phrases]));

/** Deterministic child seed, so a revisited place shows the same words. */
export function mix(seed, i) {
  let h = Math.imul(seed ^ (i + 0x9e3779b9), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
