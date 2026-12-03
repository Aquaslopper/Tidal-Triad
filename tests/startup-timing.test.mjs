import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createStartupTimer } = require('../startup-timing.cjs');

function tempDir() {
  return mkdtempSync(path.join(tmpdir(), 'tidal-startup-timer-'));
}

test('disabled startup timer does nothing and never writes a file', () => {
  const dir = tempDir();
  const file = path.join(dir, 'timing.jsonl');
  try {
    const timer = createStartupTimer({ enabled: false, file, now: () => 0 });
    assert.equal(timer.mark('electron-ready'), null);
    assert.deepEqual(timer.events, []);
    assert.equal(existsSync(file), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('enabled startup timer writes ordered JSONL using the injected clock', () => {
  const dir = tempDir();
  const file = path.join(dir, 'nested', 'timing.jsonl');
  try {
    let now = 100;
    const timer = createStartupTimer({ enabled: true, file, now: () => now });
    now = 112.5;
    timer.mark('electron-ready');
    now = 130;
    timer.mark('window-created', { detail: 1 });

    const lines = readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
    assert.deepEqual(lines, [
      { event: 'electron-ready', elapsedMs: 12.5 },
      { event: 'window-created', elapsedMs: 30, detail: 1 },
    ]);
    assert.deepEqual(timer.events, lines);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
