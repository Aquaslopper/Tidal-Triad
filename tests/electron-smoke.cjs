// Run inside Electron against the actual desktop shell, using an isolated
// profile supplied by the Node runner. This does not exercise the packaged app.
const { app, BrowserWindow } = require('electron');
require('../main.cjs');
app.setPath('userData', process.env.TIDAL_SMOKE_PROFILE);

const timeout = setTimeout(() => {
  console.error('Electron smoke test timed out');
  app.exit(1);
}, 45000);

app.whenReady().then(async () => {
  const window = BrowserWindow.getAllWindows()[0];
  if (!window) throw new Error('Desktop window was not created');
  await new Promise((resolve, reject) => {
    window.webContents.once('did-finish-load', resolve);
    window.webContents.once('did-fail-load', (_event, code, description) => reject(new Error(`Load failed: ${code} ${description}`)));
  });
  const result = await window.webContents.executeJavaScript(`(async () => {
    const waitFor = async (predicate) => {
      for (let i = 0; i < 100; i++) {
        if (predicate()) return;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      throw new Error('Timed out waiting for the game');
    };
    await waitFor(() => document.querySelector('h1') && localStorage.getItem('tidal-triad-save-v1'));
    if (!document.body.innerText.includes('TIDAL') || !document.body.innerText.includes('Island Map')) {
      throw new Error('Title screen did not render');
    }
    const names = ['bg-beach', 'bg-title', 'bg-match-lagoon', 'bg-match-temple', 'bg-match-waterfall', 'bg-match-village', 'map-island', 'c-fin', 'c-crab', 'c-bird', 'c-hound', 'c-golem', 'c-serpent', 'c-sprite', 'c-whale'];
    await Promise.all(names.map(name => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = resolve;
      image.onerror = () => reject(new Error('Image failed to load: ' + name));
      image.src = './img/' + name + '.jpg';
    })));
    const key = 'tidal-triad-save-v1';
    if (${JSON.stringify(process.env.TIDAL_SMOKE_PHASE)} === 'write') {
      const save = JSON.parse(localStorage.getItem(key));
      save.wins = 7;
      localStorage.setItem(key, JSON.stringify(save));
    } else {
      if (JSON.parse(localStorage.getItem(key)).wins !== 7 || !/Wins:\\s*7/.test(document.body.innerText)) {
        throw new Error('Save did not survive restart or appear on the title screen');
      }
    }
    return 'Title screen, fifteen images, and save ${process.env.TIDAL_SMOKE_PHASE} passed';
  })()`);
  console.log(result);
  clearTimeout(timeout);
  app.quit();
}).catch((error) => {
  console.error(error);
  clearTimeout(timeout);
  app.exit(1);
});
