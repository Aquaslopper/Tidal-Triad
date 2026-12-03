import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { isImageRequest, resolveAssetsRoot, resolveRequestFile } = require('../asset-paths.cjs');

test('unpackaged desktop keeps serving images from the Vite build', () => {
  assert.equal(
    resolveAssetsRoot({
      isPackaged: false,
      execPath: '/opt/Tidal Triad/tidal-triad',
      env: { PORTABLE_EXECUTABLE_DIR: '/should/be/ignored' },
    }),
    null,
  );
});

test('portable Windows build anchors assets to the launcher EXE folder, not the temp extraction', () => {
  const root = resolveAssetsRoot({
    isPackaged: true,
    execPath: 'C:\\Users\\player\\AppData\\Local\\Temp\\tmp-123\\Tidal Triad.exe',
    env: { PORTABLE_EXECUTABLE_DIR: 'C:\\Games\\Tidal Triad' },
    pathApi: path.win32,
  });
  assert.equal(root, 'C:\\Games\\Tidal Triad\\assets');
});

test('packaged non-portable builds fall back to the executable directory', () => {
  const root = resolveAssetsRoot({
    isPackaged: true,
    execPath: '/opt/Tidal Triad/Tidal-Triad',
    env: {},
    pathApi: path.posix,
  });
  assert.equal(root, '/opt/Tidal Triad/assets');
});

test('a blank portable directory falls back to the executable directory', () => {
  const root = resolveAssetsRoot({
    isPackaged: true,
    execPath: '/opt/Tidal Triad/Tidal-Triad',
    env: { PORTABLE_EXECUTABLE_DIR: '   ' },
    pathApi: path.posix,
  });
  assert.equal(root, '/opt/Tidal Triad/assets');
});

test('only /img requests are redirected to the external assets folder', () => {
  assert.equal(isImageRequest('/img'), true);
  assert.equal(isImageRequest('/img/bg-title.jpg'), true);
  assert.equal(isImageRequest('/img/nested/card.jpg'), true);
  assert.equal(isImageRequest('/index.html'), false);
  assert.equal(isImageRequest('/imgish/bg-title.jpg'), false);
  assert.equal(isImageRequest('/'), false);
});

test('external image URLs resolve below assets and keep spaces URL-safe', () => {
  const root = '/games/Tidal Triad/assets';
  const file = resolveRequestFile(root, '/img/bg-title.jpg', path.posix);
  assert.equal(file, '/games/Tidal Triad/assets/img/bg-title.jpg');
  assert.equal(
    pathToFileURL(file, { windows: false }).toString(),
    'file:///games/Tidal%20Triad/assets/img/bg-title.jpg',
  );
});

test('Windows paths with spaces resolve and URL-encode correctly', () => {
  const root = 'C:\\Games\\Tidal Triad\\assets';
  const file = resolveRequestFile(root, '/img/c-whale.jpg', path.win32);
  assert.equal(file, 'C:\\Games\\Tidal Triad\\assets\\img\\c-whale.jpg');
  assert.equal(
    pathToFileURL(file, { windows: true }).toString(),
    'file:///C:/Games/Tidal%20Triad/assets/img/c-whale.jpg',
  );
});

test('request paths cannot escape the served folder', () => {
  const posixRoot = '/games/Tidal Triad/assets';
  assert.equal(resolveRequestFile(posixRoot, '/../package.json', path.posix), null);
  assert.equal(resolveRequestFile(posixRoot, '/img/../../package.json', path.posix), null);
  assert.equal(resolveRequestFile(posixRoot, '/img/c-whale.jpg', path.posix), path.posix.join(posixRoot, 'img/c-whale.jpg'));

  const winRoot = 'C:\\Games\\Tidal Triad\\assets';
  assert.equal(resolveRequestFile(winRoot, '/..\\Tidal-Triad.exe', path.win32), null);
  assert.equal(resolveRequestFile(winRoot, '/img/c-whale.jpg', path.win32), 'C:\\Games\\Tidal Triad\\assets\\img\\c-whale.jpg');
});
