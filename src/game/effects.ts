// Cinematic effects (pyrefly bursts, typewriter dialogue).
//
// These default ON for everyone. They used to follow the OS
// `prefers-reduced-motion` flag, but browsers/environments that report that
// flag (including some embedded preview frames) made the effects invisible
// with no explanation, which reads as a bug. Instead the player controls it
// explicitly here, and the setting can be changed any time in Options.
const EFFECTS_KEY = 'tidal-triad-effects-v1';
const EFFECTS_EVENT = 'tidal-triad-effects-change';

let cached: boolean | null = null;

function readStored(): boolean {
  try {
    const raw = localStorage.getItem(EFFECTS_KEY);
    if (raw === null) return true;
    return raw !== '0' && raw !== 'false';
  } catch {
    return true;
  }
}

export function effectsEnabled(): boolean {
  if (cached === null) cached = readStored();
  return cached;
}

export function setEffectsEnabled(on: boolean): void {
  cached = on;
  try {
    localStorage.setItem(EFFECTS_KEY, on ? '1' : '0');
  } catch {
    /* Keep the in-memory value for this session. */
  }
  window.dispatchEvent(new CustomEvent(EFFECTS_EVENT, { detail: on }));
}

/** Subscribe to changes from elsewhere in the UI (e.g. the Options screen). */
export function onEffectsChange(listener: (on: boolean) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<boolean>).detail);
  window.addEventListener(EFFECTS_EVENT, handler);
  return () => window.removeEventListener(EFFECTS_EVENT, handler);
}
