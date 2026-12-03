import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

test('Windows build configuration produces only the portable app', async () => {
  const { validateConfiguration } = require('app-builder-lib/out/util/config/config');
  const { build } = require('../package.json');
  await validateConfiguration(build, { isEnabled: false, add() {} });
  assert.deepEqual(build.win.target, ['portable']);
  assert.equal(build.nsis, undefined);
  assert.ok(build.files.includes('preload.cjs'));
});

// Exercise the shell setup, music IPC handler, and protocol handler without launching Electron.
test('desktop shell serves bundled files and exposes a native audio picker', async () => {
  let handler;
  let musicHandler;
  let scheme;
  let opened;
  let options;
  let name;
  let dialogOptions;
  const owner = {};
  const electron = {
    app: {
      setName(value) { name = value; },
      setAppUserModelId() {},
      whenReady: () => Promise.resolve(),
      on() {},
      quit() {},
    },
    BrowserWindow: class {
      constructor(value) {
        options = value;
        this.webContents = { setWindowOpenHandler() {}, on() {} };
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
    },
    ipcMain: { handle(_channel, fn) { musicHandler = fn; } },
    net: { fetch: (url) => url },
    protocol: {
      registerSchemesAsPrivileged(value) { scheme = value; },
      handle(_name, fn) { handler = fn; },
    },
  };
  const root = process.cwd();
  vm.runInNewContext(readFileSync(path.join(root, 'main.cjs'), 'utf8'), {
    require: (id) => id === 'electron' ? electron : id === 'node:path' ? path : id === 'node:fs/promises' ? { readFile: async () => Buffer.from('') } : { pathToFileURL },
    __dirname: root,
    process,
    URL,
    Response,
    decodeURIComponent,
  });
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(name, 'Tidal Triad');
  assert.equal(scheme[0].scheme, 'tidal');
  assert.equal(scheme[0].privileges.standard, true);
  assert.equal(opened, 'tidal://game/index.html');
  assert.equal(options.webPreferences.nodeIntegration, false);
  assert.equal(options.webPreferences.sandbox, true);
  assert.equal(options.webPreferences.preload, path.join(root, 'preload.cjs'));
  assert.equal(handler({ url: 'tidal://game/img/c-whale.jpg' }), pathToFileURL(path.join(root, 'dist/img/c-whale.jpg')).toString());
  assert.equal(handler({ url: 'tidal://other/index.html' }).status, 404);
  assert.equal(handler({ url: 'tidal://game/%2e%2e%2fpackage.json' }).status, 404);

  assert.equal(await musicHandler({ sender: {}, senderFrame: { url: 'tidal://game/index.html' } }), null);
  // The dialog options are created in a VM context; JSON normalization removes
  // the foreign realm prototypes before strict comparison.
  assert.deepEqual(JSON.parse(JSON.stringify(dialogOptions.filters)), [{ name: 'Audio', extensions: ['mp3', 'ogg', 'wav', 'm4a', 'aac', 'flac', 'opus', 'webm'] }]);
  await assert.rejects(musicHandler({ sender: {}, senderFrame: { url: 'https://example.com/' } }), /unavailable here/);
});
