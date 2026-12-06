// Cinematic effects (pyrefly bursts, typewriter dialogue) and CRT overlay.
//
// These default ON for everyone. They used to follow the OS
// `prefers-reduced-motion` flag, but browsers/environments that report that
// flag (including some embedded preview frames) made the effects invisible
// with no explanation, which reads as a bug. Instead the player controls it
// explicitly here, and the setting can be changed any time in Options.
const EFFECTS_KEY = 'tidal-triad-effects-v1';
const EFFECTS_EVENT = 'tidal-triad-effects-change';
const CRT_KEY = 'tidal-triad-crt-v1';
const CRT_EVENT = 'tidal-triad-crt-change';

let cached: boolean | null = null;
let crtCached: boolean | null = null;

function readStored(key: string): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return true;
    return raw !== '0' && raw !== 'false';
  } catch {
    return true;
  }
}

function writeStored(key: string, eventName: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    /* Keep the in-memory value for this session. */
  }
  window.dispatchEvent(new CustomEvent(eventName, { detail: on }));
}

function subscribe(eventName: string, listener: (on: boolean) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<boolean>).detail);
  window.addEventListener(eventName, handler);
  return () => window.removeEventListener(eventName, handler);
}

export function effectsEnabled(): boolean {
  if (cached === null) cached = readStored(EFFECTS_KEY);
  return cached;
}

export function setEffectsEnabled(on: boolean): void {
  cached = on;
  writeStored(EFFECTS_KEY, EFFECTS_EVENT, on);
}

/** Subscribe to changes from elsewhere in the UI (e.g. the Options screen). */
export function onEffectsChange(listener: (on: boolean) => void): () => void {
  return subscribe(EFFECTS_EVENT, listener);
}

export function crtEnabled(): boolean {
  if (crtCached === null) crtCached = readStored(CRT_KEY);
  return crtCached;
}

export function setCrtEnabled(on: boolean): void {
  crtCached = on;
  writeStored(CRT_KEY, CRT_EVENT, on);
}

export function onCrtChange(listener: (on: boolean) => void): () => void {
  return subscribe(CRT_EVENT, listener);
}
