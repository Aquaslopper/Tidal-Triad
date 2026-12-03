// Assembles the Windows distribution folder after `electron-builder --win dir` finishes.
//
// The dir target produces an unpacked application directory that runs directly
// without extraction. Image assets deliberately are NOT bundled in the app:
// they are staged next to it so the shipped layout is
//
//   release/Tidal-Triad-<version>/
//     Tidal Triad.exe
//     resources/
//     ... (other Electron files)
//     assets/img/*.jpg
//
// The intermediate electron-builder output is removed so `release/` contains
// only the folder players should receive (zip it for distribution).
const { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const { version } = require(path.join(root, 'package.json'));

const releaseDir = path.join(root, 'release');
const unpackedDir = path.join(releaseDir, 'unpacked', 'win-unpacked');
const sourceImages = path.join(root, 'public', 'img');
const builtImages = path.join(root, 'dist', 'img');
const outputDir = path.join(releaseDir, `Tidal-Triad-${version}`);
const outputImages = path.join(outputDir, 'assets', 'img');

function fail(message) {
  console.error(`Windows release stage failed: ${message}`);
  process.exit(1);
}

if (!existsSync(unpackedDir)) fail(`missing unpacked directory: ${unpackedDir}`);
if (!existsSync(builtImages)) fail('missing dist/img — run `npm run build` first');

const expectedImages = readdirSync(sourceImages).filter((name) => /\.(jpe?g|png|webp|gif)$/i.test(name));
if (expectedImages.length === 0) fail('no source images found in public/img');
const builtImageNames = readdirSync(builtImages).filter((name) => /\.(jpe?g|png|webp|gif)$/i.test(name));
const missingFromBuild = expectedImages.filter((name) => !builtImageNames.includes(name));
if (missingFromBuild.length > 0) {
  fail(`Vite build did not copy these images into dist/img: ${missingFromBuild.join(', ')}`);
}

rmSync(outputDir, { recursive: true, force: true });
mkdirSync(outputDir, { recursive: true });

// Copy the entire unpacked Electron app directory
cpSync(unpackedDir, outputDir, { recursive: true });

// Add the external image assets beside the EXE
cpSync(builtImages, outputImages, { recursive: true });

// Verify the staged layout before removing the intermediate build output.
const exePath = path.join(outputDir, 'Tidal Triad.exe');
if (!existsSync(exePath) || statSync(exePath).size === 0) fail('staged executable is missing or empty');
const stagedImages = readdirSync(outputImages).filter((name) => /\.(jpe?g|png|webp|gif)$/i.test(name));
const missingFromStage = expectedImages.filter((name) => !stagedImages.includes(name));
if (missingFromStage.length > 0) {
  fail(`staged assets are missing: ${missingFromStage.join(', ')}`);
}

rmSync(path.join(releaseDir, 'unpacked'), { recursive: true, force: true });

console.log(`Windows distribution ready: ${path.relative(root, outputDir)}/`);
console.log(`  Tidal Triad.exe (unpacked, no extraction needed)`);
console.log(`  assets/img/ (${stagedImages.length} images)`);
console.log(`  resources/ and other Electron files`);
