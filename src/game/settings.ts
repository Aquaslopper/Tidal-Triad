const VOLUME_KEY = 'tidal-triad-volume-v1';

export function normalizeVolume(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : 1;
}

export function loadVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    return raw === null ? 1 : normalizeVolume(JSON.parse(raw));
  } catch {
    return 1;
  }
}

export function saveVolume(value: number): void {
  try {
    localStorage.setItem(VOLUME_KEY, JSON.stringify(normalizeVolume(value)));
  } catch { /* Continue using the current volume for this session. */ }
}
