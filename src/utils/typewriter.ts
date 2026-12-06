/**
 * Pure timing rules for the FFX-style typewriter dialogue reveal.
 * Kept React-free (like src/game/*) so the rhythm can be unit-tested.
 *
 * FFX dialogue reveals fast — roughly one character per frame at 30fps —
 * with natural speech pauses after punctuation. These constants encode that
 * rhythm: a quick base tick, a beat after commas/colons, and a longer
 * breath after sentence-ending punctuation (each ellipsis dot gets its
 * own dramatic hesitation).
 */
export const TYPEWRITER_BASE_MS = 24;
export const TYPEWRITER_COMMA_MS = 85;
export const TYPEWRITER_SENTENCE_MS = 170;
export const TYPEWRITER_ELLIPSIS_MS = 110;

/** Pause to wait after revealing the character at `index` in `text`. */
export function typewriterDelay(text: string, index: number): number {
  const ch = text[index];
  if (ch === '.') {
    // Every dot of an ellipsis hesitates; a lone dot ends a sentence.
    const inEllipsis = text[index + 1] === '.' || text[index - 1] === '.';
    return inEllipsis ? TYPEWRITER_ELLIPSIS_MS : TYPEWRITER_SENTENCE_MS;
  }
  if (ch === '!' || ch === '?') return TYPEWRITER_SENTENCE_MS;
  if (ch === ',' || ch === ':' || ch === ';') return TYPEWRITER_COMMA_MS;
  return TYPEWRITER_BASE_MS;
}
