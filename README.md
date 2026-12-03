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

## Options and backups

Open **Options** from the title screen to adjust the master volume, toggle fullscreen, and manage save backups. The volume is remembered; fullscreen must be entered again after restarting, and the title-screen sound and surf toggles are session-only.

Progress is saved automatically on the device. **Export Save** downloads a JSON backup; **Load Backup** validates the file and asks for confirmation before replacing current progress. Keep a copy somewhere safe. Browser and desktop saves remain separate, but an exported backup can be imported into either one.

## Build for Windows

On 64-bit Windows, install Node.js 22.12 or newer, then run:

```powershell
npm ci
npm test
npm run dist
```

The build produces a self-contained distribution folder:

```text
release/Tidal-Triad-1.0.0/
├── Tidal-Triad.exe          Portable launcher (Chromium + game code)
└── assets/
    └── img/                 The 15 images the game loads at runtime
```

Zip the whole `Tidal-Triad-1.0.0` folder for distribution. Players do not need Node, a browser, a server, WebView2, or an installer.

**The images are intentionally not bundled inside the EXE.** The packaged app reads them from `assets/img` beside `Tidal-Triad.exe`. Keep that folder next to the executable; moving the EXE on its own leaves the game without artwork. The portable launcher extracts the app to a temporary directory, so the shell locates the real EXE folder through electron-builder's `PORTABLE_EXECUTABLE_DIR` (with the executable directory as a fallback for non-portable builds). Paths containing spaces are supported. If the assets folder is missing, the app shows a clear error dialog instead of silently rendering a broken title screen.

The browser and local development builds are unchanged: Vite still serves/copies `public/img` to `dist/img`, and the renderer keeps its existing `./img/...` references.

Builds are unsigned; Windows SmartScreen may warn when running them.

GitHub Actions runs the tests, an Electron smoke test, and the Windows build, then uploads the whole `Tidal-Triad-*` distribution folder as the `tidal-triad-windows` workflow artifact. The smoke test opens the desktop shell twice with a temporary profile to check the title screen, all fifteen images, and save persistence. It does not test the packaged executable or replace manual Windows verification. Run the workflow after pushing the branch, then download the artifact from that run's Actions page. The workflow does not publish a release.

## Windows verification checklist

Before distribution, test the portable build on a clean Windows machine:

- Copy the whole `Tidal-Triad-1.0.0` folder to a path containing spaces and launch `Tidal-Triad.exe`; check the window, taskbar/Explorer icons, and all fifteen images.
- Temporarily rename `assets` and relaunch: an error dialog should name the expected folder. Restore it afterwards.
- Try menu sounds, surf and sound toggles, the master volume, fullscreen, and a full Nalu match with drag, click, and keyboard input.
- Export a backup and load it again; verify invalid files and cancelled imports do not replace progress.
- Win a card and visit a shore; quit and relaunch and verify the collection and progress persist. Sound toggles are session-only and are not part of the saved data.
- Resize from 900×600 to a larger window and check that the board, score, and dialogue remain usable.

Saves are local to the Windows user account and do not automatically migrate from the browser version. Back up user data separately before changing the application identity.
