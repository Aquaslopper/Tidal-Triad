const { contextBridge, ipcRenderer } = require('electron');

// Test-only startup timing: the main process adds this argument only when
// TIDAL_STARTUP_TIMING=1, so normal runs never expose or send timing events.
const startupTimingEnabled = process.argv.includes('--tidal-startup-timing');

const api = {
  selectMusic: () => ipcRenderer.invoke('select-music'),
};

if (startupTimingEnabled) {
  api.startupTimingEnabled = true;
  api.reportStartupTiming = (phase, rendererTime) =>
    ipcRenderer.send('startup-timing', { phase, rendererTime });
}

contextBridge.exposeInMainWorld('electronAPI', api);
