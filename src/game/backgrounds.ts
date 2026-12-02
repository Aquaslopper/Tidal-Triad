/** Backgrounds are relative to the bundled index.html for browser and desktop. */
export const MATCH_BACKGROUNDS = [
  './img/bg-match-lagoon.jpg',
  './img/bg-match-temple.jpg',
  './img/bg-match-waterfall.jpg',
  './img/bg-match-village.jpg',
] as const;

/** Choose once when a match starts, not on every board render. */
export function pickMatchBackground(random: () => number = Math.random): string {
  return MATCH_BACKGROUNDS[Math.floor(random() * MATCH_BACKGROUNDS.length)];
}
