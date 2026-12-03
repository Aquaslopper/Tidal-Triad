// Test-only cold-start timing for the packaged desktop app.
//
// Enable with TIDAL_STARTUP_TIMING=1. Optionally set
// TIDAL_STARTUP_TIMING_FILE to choose the JSONL output path; otherwise the
// main process writes `startup-timing.jsonl` under the app's user-data
// directory. Disabled runs do no work and never touch the filesystem.
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

function createStartupTimer({ enabled = false, file = null, now = () => performance.now() } = {}) {
  const startedAt = now();
  const events = [];
  let outputFile = file;

  const mark = (event, detail = {}) => {
    if (!enabled) return null;
    const entry = {
      event,
      elapsedMs: Math.round((now() - startedAt) * 1000) / 1000,
      ...detail,
    };
    events.push(entry);
    if (outputFile) {
      try {
        fs.mkdirSync(path.dirname(outputFile), { recursive: true });
        fs.appendFileSync(outputFile, JSON.stringify(entry) + '\n');
      } catch {
        // Timing must never interfere with startup.
      }
    }
    return entry;
  };

  return {
    enabled,
    events,
    mark,
    setFile(file) {
      outputFile = file;
    },
  };
}

module.exports = { createStartupTimer };
