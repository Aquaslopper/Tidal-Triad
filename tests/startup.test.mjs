import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Bundle the renderer timing helper exactly as the app's TypeScript modules
// are bundled for the other tests.
const compiled = await build({
  stdin: {
    contents: `
      export { reportStartupPhase, resetStartupTimingForTests, startupTimingEnabled } from './src/game/startup.ts';
    `,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});
const startup = await import(
  `data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`
);

test('browser and normal desktop runs do not report startup timing', () => {
  const calls = [];
  globalThis.window = {
    electronAPI: { startupTimingEnabled: false, reportStartupTiming: (...args) => calls.push(args) },
  };
  startup.resetStartupTimingForTests();
  assert.equal(startup.startupTimingEnabled(), false);
  startup.reportStartupPhase('title-rendered');
  startup.reportStartupPhase('title-background-loaded');
  assert.deepEqual(calls, []);
});

test('enabled timing reports each phase once with a renderer timestamp', () => {
  const calls = [];
  globalThis.window = {
    electronAPI: { startupTimingEnabled: true, reportStartupTiming: (...args) => calls.push(args) },
  };
  startup.resetStartupTimingForTests();
  assert.equal(startup.startupTimingEnabled(), true);
  startup.reportStartupPhase('title-rendered');
  startup.reportStartupPhase('title-rendered');
  startup.reportStartupPhase('title-background-loaded');
  assert.equal(calls.length, 2);
  assert.equal(calls[0][0], 'title-rendered');
  assert.equal(calls[1][0], 'title-background-loaded');
  assert.ok(calls.every(([, time]) => typeof time === 'number'));
});

test('a missing electron bridge is safe', () => {
  globalThis.window = {};
  startup.resetStartupTimingForTests();
  startup.reportStartupPhase('title-rendered');
});
