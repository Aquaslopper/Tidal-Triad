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
});

// Exercise the shell's setup and protocol handler without launching Electron.
// This is not a replacement for testing a packaged app on Windows.
test('desktop shell uses a stable origin and only serves bundled files', async () => {
  let handler;
  let scheme;
  let opened;
  let options;
  let name;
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
    },
    Menu: { setApplicationMenu() {} },
    net: { fetch: (url) => url },
    protocol: {
      registerSchemesAsPrivileged(value) { scheme = value; },
      handle(_name, fn) { handler = fn; },
    },
  };
  const root = process.cwd();
  vm.runInNewContext(readFileSync(path.join(root, 'main.cjs'), 'utf8'), {
    require: (id) => id === 'electron' ? electron : id === 'node:path' ? path : { pathToFileURL },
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
  assert.equal(handler({ url: 'tidal://game/img/c-whale.jpg' }), pathToFileURL(path.join(root, 'dist/img/c-whale.jpg')).toString());
  assert.equal(handler({ url: 'tidal://other/index.html' }).status, 404);
  assert.equal(handler({ url: 'tidal://game/%2e%2e%2fpackage.json' }).status, 404);
});
