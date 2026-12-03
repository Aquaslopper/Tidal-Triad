// Resolves where the desktop shell finds the game's image assets.
//
// Unpackaged development (`npm run desktop`, smoke tests) serves images from
// the Vite build output (`dist/img`) so the normal local workflow is
// unchanged.
//
// Packaged Windows builds keep images outside the app bundle, in `assets/img`
// next to the EXE. The app runs directly from an unpacked directory, so
// `process.execPath` points at the EXE and the assets folder is beside it.
const path = require('node:path');

const IMAGE_PATH = '/img';

/** True for `/img` and `/img/...` request paths. */
function isImageRequest(pathname) {
  return pathname === IMAGE_PATH || pathname.startsWith(IMAGE_PATH + '/');
}

/**
 * Return the external assets directory for a packaged app, or null when the
 * app is unpackaged and should keep serving images from `dist/img`.
 */
function resolveAssetsRoot({ isPackaged, execPath, env = {}, pathApi = path }) {
  if (!isPackaged) return null;
  return pathApi.join(pathApi.dirname(execPath), 'assets');
}

/**
 * Resolve a decoded URL pathname below `root`, returning null if it escapes.
 * This is the path-traversal guard for both the bundled dist folder and the
 * external assets folder.
 */
function resolveRequestFile(root, pathname, pathApi = path) {
  const file = pathApi.resolve(root, '.' + pathname);
  const relative = pathApi.relative(root, file);
  if (
    relative === '..' ||
    relative.startsWith('..' + pathApi.sep) ||
    pathApi.isAbsolute(relative)
  ) {
    return null;
  }
  return file;
}

module.exports = { isImageRequest, resolveAssetsRoot, resolveRequestFile };
