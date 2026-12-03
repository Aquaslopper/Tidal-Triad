// The desktop shell serves the bundled game from a stable local origin. This
// keeps localStorage in the same place even when a portable build is unpacked
// to a different temporary directory on each launch.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol } = require('electron');
const { existsSync } = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { isImageRequest, resolveAssetsRoot, resolveRequestFile } = require('./asset-paths.cjs');
const { createStartupTimer } = require('./startup-timing.cjs');

const MAX_MUSIC_BYTES = 25 * 1024 * 1024;
const MUSIC_EXTENSIONS = ['mp3', 'ogg', 'wav', 'm4a', 'aac', 'flac', 'opus', 'webm'];

// Test-only cold-start timing. Disabled unless TIDAL_STARTUP_TIMING=1, so
// normal runs never write timing data or change window options.
const startupTimer = createStartupTimer({
  enabled: process.env.TIDAL_STARTUP_TIMING === '1',
  file: process.env.TIDAL_STARTUP_TIMING_FILE || null,
});

protocol.registerSchemesAsPrivileged([
  { scheme: 'tidal', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);
app.setName('Tidal Triad');
if (process.platform === 'win32') app.setAppUserModelId('com.tidaltriad.app');

ipcMain.handle('select-music', async (event) => {
  const senderUrl = event.senderFrame?.url;
  if (senderUrl !== 'tidal://game/index.html') throw new Error('Music selection is unavailable here.');

  const owner = BrowserWindow.fromWebContents(event.sender);
  if (!owner) throw new Error('Could not open the music file picker.');

  const result = await dialog.showOpenDialog(owner, {
    title: 'Choose Music',
    properties: ['openFile'],
    filters: [{ name: 'Audio', extensions: MUSIC_EXTENSIONS }],
  });
  if (result.canceled || result.filePaths.length === 0) return null;

  const filePath = result.filePaths[0];
  const extension = path.extname(filePath).slice(1).toLowerCase();
  if (!MUSIC_EXTENSIONS.includes(extension)) throw new Error('Choose a supported audio file.');
  const data = await fs.readFile(filePath);
  if (data.length === 0 || data.length > MAX_MUSIC_BYTES) {
    throw new Error('Choose a music file smaller than 25 MB.');
  }
  return { name: path.basename(filePath), data: data.toString('base64') };
});

ipcMain.on('startup-timing', (event, payload) => {
  if (!startupTimer.enabled) return;
  if (event.senderFrame?.url !== 'tidal://game/index.html') return;
  const phase = payload?.phase;
  if (phase !== 'title-rendered' && phase !== 'title-background-loaded') return;
  startupTimer.mark(phase, {
    rendererElapsedMs: typeof payload?.rendererTime === 'number' ? payload.rendererTime : null,
  });
});

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Tidal Triad',
    autoHideMenuBar: true,
    backgroundColor: '#0a2a4a',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs'),
      additionalArguments: startupTimer.enabled ? ['--tidal-startup-timing'] : [],
    },
  });
  startupTimer.mark('window-created');
  window.webContents.once('did-start-navigation', (_event, _url, _isInPlace, isMainFrame) => {
    if (isMainFrame) startupTimer.mark('renderer-navigation-started');
  });
  window.webContents.once('did-finish-load', () => startupTimer.mark('renderer-navigation-finished'));
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== 'tidal://game/index.html') event.preventDefault();
  });
  window.loadURL('tidal://game/index.html');
}

app.whenReady().then(() => {
  if (startupTimer.enabled && !process.env.TIDAL_STARTUP_TIMING_FILE) {
    startupTimer.setFile(path.join(app.getPath('userData'), 'startup-timing.jsonl'));
  }
  startupTimer.mark('electron-ready');
  const distRoot = path.join(__dirname, 'dist');
  // In the packaged Windows app this resolves to `<exe folder>/assets`, using
  // PORTABLE_EXECUTABLE_DIR for the portable target (the EXE itself runs from
  // a temp extraction). Unpackaged runs return null and keep using dist/img.
  const assetsRoot = resolveAssetsRoot({
    isPackaged: app.isPackaged === true,
    execPath: process.execPath,
    env: process.env,
  });
  const assetsImageRoot = assetsRoot === null ? null : path.join(assetsRoot, 'img');
  const assetsAvailable = assetsImageRoot === null || existsSync(assetsImageRoot);
  if (assetsImageRoot !== null && !assetsAvailable) {
    dialog.showErrorBox(
      'Tidal Triad — missing image assets',
      `The image assets folder was not found:\n${assetsImageRoot}\n\n` +
        'Keep the "assets/img" folder next to Tidal-Triad.exe, then restart the game.',
    );
  }

  protocol.handle('tidal', (request) => {
    try {
      const url = new URL(request.url);
      if (url.hostname !== 'game') return new Response('Not found', { status: 404 });
      const pathname = decodeURIComponent(url.pathname);

      // Packaged app: image requests are served from the external assets
      // folder beside the EXE. pathToFileURL handles install paths with
      // spaces; the traversal guard keeps requests inside the assets folder.
      if (assetsRoot !== null && isImageRequest(pathname)) {
        if (!assetsAvailable) {
          return new Response(
            'Image assets are missing. Keep the "assets/img" folder next to Tidal-Triad.exe.',
            { status: 404 },
          );
        }
        const file = resolveRequestFile(assetsRoot, pathname);
        if (file === null) return new Response('Not found', { status: 404 });
        return net.fetch(pathToFileURL(file).toString());
      }

      // Everything else (the game shell, and all images during development)
      // comes from the bundled Vite output.
      const file = resolveRequestFile(distRoot, pathname);
      if (file === null) return new Response('Not found', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    } catch {
      return new Response('Bad request', { status: 400 });
    }
  });
  Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
