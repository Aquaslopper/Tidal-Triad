// Run two real Electron sessions with the same temporary profile.
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const electron = require('electron');
const profile = mkdtempSync(path.join(tmpdir(), 'tidal-smoke-'));
try {
  for (const phase of ['write', 'read']) {
    const result = spawnSync(electron, [path.join(__dirname, 'electron-smoke.cjs')], {
      stdio: 'inherit',
      env: { ...process.env, TIDAL_SMOKE_PROFILE: profile, TIDAL_SMOKE_PHASE: phase },
      timeout: 60000,
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Electron smoke ${phase} failed (exit ${result.status})`);
  }
} finally {
  rmSync(profile, { recursive: true, force: true });
}
