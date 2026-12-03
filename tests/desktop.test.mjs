import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const assetPaths = require('../asset-paths.cjs');
const startupTiming = require('../startup-timing.cjs');

test('Windows build configuration produces only the portable app with external images', async () => {
  const { validateConfiguration } = require('app-builder-lib/out/util/config/config');
  const { build } = require('../package.json');
  await validateConfiguration(build, { isEnabled: false, add() {} });
  assert.deepEqual(build.win.target, ['portable']);
  assert.equal(build.nsis, undefined);
  assert.ok(build.files.includes('preload.cjs'));
  assert.ok(build.files.includes('asset-paths.cjs'));
  assert.ok(build.files.includes('!dist/img/**'), 'images must not be bundled in the app');
  assert.equal(build.directories.output, 'release/portable');
});

function loadShell({ isPackaged = false, process: fakeProcess, assetsExist = true } = {}) {
  let handler;
  let musicHandler;
  let scheme;
  let opened;
  let options;
  let name;
  let dialogOptions;
  let errorBox;
  let timingHandler;
  const onceHandlers = new Map();
  const owner = {};
  const electron = {
    app: {
      isPackaged,
      setName(value) { name = value; },
      setAppUserModelId() {},
      getPath() { return path.join(process.cwd(), 'test-user-data'); },
      whenReady: () => Promise.resolve(),
      on() {},
      quit() {},
    },
    BrowserWindow: class {
      constructor(value) {
        options = value;
        this.webContents = {
          setWindowOpenHandler() {},
          on() {},
          once(event, fn) { onceHandlers.set(event, fn); },
        };
      }
      loadURL(url) { opened = url; }
      static getAllWindows() { return []; }
      static fromWebContents() { return owner; }
    },
    Menu: { setApplicationMenu() {} },
    dialog: {
      async showOpenDialog(_owner, value) {
        dialogOptions = value;
        return { canceled: true, filePaths: [] };
      },
      showErrorBox(title, content) { errorBox = { title, content }; },
    },
    ipcMain: {
      handle(_channel, fn) { musicHandler = fn; },
      on(_channel, fn) { timingHandler = fn; },
    },
    net: { fetch: (url) => url },
    protocol: {
      registerSchemesAsPrivileged(value) { scheme = value; },
      handle(_name, fn) { handler = fn; },
    },
  };
  const root = process.cwd();
  vm.runInNewContext(readFileSync(path.join(root, 'main.cjs'), 'utf8'), {
    require: (id) => {
      if (id === 'electron') return electron;
      if (id === 'node:path') return path;
      if (id === 'node:fs') return { existsSync: () => assetsExist };
      if (id === 'node:fs/promises') return { readFile: async () => Buffer.from('') };
      if (id === 'node:perf_hooks') return { performance };
      if (id === './asset-paths.cjs') return assetPaths;
      if (id === './startup-timing.cjs') return startupTiming;
      return { pathToFileURL };
    },
    __dirname: root,
    process: fakeProcess ?? process,
    URL,
    Response,
    decodeURIComponent,
  });
  return {
    root,
    get handler() { return handler; },
    get musicHandler() { return musicHandler; },
    get scheme() { return scheme; },
    get opened() { return opened; },
    get options() { return options; },
    get name() { return name; },
    get dialogOptions() { return dialogOptions; },
    get errorBox() { return errorBox; },
    get timingHandler() { return timingHandler; },
    fireOnce(event, ...args) { onceHandlers.get(event)?.(...args); },
  };
}

// Exercise the shell setup, music IPC handler, and protocol handler without launching Electron.
test('desktop shell serves bundled files and exposes a native audio picker', async () => {
  const shell = loadShell();
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(shell.name, 'Tidal Triad');
  assert.equal(shell.scheme[0].scheme, 'tidal');
  assert.equal(shell.scheme[0].privileges.standard, true);
  assert.equal(shell.opened, 'tidal://game/index.html');
  assert.equal(shell.options.webPreferences.nodeIntegration, false);
  assert.equal(shell.options.webPreferences.sandbox, true);
  assert.equal(shell.options.webPreferences.preload, path.join(shell.root, 'preload.cjs'));
  assert.equal(shell.errorBox, undefined);
  // Unpackaged runs keep the historical dist/img behavior used by `npm run desktop`.
  assert.equal(
    shell.handler({ url: 'tidal://game/img/c-whale.jpg' }),
    pathToFileURL(path.join(shell.root, 'dist/img/c-whale.jpg')).toString(),
  );
  assert.equal(
    shell.handler({ url: 'tidal://game/index.html' }),
    pathToFileURL(path.join(shell.root, 'dist/index.html')).toString(),
  );
  assert.equal(shell.handler({ url: 'tidal://other/index.html' }).status, 404);
  assert.equal(shell.handler({ url: 'tidal://game/%2e%2e%2fpackage.json' }).status, 404);

  assert.equal(await shell.musicHandler({ sender: {}, senderFrame: { url: 'tidal://game/index.html' } }), null);
  // The dialog options are created in a VM context; JSON normalization removes
  // the foreign realm prototypes before strict comparison.
  assert.deepEqual(JSON.parse(JSON.stringify(shell.dialogOptions.filters)), [{ name: 'Audio', extensions: ['mp3', 'ogg', 'wav', 'm4a', 'aac', 'flac', 'opus', 'webm'] }]);
  await assert.rejects(shell.musicHandler({ sender: {}, senderFrame: { url: 'https://example.com/' } }), /unavailable here/);
});

test('packaged desktop serves images from assets beside the portable EXE', async () => {
  const portableDir = path.join(process.cwd(), 'Portable Folder With Spaces');
  const shell = loadShell({
    isPackaged: true,
    process: {
      platform: 'win32',
      execPath: 'C:\\Users\\player\\AppData\\Local\\Temp\\tmp-123\\Tidal Triad.exe',
      env: { PORTABLE_EXECUTABLE_DIR: portableDir },
    },
  });
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(shell.errorBox, undefined);
  // The launcher EXE directory wins over the temp extraction path.
  assert.equal(
    shell.handler({ url: 'tidal://game/img/c-whale.jpg' }),
    pathToFileURL(path.join(portableDir, 'assets', 'img', 'c-whale.jpg')).toString(),
  );
  // The game shell itself is still served from the bundled dist folder.
  assert.equal(
    shell.handler({ url: 'tidal://game/index.html' }),
    pathToFileURL(path.join(shell.root, 'dist', 'index.html')).toString(),
  );
  // The external assets root keeps the same traversal protection as dist.
  assert.equal(shell.handler({ url: 'tidal://game/img/%2e%2e%2f%2e%2e%2fTidal-Triad.exe' }).status, 404);
});

test('packaged desktop reports a clear error when the assets folder is missing', async () => {
  const portableDir = path.join(process.cwd(), 'Missing Assets Folder');
  const shell = loadShell({
    isPackaged: true,
    assetsExist: false,
    process: {
      platform: 'win32',
      execPath: 'C:\\Users\\player\\AppData\\Local\\Temp\\tmp-123\\Tidal Triad.exe',
      env: { PORTABLE_EXECUTABLE_DIR: portableDir },
    },
  });
  await new Promise((resolve) => setImmediate(resolve));

  assert.match(shell.errorBox.title, /missing image assets/i);
  assert.ok(shell.errorBox.content.includes(path.join(portableDir, 'assets')));
  const response = shell.handler({ url: 'tidal://game/img/bg-title.jpg' });
  assert.equal(response.status, 404);
  assert.match(await response.text(), /assets.*folder/i);
  // The title screen shell still loads; only image requests fail.
  assert.equal(
    shell.handler({ url: 'tidal://game/index.html' }),
    pathToFileURL(path.join(shell.root, 'dist', 'index.html')).toString(),
  );
});

test('packaged startup timing records main and renderer phases when enabled', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'tidal-timing-'));
  const file = path.join(dir, 'startup.jsonl');
  try {
    const shell = loadShell({
      isPackaged: true,
      process: {
        platform: 'win32',
        execPath: 'C:\\Temp\\Tidal Triad.exe',
        env: {
          PORTABLE_EXECUTABLE_DIR: 'C:\\Games\\Tidal Triad',
          TIDAL_STARTUP_TIMING: '1',
          TIDAL_STARTUP_TIMING_FILE: file,
        },
      },
    });
    await new Promise((resolve) => setImmediate(resolve));

    shell.fireOnce('did-start-navigation', {}, 'tidal://game/index.html', false, true);
    shell.fireOnce('did-finish-load');
    shell.timingHandler(
      { senderFrame: { url: 'tidal://game/index.html' } },
      { phase: 'title-rendered', rendererTime: 12.5 },
    );
    shell.timingHandler(
      { senderFrame: { url: 'tidal://game/index.html' } },
      { phase: 'title-background-loaded', rendererTime: 20.25 },
    );
    // A foreign sender must not be able to inject timing events.
    shell.timingHandler(
      { senderFrame: { url: 'https://evil.example/' } },
      { phase: 'title-rendered', rendererTime: 1 },
    );

    const events = readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
    assert.deepEqual(events.map((entry) => entry.event), [
      'electron-ready',
      'window-created',
      'renderer-navigation-started',
      'renderer-navigation-finished',
      'title-rendered',
      'title-background-loaded',
    ]);
    assert.equal(events[4].rendererElapsedMs, 12.5);
    assert.equal(events[5].rendererElapsedMs, 20.25);
    assert.ok(events.every((entry, index) => index === 0 || entry.elapsedMs >= events[index - 1].elapsedMs));
    assert.ok(shell.options.webPreferences.additionalArguments.includes('--tidal-startup-timing'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('preload only exposes startup timing when the main process requests it', () => {
  const code = readFileSync(path.join(process.cwd(), 'preload.cjs'), 'utf8');
  const load = (argv) => {
    const sent = [];
    let exposed;
    vm.runInNewContext(code, {
      require: (id) => (id === 'electron' ? {
        contextBridge: { exposeInMainWorld(_name, api) { exposed = api; } },
        ipcRenderer: {
          invoke() {},
          send(...args) { sent.push(args); },
        },
      } : {}),
      process: { argv },
    });
    return { exposed, sent };
  };

  const normal = load(['electron', 'app']);
  assert.equal(normal.exposed.startupTimingEnabled, undefined);
  assert.equal(normal.exposed.reportStartupTiming, undefined);
  assert.equal(typeof normal.exposed.selectMusic, 'function');

  const timed = load(['electron', 'app', '--tidal-startup-timing']);
  assert.equal(timed.exposed.startupTimingEnabled, true);
  timed.exposed.reportStartupTiming('title-rendered', 2.5);
  assert.deepEqual(JSON.parse(JSON.stringify(timed.sent)), [
    ['startup-timing', { phase: 'title-rendered', rendererTime: 2.5 }],
  ]);
});
