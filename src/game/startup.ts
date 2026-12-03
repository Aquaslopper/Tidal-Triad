// Test-only cold-start timing hooks. The packaged main process enables these
// through the preload bridge; browser and normal desktop runs do nothing.
export type StartupPhase = 'title-rendered' | 'title-background-loaded';

const reported = new Set<StartupPhase>();

export function startupTimingEnabled(): boolean {
  return typeof window !== 'undefined' && Boolean(window.electronAPI?.startupTimingEnabled);
}

export function reportStartupPhase(phase: StartupPhase): void {
  if (reported.has(phase)) return;
  if (!startupTimingEnabled()) return;
  reported.add(phase);
  window.electronAPI?.reportStartupTiming?.(
    phase,
    typeof performance === 'undefined' ? 0 : performance.now(),
  );
}

/** Reset the per-session dedupe so tests can exercise repeated reports. */
export function resetStartupTimingForTests(): void {
  reported.clear();
}
