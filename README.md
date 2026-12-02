# Tidal Triad

A tropical 3×3 card game inspired by Triple Triad. Play in a browser or package it as a Windows desktop application.

## Development

Requires Node.js 22.12 or newer and npm. From a fresh checkout:

```sh
npm ci
npm test
npm run dev
npm run build
```

`npm run desktop` builds and opens the game in an Electron window. The desktop app uses the bundled web game and doesn't require a server or browser. Its stable `tidal://game` origin stores saves in Electron's per-user application data directory, separate from browser saves. Keep the application name and origin unchanged to preserve existing desktop saves.

## Build for Windows

On 64-bit Windows, install Node.js 22.12 or newer, then run:

```powershell
npm ci
npm test
npm run dist
```

The build produces `release/Tidal-Triad-Setup-1.0.0.exe` (NSIS installer) and `release/Tidal-Triad-Portable-1.0.0.exe` (portable app). Both bundle Chromium and the game assets, so players do not need Node, a browser, a server, or WebView2. `npm run dist:nsis` or `npm run dist:portable` builds only one target. Builds are unsigned; Windows SmartScreen may warn when running them.

GitHub Actions runs the tests, an Electron smoke test, and the Windows build, then uploads both executables as the `tidal-triad-windows` workflow artifact. The smoke test opens the desktop shell twice with a temporary profile to check the title screen, all ten images, and save persistence. It does not test the packaged executables or replace manual Windows verification. Run the workflow after pushing the branch, then download the artifact from that run's Actions page. The workflow does not publish a release.

## Windows verification checklist

Before distribution, test both the installer and portable build on a clean Windows machine:

- Launch and check the window, taskbar/Explorer icons, and all ten images.
- Try menu sounds, surf and SFX toggles, and a full Nalu match with drag, click, and keyboard input.
- Win a card and visit a shore; quit and relaunch and verify the collection, progress, and settings persist. Repeat with the portable executable.
- Resize from 900×600 to a larger window and check that the board, score, and dialogue remain usable.
- Check that the installer creates its shortcuts and can be uninstalled cleanly.

Saves are local to the Windows user account and do not automatically migrate from the browser version. Uninstalling the application should not be treated as a save backup; back up user data separately before uninstalling or changing the application identity.
