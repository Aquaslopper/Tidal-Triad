// The desktop shell serves the bundled game from a stable local origin. This
// keeps localStorage in the same place even when a portable build is unpacked
// to a different temporary directory on each launch.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const MAX_MUSIC_BYTES = 25 * 1024 * 1024;
const MUSIC_EXTENSIONS = ['mp3', 'ogg', 'wav', 'm4a', 'aac', 'flac', 'opus', 'webm'];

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
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== 'tidal://game/index.html') event.preventDefault();
  });
  window.loadURL('tidal://game/index.html');
}

app.whenReady().then(() => {
  const root = path.join(__dirname, 'dist');
  protocol.handle('tidal', (request) => {
    try {
      const url = new URL(request.url);
      if (url.hostname !== 'game') return new Response('Not found', { status: 404 });
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      const relative = path.relative(root, file);
      if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
        return new Response('Not found', { status: 404 });
      }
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
