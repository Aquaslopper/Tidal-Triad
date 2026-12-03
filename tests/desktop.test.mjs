import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const assetPaths = require('../asset-paths.cjs');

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
  const owner = {};
  const electron = {
    app: {
      isPackaged,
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
      showErrorBox(title, content) { errorBox = { title, content }; },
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
    require: (id) => {
      if (id === 'electron') return electron;
      if (id === 'node:path') return path;
      if (id === 'node:fs') return { existsSync: () => assetsExist };
      if (id === 'node:fs/promises') return { readFile: async () => Buffer.from('') };
      if (id === './asset-paths.cjs') return assetPaths;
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
