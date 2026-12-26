export const SERIF = '"Hoefler Text", Baskerville, "Palatino Linotype", Georgia, serif';
export const SCRIPT = '"Snell Roundhand", "Segoe Script", "Apple Chancery", cursive';

export const fontFor = (px, script) => `700 ${px}px ${script ? SCRIPT : SERIF}`;
