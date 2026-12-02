// The desktop shell serves the bundled game from a stable local origin. This
// keeps localStorage in the same place even when a portable build is unpacked
// to a different temporary directory on each launch.
const { app, BrowserWindow, Menu, net, protocol } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'tidal', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);
app.setName('Tidal Triad');
if (process.platform === 'win32') app.setAppUserModelId('com.tidaltriad.app');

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
