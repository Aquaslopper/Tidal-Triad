const VOLUME_KEY = 'tidal-triad-volume-v1';
const MUSIC_VOLUME_KEY = 'tidal-triad-music-volume-v1';

export function normalizeVolume(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : 1;
}

function loadStoredVolume(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? 1 : normalizeVolume(JSON.parse(raw));
  } catch {
    return 1;
  }
}

function saveStoredVolume(key: string, value: number): void {
  try {
    localStorage.setItem(key, JSON.stringify(normalizeVolume(value)));
  } catch { /* Continue using the current volume for this session. */ }
}

export function loadVolume(): number {
  return loadStoredVolume(VOLUME_KEY);
}

export function saveVolume(value: number): void {
  saveStoredVolume(VOLUME_KEY, value);
}

export function loadMusicVolume(): number {
  return loadStoredVolume(MUSIC_VOLUME_KEY);
}

export function saveMusicVolume(value: number): void {
  saveStoredVolume(MUSIC_VOLUME_KEY, value);
}
