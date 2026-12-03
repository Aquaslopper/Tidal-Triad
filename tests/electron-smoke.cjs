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
    const optionsButton = [...document.querySelectorAll('button')].find(button => button.textContent.includes('Options'));
    if (!optionsButton) throw new Error('Options entry not found');
    optionsButton.click();
    await waitFor(() => document.querySelector('#master-volume'));
    const volume = document.querySelector('#master-volume');
    // The .btn CSS uppercases rendered text, so innerText is not a reliable
    // way to match the actual button labels. Inspect the options buttons instead.
    const options = document.querySelector('[aria-labelledby="options-title"]');
    const labels = options ? [...options.querySelectorAll('button')].map(button => button.textContent.trim()) : [];
    for (const label of ['Export Save', 'Load Backup', 'Fullscreen']) {
      if (!labels.includes(label)) throw new Error('Options button missing: ' + label + '. Found: ' + labels.join(', '));
    }
    if (${JSON.stringify(process.env.TIDAL_SMOKE_PHASE)} === 'write') {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(volume, '35');
      volume.dispatchEvent(new Event('input', { bubbles: true }));
      await waitFor(() => localStorage.getItem('tidal-triad-volume-v1') === '0.35');
    } else if (volume.value !== '35') {
      throw new Error('Master volume did not survive restart');
    }
    [...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Back').click();
    await waitFor(() => document.body.innerText.includes('Island Map'));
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
    return 'Title screen, eighteen images, and save ${process.env.TIDAL_SMOKE_PHASE} passed';
  })()`);
  console.log(result);
  clearTimeout(timeout);
  app.quit();
}).catch((error) => {
  console.error(error);
  clearTimeout(timeout);
  app.exit(1);
});
